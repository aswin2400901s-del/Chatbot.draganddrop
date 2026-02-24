import os
from typing import Optional
from app.config import settings


async def call_openai(
    messages: list[dict],
    system_prompt: str = "You are a helpful AI assistant. Respond naturally based on the conversation context.",
    max_tokens: int = 500,
) -> str:
    """Call OpenAI API. Returns mock response if no API key."""
    if not settings.OPENAI_API_KEY:
        return _mock_ai_response(messages, system_prompt)

    try:
        from openai import AsyncOpenAI
        client = AsyncOpenAI(api_key=settings.OPENAI_API_KEY)
        response = await client.chat.completions.create(
            model="gpt-4o-mini",
            messages=[{"role": "system", "content": system_prompt}] + messages,
            max_tokens=max_tokens,
            temperature=0.7,
            timeout=15.0,
        )
        return response.choices[0].message.content or ""
    except Exception as e:
        err_msg = str(e).lower()
        if "rate_limit" in err_msg:
            return "⚠️ AI rate limit reached. Please try again in 1 minute."
        if "api_key" in err_msg or "authentication" in err_msg:
            return "⚠️ Invalid OpenAI API Key. Please check your .env file."
        return f"AI service temporarily unavailable. ({str(e)[:100]})"


def _mock_ai_response(messages: list[dict], system_prompt: str) -> str:
    """Return context-aware mock responses when no API key is configured."""
    last_user_msg = ""
    for m in reversed(messages):
        if m.get("role") == "user":
            last_user_msg = m.get("content", "").lower()
            break

    sp = system_prompt.lower()

    # Triage / classification context
    if "classification" in sp or "triage" in sp or "urgency" in sp:
        # Detect category from user message
        cat_keywords = {
            "Technical": ["error", "bug", "crash", "broken", "not working", "issue", "problem", "fail"],
            "Sales": ["pricing", "demo", "buy", "subscribe", "plan", "upgrade", "discount"],
            "Finance": ["billing", "invoice", "payment", "charge", "refund", "receipt"],
            "HR": ["leave", "employee", "payroll", "hire", "recruit", "hr"],
            "General": [],
        }
        category = "General"
        for cat, kws in cat_keywords.items():
            if any(kw in last_user_msg for kw in kws):
                category = cat
                break

        # Detect urgency from user message
        urgency = "Medium"
        if any(w in last_user_msg for w in ["urgent", "asap", "critical", "emergency", "down", "crash"]):
            urgency = "Critical"
        elif any(w in last_user_msg for w in ["important", "soon", "quickly"]):
            urgency = "High"
        elif any(w in last_user_msg for w in ["question", "info", "wondering", "curious"]):
            urgency = "Low"

        return (
            f"**Urgency:** {urgency}\n"
            f"**Category:** {category}\n"
            f"**Recommended Action:** Route to {category} team for resolution.\n"
            f"**Summary:** User submitted a {urgency.lower()}-priority {category.lower()} request."
        )

    # Routing context
    if "department" in sp or "routing" in sp:
        # Try to pick a department from the user message
        keywords = {
            "technical": "Support", "bug": "Engineering", "error": "Engineering",
            "billing": "Finance", "invoice": "Finance", "payment": "Finance",
            "sales": "Sales", "pricing": "Sales", "demo": "Sales",
            "hr": "HR", "employee": "HR", "leave": "HR",
        }
        for kw, dept in keywords.items():
            if kw in last_user_msg:
                return dept
        return "Support"

    # Shopping / product context
    if "shopper" in sp or "product" in sp or "catalog" in sp:
        return (
            "Based on your interest, here are my top recommendations:\n\n"
            "1. **Premium Plan** — Best value with all features included.\n"
            "2. **Standard Plan** — Great for small teams getting started.\n"
            "3. **Enterprise Plan** — Custom pricing for large organizations.\n\n"
            "Would you like more details on any of these?"
        )

    # Learning / education context
    if "learning" in sp or "advisor" in sp or "course" in sp:
        return (
            "Here's a structured 4-week learning path:\n\n"
            "**Week 1:** Fundamentals & core concepts\n"
            "**Week 2:** Hands-on practice & exercises\n"
            "**Week 3:** Build a real project\n"
            "**Week 4:** Review, optimize & showcase\n\n"
            "Start with free resources and gradually level up!"
        )

    # Generic fallback
    return (
        f"Thank you for your message. I've analyzed your request "
        f"and I'm ready to help. Could you provide a bit more detail "
        f"so I can give you the most relevant response?"
    )
