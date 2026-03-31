"""
VSNAP.AI Flow Execution Engine
Reads flow JSON, executes nodes sequentially, handles state in Redis.
"""
import json
import uuid
import asyncio
from typing import Any, Optional
import logging
import httpx

from app.services.ai_service import call_openai
from app.services.rag_service import RAGService

logger = logging.getLogger(__name__)

SESSION_TTL = 60 * 60 * 2  # 2 hours


class FlowEngine:
    def __init__(self, redis_client, db_session: Any, user_id: Any, flow_data: dict):
        self.redis = redis_client
        self.db = db_session
        self.user_id = user_id
        self.nodes: dict[str, dict] = {n["id"]: n for n in flow_data.get("nodes", [])}
        self.edges: list[dict] = flow_data.get("edges", [])
        # Build adjacency: source_handle -> list of target node ids
        self.adjacency: dict[str, list[tuple[str, str]]] = {}
        for edge in self.edges:
            src = edge["source"]
            handle = edge.get("sourceHandle") or "default"
            key = f"{src}:{handle}"
            if key not in self.adjacency:
                self.adjacency[key] = []
            self.adjacency[key].append((edge["target"], edge.get("targetHandle", "default")))

    async def query_rag(self, query: str) -> str:
        """Query user's knowledge base."""
        return await RAGService.search_knowledge(self.db, self.user_id, query)

    # ── Session State ──────────────────────────────────────────────

    async def _get_state(self, session_id: str) -> dict:
        raw = await self.redis.get(f"session:{session_id}")
        if raw:
            return json.loads(raw)
        # Find start node
        start = next((n for n in self.nodes.values() if n["type"] == "startNode"), None)
        return {
            "current_node_id": start["id"] if start else None,
            "variables": {},
            "history": [],
            "waiting_for_input": False,
            "input_variable": None,
            "last_ai_node_id": None,
        }

    async def _save_state(self, session_id: str, state: dict):
        await self.redis.setex(f"session:{session_id}", SESSION_TTL, json.dumps(state))

    # ── Main Entry ─────────────────────────────────────────────────

    async def execute(self, session_id: str, user_message: str, variables: dict | None = None) -> dict:
        state = await self._get_state(session_id)
        state["variables"].update(variables or {})
        pending_user_message = (user_message or "").strip()
        silent_reentry = False

        output_messages = []
        is_complete = False

        # If waiting for user input, capture it
        if state["waiting_for_input"] and state["input_variable"] and pending_user_message:
            state["variables"][state["input_variable"]] = pending_user_message
            state["waiting_for_input"] = False
            state["history"].append({"role": "user", "content": pending_user_message})
            pending_user_message = ""

            # Advance to next node after the input node
            next_nodes = self._get_next_nodes(state["current_node_id"], "default")
            state["current_node_id"] = next_nodes[0] if next_nodes else None

        elif state["current_node_id"] is None:
            # Fresh session or post-completion restart — find start node and advance
            # If we've previously used an AI node in this session, continue there directly.
            if pending_user_message and state.get("last_ai_node_id") in self.nodes:
                state["history"].append({"role": "user", "content": pending_user_message})
                pending_user_message = ""
                state["current_node_id"] = state["last_ai_node_id"]
            else:
                start = next((n for n in self.nodes.values() if n["type"] == "startNode"), None)
                if start:
                    state["current_node_id"] = start["id"]
                    next_nodes = self._get_next_nodes(start["id"], "default")
                    state["current_node_id"] = next_nodes[0] if next_nodes else None
                    # If user already sent a message after completion, avoid replaying intro prompts.
                    if pending_user_message:
                        silent_reentry = True
        else:
            if pending_user_message:
                state["history"].append({"role": "user", "content": pending_user_message})
                pending_user_message = ""

        # Execute nodes until we need user input or we're done
        max_steps = 20
        steps = 0
        node_visit_count: dict[str, int] = {}
        while state["current_node_id"] and steps < max_steps:
            steps += 1
            node = self.nodes.get(state["current_node_id"])
            if not node:
                break

            current_id = state["current_node_id"]
            node_visit_count[current_id] = node_visit_count.get(current_id, 0) + 1
            # Guard against accidental loops that repeatedly call LLM nodes
            if node.get("type") in {"aiAgentNode", "aiTriageNode"} and node_visit_count[current_id] > 1:
                output_messages.append({
                    "type": "bot",
                    "content": "Flow loop detected near an AI node. Please adjust the flow edges to avoid repeated AI calls without user input.",
                })
                is_complete = True
                state["current_node_id"] = None
                break

            result = await self._execute_node(node, state)
            node_type = node.get("type")
            if node_type in {"aiAgentNode", "aiTriageNode"}:
                state["last_ai_node_id"] = current_id
            should_emit_messages = not (
                silent_reentry and node_type in {"startNode", "messageNode"}
            )
            should_continue_from_end = (
                bool(result.get("is_complete"))
                and node_type == "endNode"
                and bool(state.get("last_ai_node_id"))
                and state.get("last_ai_node_id") in self.nodes
                and bool(state.get("history"))
                and state["history"][-1].get("role") == "user"
            )

            if result.get("wait_for_input"):
                input_var = result.get("input_variable", "user_input")
                # Auto-consume the first user message on re-entry so chat can continue naturally.
                if pending_user_message:
                    state["variables"][input_var] = pending_user_message
                    state["history"].append({"role": "user", "content": pending_user_message})
                    pending_user_message = ""
                    next_handle = result.get("next_handle", "default")
                    next_nodes = self._get_next_nodes(state["current_node_id"], next_handle)
                    state["current_node_id"] = next_nodes[0] if next_nodes else None
                    silent_reentry = False
                    continue

                if should_emit_messages:
                    output_messages.extend(result.get("messages", []))
                state["waiting_for_input"] = True
                state["input_variable"] = input_var
                break

            if should_emit_messages and not should_continue_from_end:
                output_messages.extend(result.get("messages", []))

            if result.get("is_complete"):
                if should_continue_from_end:
                    # If user asked a free-text follow-up but branch ended,
                    # continue the turn with the last AI node instead of closing chat.
                    state["current_node_id"] = state["last_ai_node_id"]
                    continue
                is_complete = True
                state["current_node_id"] = None
                break

            # Determine next node
            next_handle = result.get("next_handle", "default")
            next_nodes = self._get_next_nodes(state["current_node_id"], next_handle)
            state["current_node_id"] = next_nodes[0] if next_nodes else None

            if not state["current_node_id"]:
                is_complete = True
                break

        await self._save_state(session_id, state)

        return {
            "session_id": session_id,
            "messages": output_messages,
            "variables": state["variables"],
            "is_complete": is_complete,
            "current_node_id": state["current_node_id"],
        }

    def _get_next_nodes(self, node_id: str, handle: str = "default") -> list[str]:
        key = f"{node_id}:{handle}"
        targets = self.adjacency.get(key, [])
        if not targets and handle == "default":
            # Only fall back for default handles — explicit handles (true/false) must match exactly
            for k, v in self.adjacency.items():
                if k.startswith(f"{node_id}:"):
                    return [t[0] for t in v]
        return [t[0] for t in targets]

    # ── Node Executors ─────────────────────────────────────────────

    async def _execute_node(self, node: dict, state: dict) -> dict:
        node_type = node.get("type", "")
        data = node.get("data", {})

        handlers = {
            "startNode": self._exec_start,
            "messageNode": self._exec_message,
            "quickRepliesNode": self._exec_quick_replies,
            "userInputNode": self._exec_user_input,
            "conditionNode": self._exec_condition,
            "aiAgentNode": self._exec_ai_agent,
            "aiTriageNode": self._exec_ai_triage,
            "bookingNode": self._exec_booking,
            "smartRouterNode": self._exec_smart_router,
            "databaseRecordNode": self._exec_database_record,
            "apiWebhookNode": self._exec_api_webhook,
            "endNode": self._exec_end,
            "sentimentNode": self._exec_sentiment,
        }

        handler = handlers.get(node_type, self._exec_unknown)
        return await handler(node, data, state)

    async def _exec_start(self, node, data, state):
        return {"messages": []}

    async def _exec_message(self, node, data, state):
        text = self._interpolate(data.get("message", ""), state["variables"])
        return {"messages": [{"type": "bot", "content": text}]}

    async def _exec_quick_replies(self, node, data, state):
        text = self._interpolate(data.get("message", ""), state["variables"])
        buttons = data.get("buttons", [])
        return {
            "messages": [{
                "type": "bot",
                "content": text,
                "buttons": buttons,
            }],
            "wait_for_input": True,
            "input_variable": data.get("variable", "quick_reply_response"),
        }

    async def _exec_user_input(self, node, data, state):
        prompt = self._interpolate(data.get("placeholder", "Please type your response..."), state["variables"])
        return {
            "messages": [{"type": "input_prompt", "content": prompt}],
            "wait_for_input": True,
            "input_variable": data.get("variable", "user_input"),
        }

    async def _exec_condition(self, node, data, state):
        variable = data.get("variable", "")
        operator = data.get("operator", "equals")
        value = data.get("value", "")
        var_val = str(state["variables"].get(variable, "")).lower()
        check_val = str(value).lower()

        condition_met = False
        if operator == "equals":
            condition_met = var_val == check_val
        elif operator == "contains":
            condition_met = check_val in var_val
        elif operator == "not_equals":
            condition_met = var_val != check_val
        elif operator == "greater_than":
            try:
                condition_met = float(var_val) > float(check_val)
            except ValueError:
                condition_met = False
        elif operator == "less_than":
            try:
                condition_met = float(var_val) < float(check_val)
            except ValueError:
                condition_met = False

        return {
            "messages": [],
            "next_handle": "true" if condition_met else "false",
        }

    async def _exec_ai_agent(self, node, data, state):
        system_prompt = self._interpolate(data.get("systemPrompt", "You are a helpful assistant."), state["variables"])

        # ── Check if RAG is enabled ──
        use_rag = data.get("useRag", False)
        if use_rag:
            # Get the last user message to query knowledge base
            input_text = ""
            for m in reversed(state["history"]):
                if m.get("role") == "user":
                    input_text = m["content"]
                    break
            
            if input_text:
                rag_context = await self.query_rag(input_text)
                if rag_context:
                    system_prompt += f"\n\n--- Begin Knowledge Base Context ---\n{rag_context}\n--- End Knowledge Base Context ---\n"

        # Get conversation history for context
        history = state["history"][-10:]  # last 10 messages
        messages = [{"role": m["role"], "content": m["content"]} for m in history]

        response = await call_openai(messages, system_prompt)
        state["history"].append({"role": "assistant", "content": response})

        output_var = data.get("outputVariable", "ai_response")
        state["variables"][output_var] = response

        return {"messages": [{"type": "bot", "content": response}]}

    async def _exec_ai_triage(self, node, data, state):
        # Use last user message from history, or fall back to any known variable
        input_text = ""
        for m in reversed(state["history"]):
            if m.get("role") == "user":
                input_text = m["content"]
                break
        if not input_text:
            # Try common variable names
            for var in ["user_input", "issue_desc", "search_query"]:
                input_text = state["variables"].get(var, "")
                if input_text:
                    break

        if not input_text:
            return {
                "messages": [{"type": "bot", "content": "I need a bit more information to classify your request. Could you describe what you need?"}],
                "wait_for_input": True,
                "input_variable": "user_input",
            }

        # Query KB if available
        rag_context = await self.query_rag(input_text)

        system_prompt = """You are an intelligent classification and triage assistant. 
Analyze the user's input and provide:
1. Urgency: [Critical | High | Medium | Low]
2. Category: [Technical | Sales | Billing | HR | General]
3. Recommended Action: Next steps for the user or agent
4. Summary: A 1-sentence summary of the request
Keep it professional and concise.
""" + (f"\n\nContext:\n{rag_context}" if rag_context else "")

        # Build conversation context for the LLM
        history_msgs = [{"role": m["role"], "content": m["content"]} for m in state["history"][-6:]]
        history_msgs.append({"role": "user", "content": f"User Request: {input_text}"})

        response = await call_openai(history_msgs, system_prompt)

        state["variables"]["triage_result"] = response
        return {"messages": [{"type": "bot", "content": f"📊 **Classification Result**\n\n{response}"}]}

    async def _exec_booking(self, node, data, state):
        user_name = state["variables"].get("user_name", "Valued Customer")
        
        # Mock slots for diverse purposes
        slots = [
            "Tomorrow at 10:00 AM",
            "Tomorrow at 2:30 PM",
            "Wednesday at 9:00 AM",
            "Thursday at 4:00 PM",
        ]

        msg = f"📅 **Available Times for {user_name}**\n\n"
        for i, slot in enumerate(slots, 1):
            msg += f"{i}. {slot}\n"
        msg += "\nPlease type the number of your preferred slot."

        return {
            "messages": [{"type": "bot", "content": msg}],
            "wait_for_input": True,
            "input_variable": "booking_choice",
        }

    async def _exec_smart_router(self, node, data, state):
        triage_result = state["variables"].get("triage_result", "")

        known_depts = ["Engineering", "Support", "Sales", "HR", "Finance", "General"]
        agents = {
            "Engineering": "Technical Specialist Team",
            "Support": "Customer Success Representative",
            "Sales": "Account Executive",
            "HR": "People Operations Manager",
            "Finance": "Billing Specialist",
            "General": "Customer Experience Team",
        }

        routing_prompt = """Based on the classification result, identify the best department for this request.
Respond with ONLY ONE word — the department name. Choose from: Engineering, Support, Sales, HR, Finance, General."""

        # Include conversation context
        history_msgs = [{"role": m["role"], "content": m["content"]} for m in state["history"][-4:]]
        history_msgs.append({"role": "user", "content": f"Triage Result: {triage_result}"})

        dept = await call_openai(history_msgs, routing_prompt, max_tokens=10)

        dept_name = dept.strip().strip("'\".")
        # Validate: if the response is too long or not a known dept, classify it
        if len(dept_name) > 30 or dept_name not in agents:
            # Try to match a known department from the response
            matched = next((d for d in known_depts if d.lower() in dept_name.lower()), "General")
            dept_name = matched

        state["variables"]["routed_department"] = dept_name
        agent = agents.get(dept_name, "Customer Experience Team")
        state["variables"]["assigned_agent"] = agent

        return {
            "messages": [{
                "type": "bot",
                "content": f"🔗 **Routing to {dept_name}**\n\nYour request has been assigned to our **{agent}**. They will review the details and get back to you shortly.",
            }]
        }

    async def _exec_database_record(self, node, data, state):
        # Mock generic database retrieval based on context
        triage = state["variables"].get("triage_result", "")
        category = "General"
        if "technical" in triage.lower():
            category = "Technical"
        elif "sales" in triage.lower():
            category = "Sales"
        elif "billing" in triage.lower():
            category = "Billing"

        record = {
            "status": "Active",
            "tier": "Premium",
            "category": category,
            "last_interaction": "2 days ago",
            "preferences": ["Fast Response", "Email Only"],
        }

        state["variables"]["db_record"] = json.dumps(record)

        msg = f"""🗄️ **Record Found**

**Status:** {record['status']} | **Tier:** {record['tier']}
**Category:** {record['category']}
**Last Contact:** {record['last_interaction']}
**Preferences:** {', '.join(record['preferences'])}"""

        return {"messages": [{"type": "bot", "content": msg}]}

    async def _exec_api_webhook(self, node, data, state):
        url = self._interpolate(data.get("url", ""), state["variables"])
        method = data.get("method", "GET").upper()
        body = data.get("body", {})

        if not url:
            return {"messages": [{"type": "bot", "content": "⚠️ API call skipped: no URL configured."}]}

        try:
            async with httpx.AsyncClient(timeout=10.0) as client:
                if method == "GET":
                    resp = await client.get(url)
                else:
                    resp = await client.post(url, json=body)

                state["variables"]["api_response"] = resp.text
                state["variables"]["api_status"] = str(resp.status_code)

                return {"messages": [{"type": "bot", "content": f"✅ API call successful (Status: {resp.status_code})"}]}
        except Exception as e:
            return {"messages": [{"type": "bot", "content": f"⚠️ API call failed: {str(e)[:100]}"}]}

    async def _exec_end(self, node, data, state):
        msg = self._interpolate(
            data.get("message", "Thank you! Have a great day. 👋"),
            state["variables"],
        )
        # If end message is intentionally blank, do not emit an empty chat bubble.
        if not str(msg or "").strip():
            return {"is_complete": True}
        return {"messages": [{"type": "bot", "content": msg}], "is_complete": True}

    async def _exec_sentiment(self, node, data, state):
        """Analyze the last user message for sentiment and route accordingly."""
        input_text = ""
        for m in reversed(state["history"]):
            if m.get("role") == "user":
                input_text = m["content"].lower()
                break

        positive_words = ["great", "good", "love", "thanks", "awesome", "excellent",
                          "happy", "wonderful", "amazing", "perfect", "helpful", "appreciate"]
        negative_words = ["bad", "terrible", "awful", "hate", "worst", "angry",
                          "frustrated", "disappointing", "poor", "horrible", "useless", "annoyed"]

        pos_score = sum(1 for w in positive_words if w in input_text)
        neg_score = sum(1 for w in negative_words if w in input_text)

        if pos_score > neg_score:
            sentiment = "positive"
            emoji = "😊"
        elif neg_score > pos_score:
            sentiment = "negative"
            emoji = "😟"
        else:
            sentiment = "neutral"
            emoji = "😐"

        state["variables"]["detected_sentiment"] = sentiment
        return {
            "messages": [{"type": "bot", "content": f"{emoji} Sentiment detected: **{sentiment.capitalize()}**"}],
            "next_handle": sentiment,
        }

    async def _exec_unknown(self, node, data, state):
        return {"messages": []}

    def _interpolate(self, text: str, variables: dict) -> str:
        """Replace {{variable}} placeholders with actual values."""
        for key, val in variables.items():
            text = text.replace(f"{{{{{key}}}}}", str(val))
        return text
