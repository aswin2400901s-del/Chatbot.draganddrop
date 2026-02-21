"""
Seed the database with demo user, flows, and templates.
"""
import asyncio
import uuid
import sys
import os

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.dirname(__file__))))

from app.database import AsyncSessionLocal
from app.models.user import User
from app.models.flow import Flow
from app.auth import hash_password
from sqlalchemy import select


DEMO_FLOWS = [
    {
        "name": "Intelligent Triage Bot",
        "description": "Smart assessment bot that classifies user needs and routes to the right department.",
        "is_template": True,
        "template_category": "Support",
        "thumbnail_color": "#0F766E",
        "flow_data": {
            "nodes": [
                {"id": "start-1", "type": "startNode", "position": {"x": 50, "y": 200}, "data": {"label": "Start"}},
                {"id": "msg-1", "type": "messageNode", "position": {"x": 250, "y": 200}, "data": {"message": "Welcome to our support center. How can I help you today?"}},
                {"id": "qr-1", "type": "quickRepliesNode", "position": {"x": 500, "y": 200}, "data": {"message": "Please select a category:", "buttons": ["Technical Issue", "Billing Info", "Sales Enquiry", "Other"], "variable": "intent"}},
                {"id": "cond-1", "type": "conditionNode", "position": {"x": 750, "y": 200}, "data": {"variable": "intent", "operator": "contains", "value": "Technical", "label": "Technical?"}},
                {"id": "input-1", "type": "userInputNode", "position": {"x": 1000, "y": 100}, "data": {"placeholder": "Please describe your issue...", "variable": "issue_desc"}},
                {"id": "triage-1", "type": "aiTriageNode", "position": {"x": 1250, "y": 100}, "data": {"label": "AI Assessment"}},
                {"id": "history-1", "type": "databaseRecordNode", "position": {"x": 1500, "y": 100}, "data": {"label": "Fetch User Data"}},
                {"id": "router-1", "type": "smartRouterNode", "position": {"x": 1750, "y": 100}, "data": {"label": "Smart Route"}},
                {"id": "end-1", "type": "endNode", "position": {"x": 2000, "y": 200}, "data": {"message": "Agent notified. You'll hear from us shortly!"}},
                {"id": "msg-other", "type": "messageNode", "position": {"x": 1000, "y": 350}, "data": {"message": "Sure, let me find the right information for you."}},
            ],
            "edges": [
                {"id": "e1", "source": "start-1", "target": "msg-1"},
                {"id": "e2", "source": "msg-1", "target": "qr-1"},
                {"id": "e3", "source": "qr-1", "target": "cond-1"},
                {"id": "e4", "source": "cond-1", "target": "input-1", "sourceHandle": "true"},
                {"id": "e5", "source": "cond-1", "target": "msg-other", "sourceHandle": "false"},
                {"id": "e6", "source": "input-1", "target": "triage-1"},
                {"id": "e7", "source": "triage-1", "target": "history-1"},
                {"id": "e8", "source": "history-1", "target": "router-1"},
                {"id": "e9", "source": "router-1", "target": "end-1"},
                {"id": "e10", "source": "msg-other", "target": "end-1"},
            ],
        },
    },
    {
        "name": "E-commerce Sales Assistant",
        "description": "Product recommendations and booking demo calls.",
        "is_template": True,
        "template_category": "Sales",
        "thumbnail_color": "#1E40AF",
        "flow_data": {
            "nodes": [
                {"id": "start-1", "type": "startNode", "position": {"x": 50, "y": 200}, "data": {}},
                {"id": "msg-1", "type": "messageNode", "position": {"x": 250, "y": 200}, "data": {"message": "Looking for something special? I can help you find the perfect product."}},
                {"id": "input-1", "type": "userInputNode", "position": {"x": 515, "y": 200}, "data": {"placeholder": "What are you looking for today?", "variable": "search_query"}},
                {"id": "ai-1", "type": "aiAgentNode", "position": {"x": 780, "y": 200}, "data": {"systemPrompt": "You are a savvy personal shopper. Based on {{search_query}}, suggest 3 top-rated products from our catalog and explain why they match the user's needs.", "useRag": True}},
                {"id": "qr-1", "type": "quickRepliesNode", "position": {"x": 1045, "y": 200}, "data": {"message": "Would you like to speak with a product specialist?", "buttons": ["Yes, book a call", "No, just browsing"], "variable": "book_call"}},
                {"id": "book-1", "type": "bookingNode", "position": {"x": 1310, "y": 200}, "data": {"label": "Book Sales Call"}},
                {"id": "end-1", "type": "endNode", "position": {"x": 1575, "y": 200}, "data": {"message": "Happy shopping!"}},
            ],
            "edges": [
                {"id": "e1", "source": "start-1", "target": "msg-1"},
                {"id": "e2", "source": "msg-1", "target": "input-1"},
                {"id": "e3", "source": "input-1", "target": "ai-1"},
                {"id": "e4", "source": "ai-1", "target": "qr-1"},
                {"id": "e5", "source": "qr-1", "target": "book-1"},
                {"id": "e6", "source": "book-1", "target": "end-1"},
            ],
        },
    },
    {
        "name": "Learning Paths Guide",
        "description": "Personalized education assistant for course recommendations.",
        "is_template": True,
        "template_category": "Education",
        "thumbnail_color": "#D97706",
        "flow_data": {
            "nodes": [
                {"id": "start-1", "type": "startNode", "position": {"x": 100, "y": 200}, "data": {}},
                {"id": "msg-1", "type": "messageNode", "position": {"x": 350, "y": 200}, "data": {"message": "Ready to start your learning journey? I'll help you find the best path."}},
                {"id": "input-1", "type": "userInputNode", "position": {"x": 600, "y": 200}, "data": {"placeholder": "What skill do you want to learn?", "variable": "skill"}},
                {"id": "ai-1", "type": "aiAgentNode", "position": {"x": 850, "y": 200}, "data": {"systemPrompt": "You are academic advisor. For the skill {{skill}}, provide a structured 4-week learning path with milestones and resources.", "useRag": False}},
                {"id": "end-1", "type": "endNode", "position": {"x": 1100, "y": 200}, "data": {"message": "You've got this! Start learning today!"}},
            ],
            "edges": [
                {"id": "e1", "source": "start-1", "target": "msg-1"},
                {"id": "e2", "source": "msg-1", "target": "input-1"},
                {"id": "e3", "source": "input-1", "target": "ai-1"},
                {"id": "e4", "source": "ai-1", "target": "end-1"},
            ],
        },
    },

]


async def seed():
    async with AsyncSessionLocal() as db:
        # Check if already seeded
        existing = await db.scalar(select(User).where(User.email == "admin@vsnap.ai"))
        if existing:
            print("Database already seeded, skipping.")
            return

        # Create admin user
        admin = User(
            email="admin@vsnap.ai",
            hashed_password=await hash_password("password123"),
            full_name="VSNAP Admin",
            is_superuser=True,
        )
        db.add(admin)
        await db.flush()

        # Create template flows
        for flow_def in DEMO_FLOWS:
            flow = Flow(
                user_id=admin.id,
                is_published=True,
                **flow_def,
            )
            db.add(flow)

        await db.commit()
        print(f"Seeded admin user and {len(DEMO_FLOWS)} template flows.")


if __name__ == "__main__":
    asyncio.run(seed())
