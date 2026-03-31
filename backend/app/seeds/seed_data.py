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
                {"id": "msg-confirm-call", "type": "messageNode", "position": {"x": 1575, "y": 200}, "data": {"message": "Great! We've received your request for choice #{{booking_choice}}. A product specialist will call you at the selected time. ☎️"}},
                {"id": "end-1", "type": "endNode", "position": {"x": 1840, "y": 200}, "data": {"message": "Happy shopping!"}},
            ],
            "edges": [
                {"id": "e1", "source": "start-1", "target": "msg-1"},
                {"id": "e2", "source": "msg-1", "target": "input-1"},
                {"id": "e3", "source": "input-1", "target": "ai-1"},
                {"id": "e4", "source": "ai-1", "target": "qr-1"},
                {"id": "e5", "source": "qr-1", "target": "book-1"},
                {"id": "e6", "source": "book-1", "target": "msg-confirm-call"},
                {"id": "e7", "source": "msg-confirm-call", "target": "end-1"},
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
    # ── NEW TEMPLATES ──────────────────────────────────────────
    {
        "name": "HR Onboarding Bot",
        "description": "Guide new employees through company onboarding and policy acknowledgement.",
        "is_template": True,
        "template_category": "HR",
        "thumbnail_color": "#7C3AED",
        "flow_data": {
            "nodes": [
                {"id": "start-1", "type": "startNode", "position": {"x": 50, "y": 200}, "data": {}},
                {"id": "msg-1", "type": "messageNode", "position": {"x": 250, "y": 200}, "data": {"message": "Welcome aboard! 🎉 Let's get you set up. I'll guide you through a few quick steps."}},
                {"id": "input-name", "type": "userInputNode", "position": {"x": 500, "y": 200}, "data": {"placeholder": "What's your full name?", "variable": "employee_name"}},
                {"id": "qr-dept", "type": "quickRepliesNode", "position": {"x": 750, "y": 200}, "data": {"message": "Which department are you joining?", "buttons": ["Engineering", "Marketing", "Sales", "Operations", "Design"], "variable": "department"}},
                {"id": "ai-1", "type": "aiAgentNode", "position": {"x": 1000, "y": 200}, "data": {"systemPrompt": "You are an HR onboarding assistant. The new employee {{employee_name}} is joining the {{department}} department. Provide a friendly welcome message with their first-week checklist: IT setup, team intro, policy review, and benefits enrollment.", "useRag": False}},
                {"id": "qr-confirm", "type": "quickRepliesNode", "position": {"x": 1250, "y": 200}, "data": {"message": "Do you acknowledge the company policies?", "buttons": ["Yes, I acknowledge", "I have questions"], "variable": "policy_ack"}},
                {"id": "end-1", "type": "endNode", "position": {"x": 1500, "y": 200}, "data": {"message": "You're all set, {{employee_name}}! Your manager will reach out shortly. 🚀"}},
            ],
            "edges": [
                {"id": "e1", "source": "start-1", "target": "msg-1"},
                {"id": "e2", "source": "msg-1", "target": "input-name"},
                {"id": "e3", "source": "input-name", "target": "qr-dept"},
                {"id": "e4", "source": "qr-dept", "target": "ai-1"},
                {"id": "e5", "source": "ai-1", "target": "qr-confirm"},
                {"id": "e6", "source": "qr-confirm", "target": "end-1"},
            ],
        },
    },
    {
        "name": "Customer Feedback Survey",
        "description": "Collect NPS scores and qualitative feedback with smart follow-ups.",
        "is_template": True,
        "template_category": "Marketing",
        "thumbnail_color": "#DB2777",
        "flow_data": {
            "nodes": [
                {"id": "start-1", "type": "startNode", "position": {"x": 50, "y": 200}, "data": {}},
                {"id": "msg-1", "type": "messageNode", "position": {"x": 250, "y": 200}, "data": {"message": "Hi there! We'd love to hear about your experience. This will only take 30 seconds."}},
                {"id": "qr-rating", "type": "quickRepliesNode", "position": {"x": 500, "y": 200}, "data": {"message": "How would you rate your overall experience?", "buttons": ["⭐ Excellent", "👍 Good", "😐 Average", "👎 Poor"], "variable": "rating"}},
                {"id": "input-feedback", "type": "userInputNode", "position": {"x": 750, "y": 200}, "data": {"placeholder": "What could we do better?", "variable": "feedback_text"}},
                {"id": "ai-1", "type": "aiAgentNode", "position": {"x": 1000, "y": 200}, "data": {"systemPrompt": "You are a customer success analyst. The customer rated us '{{rating}}' and said: '{{feedback_text}}'. Acknowledge their feedback warmly, provide a brief thank you, and if the rating is poor/average, offer to escalate to a manager.", "useRag": False}},
                {"id": "end-1", "type": "endNode", "position": {"x": 1250, "y": 200}, "data": {"message": "Thank you for your feedback! It helps us improve every day. 💜"}},
            ],
            "edges": [
                {"id": "e1", "source": "start-1", "target": "msg-1"},
                {"id": "e2", "source": "msg-1", "target": "qr-rating"},
                {"id": "e3", "source": "qr-rating", "target": "input-feedback"},
                {"id": "e4", "source": "input-feedback", "target": "ai-1"},
                {"id": "e5", "source": "ai-1", "target": "end-1"},
            ],
        },
    },
    {
        "name": "IT Helpdesk Bot",
        "description": "Troubleshoot common IT issues like password resets, VPN, and hardware requests.",
        "is_template": True,
        "template_category": "IT",
        "thumbnail_color": "#0891B2",
        "flow_data": {
            "nodes": [
                {"id": "start-1", "type": "startNode", "position": {"x": 50, "y": 200}, "data": {}},
                {"id": "msg-1", "type": "messageNode", "position": {"x": 250, "y": 200}, "data": {"message": "Hello! I'm the IT Helpdesk Bot. What can I help you with?"}},
                {"id": "qr-issue", "type": "quickRepliesNode", "position": {"x": 500, "y": 200}, "data": {"message": "Select your issue type:", "buttons": ["Password Reset", "VPN / Network", "Hardware Request", "Software Install", "Other"], "variable": "it_issue"}},
                {"id": "cond-pw", "type": "conditionNode", "position": {"x": 750, "y": 200}, "data": {"variable": "it_issue", "operator": "contains", "value": "Password", "label": "Password?"}},
                {"id": "msg-pw", "type": "messageNode", "position": {"x": 1000, "y": 80}, "data": {"message": "🔑 To reset your password:\n1. Go to https://portal.company.com/reset\n2. Enter your email\n3. Follow the verification steps\n\nIf you're still locked out, contact IT at ext. 4500."}},
                {"id": "input-other", "type": "userInputNode", "position": {"x": 1000, "y": 320}, "data": {"placeholder": "Describe your issue in detail...", "variable": "it_detail"}},
                {"id": "triage-1", "type": "aiTriageNode", "position": {"x": 1250, "y": 320}, "data": {"label": "Classify Issue"}},
                {"id": "end-1", "type": "endNode", "position": {"x": 1500, "y": 200}, "data": {"message": "Ticket created. Our IT team will reach out within 2 hours. 🎫"}},
            ],
            "edges": [
                {"id": "e1", "source": "start-1", "target": "msg-1"},
                {"id": "e2", "source": "msg-1", "target": "qr-issue"},
                {"id": "e3", "source": "qr-issue", "target": "cond-pw"},
                {"id": "e4", "source": "cond-pw", "target": "msg-pw", "sourceHandle": "true"},
                {"id": "e5", "source": "cond-pw", "target": "input-other", "sourceHandle": "false"},
                {"id": "e6", "source": "input-other", "target": "triage-1"},
                {"id": "e7", "source": "triage-1", "target": "end-1"},
                {"id": "e8", "source": "msg-pw", "target": "end-1"},
            ],
        },
    },
    {
        "name": "Lead Qualification Bot",
        "description": "Qualify inbound leads with a series of questions and route to sales reps.",
        "is_template": True,
        "template_category": "Sales",
        "thumbnail_color": "#059669",
        "flow_data": {
            "nodes": [
                {"id": "start-1", "type": "startNode", "position": {"x": 50, "y": 200}, "data": {}},
                {"id": "msg-1", "type": "messageNode", "position": {"x": 250, "y": 200}, "data": {"message": "Thanks for your interest! Let me connect you with the right person. Quick few questions first."}},
                {"id": "input-name", "type": "userInputNode", "position": {"x": 500, "y": 200}, "data": {"placeholder": "Your name?", "variable": "lead_name"}},
                {"id": "input-company", "type": "userInputNode", "position": {"x": 750, "y": 200}, "data": {"placeholder": "Company name?", "variable": "company"}},
                {"id": "qr-size", "type": "quickRepliesNode", "position": {"x": 1000, "y": 200}, "data": {"message": "Company size?", "buttons": ["1-10", "11-50", "51-200", "200+"], "variable": "company_size"}},
                {"id": "qr-budget", "type": "quickRepliesNode", "position": {"x": 1250, "y": 200}, "data": {"message": "Monthly budget range?", "buttons": ["< $500", "$500–$2K", "$2K–$10K", "$10K+"], "variable": "budget"}},
                {"id": "router-1", "type": "smartRouterNode", "position": {"x": 1500, "y": 200}, "data": {"label": "Assign Rep"}},
                {"id": "end-1", "type": "endNode", "position": {"x": 1750, "y": 200}, "data": {"message": "Perfect, {{lead_name}}! A sales rep from our team will reach out within 24 hours. 🤝"}},
            ],
            "edges": [
                {"id": "e1", "source": "start-1", "target": "msg-1"},
                {"id": "e2", "source": "msg-1", "target": "input-name"},
                {"id": "e3", "source": "input-name", "target": "input-company"},
                {"id": "e4", "source": "input-company", "target": "qr-size"},
                {"id": "e5", "source": "qr-size", "target": "qr-budget"},
                {"id": "e6", "source": "qr-budget", "target": "router-1"},
                {"id": "e7", "source": "router-1", "target": "end-1"},
            ],
        },
    },
    {
        "name": "Hospital & Wellness Assistant",
        "description": "Comprehensive healthcare assistant for triage, symptom checking, and specialized booking.",
        "is_template": True,
        "template_category": "Healthcare",
        "thumbnail_color": "#EF4444",
        "flow_data": {
            "nodes": [
                {"id": "start-h1", "type": "startNode", "position": {"x": 50, "y": 240}, "data": {}},
                {"id": "msg-h1", "type": "messageNode", "position": {"x": 280, "y": 240}, "data": {"message": "Welcome to VSPAN Health. 🏥 Your wellness is our priority. How can I assist you today?"}},
                {"id": "qr-service", "type": "quickRepliesNode", "position": {"x": 550, "y": 240}, "data": {"message": "Please select a service:", "buttons": ["Book Appointment", "Branch Info", "Home Care", "Laboratory", "Insurance Support"], "variable": "service_type"}},
                {"id": "cond-book", "type": "conditionNode", "position": {"x": 820, "y": 150}, "data": {"variable": "service_type", "operator": "contains", "value": "Book", "label": "Booking?"}},
                {"id": "input-symp", "type": "userInputNode", "position": {"x": 1100, "y": 80}, "data": {"placeholder": "Please briefly describe your symptoms...", "variable": "symptoms"}},
                {"id": "ai-triage", "type": "aiTriageNode", "position": {"x": 1380, "y": 80}, "data": {"label": "AI Symptom Analysis"}},
                {"id": "book-h1", "type": "bookingNode", "position": {"x": 1660, "y": 80}, "data": {"label": "Schedule Specialist"}},
                {"id": "msg-branches", "type": "messageNode", "position": {"x": 1100, "y": 320}, "data": {"message": "📍 Our Branches:\n\n1. **Yelahanka Branch**\nPhone: +91 999 000 1111\nHours: 24/7\n\n2. **Koramangala Wellness**\nPhone: +91 999 000 2222\nHours: 9 AM - 9 PM\n\nWhich one are you closest to?"}},
                {"id": "qr-loc", "type": "quickRepliesNode", "position": {"x": 1380, "y": 320}, "data": {"message": "Select Location:", "buttons": ["Yelahanka", "Koramangala"], "variable": "location"}},
                {"id": "msg-confirm-book", "type": "messageNode", "position": {"x": 1950, "y": 80}, "data": {"message": "✅ **Appointment Selection Confirmed**\n\nWe have registered your preference for choice #{{booking_choice}}. A specialist from our team will confirm your exact time via SMS shortly. Please keep your phone handy! 📱"}},
                {"id": "end-h1", "type": "endNode", "position": {"x": 2220, "y": 240}, "data": {"message": "Thank you for choosing VSPAN Health. Stay safe and healthy! ❤️"}}
            ],
            "edges": [
                {"id": "eh1", "source": "start-h1", "target": "msg-h1"},
                {"id": "eh2", "source": "msg-h1", "target": "qr-service"},
                {"id": "eh3", "source": "qr-service", "target": "cond-book"},
                {"id": "eh4", "source": "cond-book", "target": "input-symp", "sourceHandle": "true"},
                {"id": "eh5", "source": "input-symp", "target": "ai-triage"},
                {"id": "eh6", "source": "ai-triage", "target": "book-h1"},
                {"id": "eh7", "source": "book-h1", "target": "msg-confirm-book"},
                {"id": "eh8", "source": "cond-book", "target": "msg-branches", "sourceHandle": "false"},
                {"id": "eh9", "source": "msg-branches", "target": "qr-loc"},
                {"id": "eh10", "source": "qr-loc", "target": "end-h1"},
                {"id": "eh11", "source": "msg-confirm-book", "target": "end-h1"},
            ],
        },
    },
]


async def seed():
    async with AsyncSessionLocal() as db:
        # Create or get admin user
        admin = await db.scalar(select(User).where(User.email == "admin@vsnap.ai"))
        if not admin:
            admin = User(
                email="admin@vsnap.ai",
                hashed_password=await hash_password("password123"),
                full_name="VSNAP Admin",
                is_superuser=True,
            )
            db.add(admin)
            await db.flush()
            print("Created admin user.")
        else:
            print("Admin user already exists.")

        # Create template flows if they don't exist
        added_count = 0
        for flow_def in DEMO_FLOWS:
            existing_flow = await db.scalar(select(Flow).where(Flow.name == flow_def["name"]))
            if not existing_flow:
                flow = Flow(
                    user_id=admin.id,
                    is_published=True,
                    **flow_def,
                )
                db.add(flow)
                added_count += 1
            else:
                # Update existing template data
                existing_flow.flow_data = flow_def["flow_data"]
                existing_flow.description = flow_def["description"]
                existing_flow.template_category = flow_def["template_category"]
                existing_flow.thumbnail_color = flow_def["thumbnail_color"]
                added_count += 1

        await db.commit()
        print(f"Seed complete. Added {added_count} new template flows.")


if __name__ == "__main__":
    asyncio.run(seed())
