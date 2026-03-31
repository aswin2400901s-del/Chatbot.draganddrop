#!/usr/bin/env python3
"""
Script to create a corrected version of the Untitled Flow
"""
import asyncio
import sys
import os
import json
import uuid

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)) + '/backend')

from app.database import AsyncSessionLocal
from app.models.flow import Flow
from sqlalchemy import select, desc


CORRECTED_FLOW_DATA = {
    "nodes": [
        {
            "id": "start-1",
            "type": "startNode",
            "position": {"x": 50, "y": 200},
            "data": {}
        },
        {
            "id": "msg-welcome",
            "type": "messageNode",
            "position": {"x": 250, "y": 200},
            "data": {
                "message": "Welcome! 👋 Ask me anything about Python programming. I'll use my knowledge base to help you."
            }
        },
        {
            "id": "input-question",
            "type": "userInputNode",
            "position": {"x": 500, "y": 200},
            "data": {
                "placeholder": "Ask me about Python...",
                "variable": "user_question"
            }
        },
        {
            "id": "ai-rag",
            "type": "aiAgentNode",
            "position": {"x": 750, "y": 200},
            "data": {
                "systemPrompt": "You are a Python programming expert. Answer the user's question based on the provided documentation and knowledge base. Be clear, concise, and helpful.",
                "outputVariable": "response",
                "useRag": True
            }
        },
        {
            "id": "msg-response",
            "type": "messageNode",
            "position": {"x": 1000, "y": 200},
            "data": {
                "message": "{{response}}"
            }
        },
        {
            "id": "qr-continue",
            "type": "quickRepliesNode",
            "position": {"x": 1250, "y": 200},
            "data": {
                "message": "Would you like to ask another question?",
                "buttons": ["Yes, continue", "No, thanks"],
                "variable": "user_choice"
            }
        },
        {
            "id": "cond-loop",
            "type": "conditionNode",
            "position": {"x": 1500, "y": 200},
            "data": {
                "variable": "user_choice",
                "operator": "contains",
                "value": "Yes"
            }
        },
        {
            "id": "msg-thanks",
            "type": "messageNode",
            "position": {"x": 1750, "y": 100},
            "data": {
                "message": "Thanks for using the Python Help Bot! Feel free to come back anytime. 👋"
            }
        },
        {
            "id": "end-1",
            "type": "endNode",
            "position": {"x": 1900, "y": 200},
            "data": {
                "message": "Conversation ended."
            }
        }
    ],
    "edges": [
        {"id": "e1", "source": "start-1", "target": "msg-welcome"},
        {"id": "e2", "source": "msg-welcome", "target": "input-question"},
        {"id": "e3", "source": "input-question", "target": "ai-rag"},
        {"id": "e4", "source": "ai-rag", "target": "msg-response"},
        {"id": "e5", "source": "msg-response", "target": "qr-continue"},
        {"id": "e6", "source": "qr-continue", "target": "cond-loop"},
        # If user says "Yes", loop back to input
        {"id": "e7", "source": "cond-loop", "target": "input-question", "sourceHandle": "true"},
        # If user says "No", show thanks and end
        {"id": "e8", "source": "cond-loop", "target": "msg-thanks", "sourceHandle": "false"},
        {"id": "e9", "source": "msg-thanks", "target": "end-1"}
    ]
}


async def create_corrected_flow():
    async with AsyncSessionLocal() as db:
        # Get the existing Untitled Flow
        result = await db.execute(
            select(Flow).where(Flow.name == "Untitled Flow").order_by(Flow.updated_at.desc())
        )
        flow = result.scalars().first()
        
        if not flow:
            print("❌ No 'Untitled Flow' found!")
            return
        
        print("=" * 80)
        print("🔧 CORRECTING FLOW...")
        print("=" * 80)
        
        # Update the flow data
        flow.flow_data = CORRECTED_FLOW_DATA
        
        await db.commit()
        await db.refresh(flow)
        
        print("\n✅ Flow has been corrected!")
        print(f"\n📊 New Structure:")
        print(f"  • {len(CORRECTED_FLOW_DATA['nodes'])} Nodes")
        print(f"  • {len(CORRECTED_FLOW_DATA['edges'])} Connections")
        
        print(f"\n🔗 Flow Path:")
        print(f"  Start → Welcome Message → User Input → AI Agent (RAG)")
        print(f"       → Display Response → Ask to Continue?")
        print(f"       ├─ YES → Loop back to User Input")
        print(f"       └─ NO → Thanks Message → End")
        
        print("\n" + "=" * 80)
        print("✨ Changes Made:")
        print("=" * 80)
        print("""
✅ Removed orphaned AI Agent node
✅ Removed broken condition logic
✅ Added Message Node to display {{response}}
✅ Replaced confusing message with Quick Replies
✅ Added loop capability (user can ask multiple questions)
✅ Added proper end message
✅ Fixed variable names (user_choice instead of yes/no)
✅ RAG is enabled on the main AI Agent
        """)
        
        print("\n" + "=" * 80)
        print("🧪 Ready to Test!")
        print("=" * 80)
        print("\nGo to Chat Sandbox and:")
        print("  1. Type a Python question")
        print("  2. AI will retrieve from knowledge base + respond")
        print("  3. Choose to continue or end")
        print("  4. Loop continues if you select 'Yes, continue'")


if __name__ == "__main__":
    asyncio.run(create_corrected_flow())
