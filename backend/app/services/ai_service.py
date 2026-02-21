import os
from typing import Optional
from app.config import settings


async def call_openai(
    messages: list[dict],
    system_prompt: str = "You are a helpful healthcare assistant.",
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
        return f"AI service temporarily unavailable. ({str(e)[:100]})"


def _mock_ai_response(messages: list[dict], system_prompt: str) -> str:
    """Return intelligent mock responses for demo."""
    last_user_msg = ""
    for m in reversed(messages):
        if m.get("role") == "user":
            last_user_msg = m.get("content", "").lower()
            break

    if any(w in last_user_msg for w in ["chest pain", "heart", "cardiac"]):
        return "⚠️ Based on your symptoms, I recommend seeking immediate medical attention. Chest pain can be a sign of a serious cardiac event. Please call 911 or go to the nearest emergency room right away."
    elif any(w in last_user_msg for w in ["fever", "temperature", "hot"]):
        return "A fever can indicate your body is fighting an infection. Monitor your temperature — if it's above 103°F (39.4°C), seek medical attention. Stay hydrated and rest. Would you like me to help you book an appointment?"
    elif any(w in last_user_msg for w in ["appointment", "book", "schedule"]):
        return "I can help you schedule an appointment! Our next available slots are:\n• Dr. Smith (General) — Tomorrow 10:00 AM\n• Dr. Johnson (Cardiology) — Wednesday 2:00 PM\n• Dr. Lee (Urgent Care) — Today 4:30 PM\n\nWhich would you prefer?"
    elif any(w in last_user_msg for w in ["insurance", "coverage", "claim"]):
        return "I can help verify your insurance coverage. Our hospital accepts most major insurance plans including Blue Cross, Aetna, Cigna, and United Health. Your estimated co-pay for a general consultation is $25-$50. Would you like me to run a full eligibility check?"
    else:
        return "Thank you for reaching out to VSNAP.AI Healthcare. I'm here to help you with symptoms assessment, appointment booking, insurance verification, and connecting you with the right specialist. How can I assist you today?"
