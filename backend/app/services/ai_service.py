"""
VSNAP.AI AI Service
Supports NVIDIA NIM, Ollama, Groq, OpenAI, and mock responses.
"""

import httpx
import time

from app.config import settings


async def call_openai(
    messages: list[dict],
    system_prompt: str = "You are a helpful AI assistant. Respond naturally based on the conversation context.",
    max_tokens: int = 500,
    temperature: float = 0.7,
    model: str | None = None,
) -> str:
    """
    Unified LLM caller. Priority:
    1. NVIDIA NIM if configured
    2. Ollama if configured and available
    3. Groq if configured
    4. OpenAI if configured
    5. Mock responses
    """
    if settings.NVIDIA_API_KEY:
        response = await _call_nvidia(messages, system_prompt, max_tokens, temperature, model)
        if _is_useful_response(response) and not _looks_like_provider_error(response):
            return response

    # Keep Ollama as optional fallback for local setups.
    if settings.OLLAMA_BASE_URL:
        ollama_available = await _ollama_available()
        if ollama_available:
            response = await _call_ollama(messages, system_prompt, max_tokens, temperature, model)
            if _is_useful_response(response) and not _looks_like_provider_error(response):
                return response

    if settings.GROQ_API_KEY:
        response = await _call_groq(messages, system_prompt, max_tokens, temperature, model)
        if not _looks_like_provider_error(response):
            return response

    if settings.OPENAI_API_KEY:
        response = await _call_openai_native(messages, system_prompt, max_tokens, temperature, model)
        if not _looks_like_provider_error(response):
            return response

    return _mock_ai_response(messages, system_prompt)


async def _call_nvidia(
    messages: list[dict],
    system_prompt: str,
    max_tokens: int,
    temperature: float,
    model: str | None,
) -> str:
    resolved_model = model or settings.NVIDIA_MODEL
    api_key = (settings.NVIDIA_API_KEY or "").strip()
    if api_key.lower().startswith("bearer "):
        api_key = api_key.split(" ", 1)[1].strip()
    payload = {
        "model": resolved_model,
        "messages": [{"role": "system", "content": system_prompt}] + messages,
        "max_tokens": max_tokens,
        "temperature": temperature,
        "top_p": 0.95,
        "stream": False,
        "chat_template_kwargs": {
            "enable_thinking": settings.NVIDIA_ENABLE_THINKING,
        },
    }
    headers = {
        "Authorization": f"Bearer {api_key}",
        "Accept": "application/json",
        "Content-Type": "application/json",
    }

    try:
        async with httpx.AsyncClient(timeout=60.0) as client:
            response = await client.post(
                f"{settings.NVIDIA_BASE_URL}/chat/completions",
                headers=headers,
                json=payload,
            )
            response.raise_for_status()
            data = response.json()
            message = data.get("choices", [{}])[0].get("message", {}) or {}
            content = message.get("content", "")

            # NVIDIA-compatible providers may return content as string, list, or object.
            if isinstance(content, str):
                return content
            if isinstance(content, list):
                parts: list[str] = []
                for item in content:
                    if isinstance(item, str):
                        parts.append(item)
                    elif isinstance(item, dict):
                        text = item.get("text") or item.get("content")
                        if isinstance(text, str):
                            parts.append(text)
                return "\n".join(p for p in parts if p).strip()
            if isinstance(content, dict):
                text = content.get("text") or content.get("content") or ""
                return text if isinstance(text, str) else ""

            return ""
    except Exception as e:
        return _handle_api_error(e, provider="NVIDIA")


async def _ollama_available() -> bool:
    try:
        async with httpx.AsyncClient(timeout=5.0) as client:
            response = await client.get(f"{settings.OLLAMA_BASE_URL}/api/tags")
            print(f"OLLAMA CHECK: status={response.status_code}")
            return response.status_code == 200
    except Exception as e:
        print(f"OLLAMA CHECK FAILED: {e}")
        return False


async def _call_ollama(
    messages: list[dict],
    system_prompt: str,
    max_tokens: int,
    temperature: float,
    model: str | None,
) -> str:
    resolved_model = model or settings.OLLAMA_MODEL
    
    # Performance Tuning Options
    options = {
        "temperature": temperature,
        "num_predict": max_tokens,
        "num_ctx": settings.OLLAMA_NUM_CTX,
    }
    if settings.OLLAMA_NUM_THREAD:
        options["num_thread"] = settings.OLLAMA_NUM_THREAD

    payload = {
        "model": resolved_model,
        "stream": False,
        "messages": [{"role": "system", "content": system_prompt}] + messages,
        "options": options,
        "keep_alive": settings.OLLAMA_KEEP_ALIVE,
    }

    start_time = time.time()
    try:
        async with httpx.AsyncClient(timeout=300.0) as client:
            print(f"Calling Ollama at {settings.OLLAMA_BASE_URL}/api/chat with model {resolved_model} (num_ctx: {settings.OLLAMA_NUM_CTX})")
            response = await client.post(
                f"{settings.OLLAMA_BASE_URL}/api/chat",
                json=payload,
            )
            print(f"Ollama response status: {response.status_code}")
            response.raise_for_status()
            data = response.json()
            # Ollama chat endpoint usually returns message.content
            # Keep a fallback for response field to be resilient.
            result = (
                data.get("message", {}).get("content", "")
                or data.get("response", "")
                or ""
            )
            
            duration = time.time() - start_time
            print(f"Ollama finish in {duration:.2f}s. Result: {result[:50]}...")
            return result
    except Exception as e:
        print(f"Ollama error: {type(e).__name__}: {str(e)}")
        return _handle_api_error(e, provider="Ollama")


