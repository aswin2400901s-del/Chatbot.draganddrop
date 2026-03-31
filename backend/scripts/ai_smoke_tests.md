## AI & RAG Smoke Tests

Run these steps after starting the backend (`python backend/app.py`) and frontend to verify that the LLM + flows work end‑to‑end.

### 1. Verify Ollama is reachable

```bash
curl http://127.0.0.1:11434/api/tags
```

You should see a JSON list of models. Make sure the model in `OLLAMA_MODEL` exists.

### 2. Test a simple AI flow (no RAG)

1. Log in with the demo account (`admin@vsnap.ai` / `password123`).
2. In the flow editor, create a flow with:
   - `startNode` → `userInputNode` (variable: `user_input`) → `aiAgentNode`.
   - In the `aiAgentNode` configuration:
     - Set `systemPrompt` to: `You are a helpful assistant for general questions.`
     - Set `useRag` to **off**.
3. Publish the flow.
4. From the dashboard or public chat, send a few questions (e.g. “Explain what VSNAP.AI does”).

Expected:
- Bot replies naturally using the Ollama model, even with multiple turns in the same session.

### 3. Test an AI + RAG flow

1. Upload a small text file under **Knowledge Base** (e.g. `test_knowledge.txt`) with a couple of paragraphs that mention a distinctive fact.
2. Create a flow:
   - `startNode` → `userInputNode` (variable: `search_query`) → `aiAgentNode`.
   - In the `aiAgentNode`:
     - Set `systemPrompt` to: `You are a domain expert. Answer using the reference knowledge when it is relevant.`
     - Set `useRag` to **on**.
3. Publish the flow and ask a question that is clearly answerable from your uploaded file.

Expected:
- The reply clearly uses information from your uploaded document.
- If you ask unrelated questions, the model still answers from general knowledge.

### 4. Observe failure behavior

Stop Ollama and call the same flows again.

Expected:
- Responses are clear that the AI service is unavailable or that no provider is configured, rather than hanging or crashing.

