import asyncio
import json
from sqlalchemy import select, desc
from app.database import AsyncSessionLocal
from app.models.flow import Flow

CORRECTED_FLOW_DATA = {
    "nodes": [
        {"id": "start-1", "type": "startNode", "position": {"x": 50, "y": 200}, "data": {}},
        {"id": "msg-welcome", "type": "messageNode", "position": {"x": 250, "y": 200}, "data": {"message": "Welcome! 👋 Ask me anything about Python programming. I'll use my knowledge base to help you."}},
        {"id": "input-question", "type": "userInputNode", "position": {"x": 500, "y": 200}, "data": {"placeholder": "Ask me about Python...", "variable": "user_question"}},
        {"id": "ai-rag", "type": "aiAgentNode", "position": {"x": 750, "y": 200}, "data": {"systemPrompt": "You are a Python programming expert. Answer the user's question based on the provided documentation and knowledge base. Be clear, concise, and helpful.", "outputVariable": "response", "useRag": True}},
        {"id": "msg-response", "type": "messageNode", "position": {"x": 1000, "y": 200}, "data": {"message": "{{response}}"}},
        {"id": "qr-continue", "type": "quickRepliesNode", "position": {"x": 1250, "y": 200}, "data": {"message": "Would you like to ask another question?", "buttons": ["Yes, continue", "No, thanks"], "variable": "user_choice"}},
        {"id": "cond-loop", "type": "conditionNode", "position": {"x": 1500, "y": 200}, "data": {"variable": "user_choice", "operator": "contains", "value": "Yes"}},
        {"id": "msg-thanks", "type": "messageNode", "position": {"x": 1750, "y": 100}, "data": {"message": "Thanks for using the Python Help Bot! Feel free to come back anytime. 👋"}},
        {"id": "end-1", "type": "endNode", "position": {"x": 1900, "y": 200}, "data": {"message": "Conversation ended."}}
    ],
    "edges": [
        {"id": "e1", "source": "start-1", "target": "msg-welcome"},
        {"id": "e2", "source": "msg-welcome", "target": "input-question"},
        {"id": "e3", "source": "input-question", "target": "ai-rag"},
        {"id": "e4", "source": "ai-rag", "target": "msg-response"},
        {"id": "e5", "source": "msg-response", "target": "qr-continue"},
        {"id": "e6", "source": "qr-continue", "target": "cond-loop"},
        {"id": "e7", "source": "cond-loop", "target": "input-question", "sourceHandle": "true"},
        {"id": "e8", "source": "cond-loop", "target": "msg-thanks", "sourceHandle": "false"},
        {"id": "e9", "source": "msg-thanks", "target": "end-1"}
    ]
}

async def fix():
    async with AsyncSessionLocal() as db:
        result = await db.execute(select(Flow).where(Flow.name == "Untitled Flow").order_by(desc(Flow.updated_at)))
        flow = result.scalars().first()
        
        if not flow:
            print("❌ No Untitled Flow found")
            return
        
        flow.flow_data = CORRECTED_FLOW_DATA
        await db.commit()
        
        print("=" * 80)
        print("✅ FLOW CORRECTED!")
        print("=" * 80)
        print(f"\n📊 New Structure: {len(CORRECTED_FLOW_DATA['nodes'])} Nodes, {len(CORRECTED_FLOW_DATA['edges'])} Connections")
        print("\n🔗 Flow Path:")
        print("  Start → Welcome → Input Question → AI Agent (RAG) → Display Response")
        print("       → Ask to Continue? → Condition")
        print("       ├─ YES → Loop back to Input")
        print("       └─ NO → Thanks Message → End\n")
        print("✨ Changes:")
        print("  ✓ Removed orphaned AI Agent node")
        print("  ✓ Added Message Node to display {{response}}")
        print("  ✓ Replaced broken condition with Quick Replies")
        print("  ✓ Added proper variable names (user_choice)")
        print("  ✓ Added loop capability")
        print("  ✓ Fixed RAG configuration")
        print("\n🧪 Ready to test in Chat Sandbox!")

asyncio.run(fix())