async def _call_groq(
    messages: list[dict],
    system_prompt: str,
    max_tokens: int,
    temperature: float,
    model: str | None,
) -> str:
    resolved_model = model or settings.GROQ_DEFAULT_MODEL

    try:
        from openai import AsyncOpenAI

        client = AsyncOpenAI(
            api_key=settings.GROQ_API_KEY,
            base_url="https://api.groq.com/openai/v1",
        )

        response = await client.chat.completions.create(
            model=resolved_model,
            messages=[{"role": "system", "content": system_prompt}] + messages,
            max_tokens=max_tokens,
            temperature=temperature,
            timeout=30.0,
        )

        return response.choices[0].message.content or ""

    except Exception as e:
        return _handle_api_error(e, provider="Groq")


async def _call_openai_native(
    messages: list[dict],
    system_prompt: str,
    max_tokens: int,
    temperature: float,
    model: str | None,
) -> str:
    resolved_model = model or "gpt-4o-mini"

    try:
        from openai import AsyncOpenAI

        client = AsyncOpenAI(api_key=settings.OPENAI_API_KEY)

        response = await client.chat.completions.create(
            model=resolved_model,
            messages=[{"role": "system", "content": system_prompt}] + messages,
            max_tokens=max_tokens,
            temperature=temperature,
            timeout=15.0,
        )

        return response.choices[0].message.content or ""

    except Exception as e:
        return _handle_api_error(e, provider="OpenAI")


def _handle_api_error(e: Exception, provider: str) -> str:
    err = str(e).lower()

    if "rate_limit" in err or "429" in err:
        return f"{provider} rate limit reached. Please wait a moment and try again."
    if "api_key" in err or "authentication" in err or "401" in err:
        return f"Invalid {provider} API key. Please check your .env file."
    if "model_not_found" in err or "does not exist" in err:
        return f"Model not found on {provider}. Check your configured model."
    if "context_length" in err or "maximum context" in err:
        return "Conversation is too long for this model. Try starting a new session."
    if "timeout" in err or "timed out" in err:
        return f"{provider} request timed out. Please try again."
    if "connection" in err or "network" in err:
        return f"Cannot reach {provider}. Check your connection or local service."

    if not err:
        return f"AI service temporarily unavailable. ({provider} error: {type(e).__name__})"
    
    return f"AI service temporarily unavailable. ({provider}: {err[:150]})"


def _looks_like_provider_error(text: str) -> bool:
    lowered = (text or "").lower()
    patterns = [
        "ai service temporarily unavailable",
        "invalid nvidia api key",
        "invalid groq api key",
        "invalid openai api key",
        "invalid ollama api key",
        "rate limit reached",
        "request timed out",
        "cannot reach ",
        "model not found",
        "error code: 429",
        "quota",
    ]
    return any(pattern in lowered for pattern in patterns)


def _is_useful_response(text: str) -> bool:
    """
    Filters empty/placeholder responses that are technically non-empty
    but not useful to end users.
    """
    cleaned = (text or "").strip()
    if not cleaned:
        return False
    if cleaned in {"...", "…", ".", ".."}:
        return False
    return True


def _mock_ai_response(messages: list[dict], system_prompt: str) -> str:
    return (
        "I'm sorry, I'm currently unable to connect to any AI services (NVIDIA, Ollama, Groq, or OpenAI). "
        "Please check your provider API key(s) in the .env file."
    )


async def call_groq_json(
    messages: list[dict],
    system_prompt: str,
    max_tokens: int = 300,
) -> str:
    json_prompt = (
        system_prompt.rstrip()
        + "\n\nIMPORTANT: Respond with valid JSON only. "
        "No explanation, no markdown code fences, no extra text."
    )
    return await call_openai(
        messages,
        system_prompt=json_prompt,
        max_tokens=max_tokens,
        temperature=0.1,
    )


async def call_groq_short(
    messages: list[dict],
    system_prompt: str,
    max_tokens: int = 10,
) -> str:
    return await call_openai(
        messages,
        system_prompt=system_prompt,
        max_tokens=max_tokens,
        temperature=0.0,
    )
