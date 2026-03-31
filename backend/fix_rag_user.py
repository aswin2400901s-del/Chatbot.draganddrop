import asyncio
from sqlalchemy import select
from app.database import AsyncSessionLocal
from app.models.flow import Flow
from app.models.knowledge_item import KnowledgeItem

async def fix_user_mismatch():
    """
    Fix the RAG issue by reassigning knowledge items to the Untitled Flow's user
    """
    print("=" * 80)
    print("🔧 FIXING RAG USER MISMATCH")
    print("=" * 80)
    
    async with AsyncSessionLocal() as db:
        # Get the Untitled Flow
        flow_result = await db.execute(
            select(Flow).where(Flow.name == "Untitled Flow")
        )
        flow = flow_result.scalars().first()
        
        if not flow:
            print("❌ Untitled Flow not found!")
            return
        
        flow_user_id = flow.user_id
        print(f"\n✅ Untitled Flow found")
        print(f"   User ID: {flow_user_id}")
        
        # Get all knowledge items
        items_result = await db.execute(select(KnowledgeItem))
        items = items_result.scalars().all()
        
        print(f"\n📦 Current Knowledge Items: {len(items)}")
        for item in items:
            is_match = "✓" if item.user_id == flow_user_id else "✗"
            print(f"   {is_match} {item.filename} (User: {item.user_id})")
        
        # Reassign mismatched items
        mismatched = [item for item in items if item.user_id != flow_user_id]
        
        if not mismatched:
            print("\n✅ All knowledge items already belong to the flow user!")
            return
        
        print(f"\n🔄 Reassigning {len(mismatched)} mismatched items...")
        
        for item in mismatched:
            old_user = item.user_id
            item.user_id = flow_user_id
            print(f"   • {item.filename}")
            print(f"     {old_user} → {flow_user_id}")
        
        # Commit changes
        await db.commit()
        
        print("\n" + "=" * 80)
        print("✅ FIX COMPLETE!")
        print("=" * 80)
        print(f"""
Knowledge items have been reassigned.

Next Steps:
1. Refresh your browser (F5)
2. Go to Chat Sandbox
3. Test with: "What is Python?"
4. RAG should now retrieve from knowledge base!

If it still doesn't work:
- Check backend logs for errors
- Try uploading documents again
""")

if __name__ == "__main__":
    asyncio.run(fix_user_mismatch())
