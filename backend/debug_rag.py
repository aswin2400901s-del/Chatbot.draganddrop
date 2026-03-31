import asyncio
import sys
import os
from sqlalchemy import select
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from app.database import AsyncSessionLocal
from app.models.knowledge_item import KnowledgeItem
from app.services.chroma_service import get_user_collection, query_chunks
import uuid

async def debug_rag():
    print("=" * 80)
    print("🔍 RAG DEBUGGING SCRIPT")
    print("=" * 80)
    
    # First, get a user from the database
    async with AsyncSessionLocal() as db:
        result = await db.execute(select(KnowledgeItem))
        items = result.scalars().all()
        
        if not items:
            print("\n❌ NO KNOWLEDGE ITEMS FOUND")
            print("   → No documents uploaded yet")
            return
        
        print(f"\n✅ Found {len(items)} Knowledge Items:")
        for item in items:
            print(f"   • {item.filename} (ID: {item.id})")
        
        # Use first item's user_id
        user_id = items[0].user_id
        print(f"\n👤 Using User ID: {user_id}")
    
    # Check Chroma DB
    print("\n" + "-" * 80)
    print("📊 Checking Chroma DB...")
    print("-" * 80)
    
    try:
        collection = get_user_collection(str(user_id))
        count = collection.count()
        print(f"✅ Collection found: '{collection.name}'")
        print(f"📈 Total chunks in database: {count}")
        
        if count == 0:
            print("   ⚠️  WARNING: Collection is empty!")
            print("   → Documents might not have been chunked properly")
            return
        
    except Exception as e:
        print(f"❌ Error accessing Chroma DB: {e}")
        return
    
    # Test RAG queries
    print("\n" + "-" * 80)
    print("🔎 Testing RAG Queries...")
    print("-" * 80)
    
    test_queries = [
        "What is Python?",
        "Python programming",
        "data types",
        "function definition",
        "list dictionary tuple",
    ]
    
    for query in test_queries:
        print(f"\n📝 Query: '{query}'")
        try:
            results = query_chunks(
                user_id=str(user_id),
                query_text=query,
                n_results=3
            )
            
            if not results:
                print(f"   ❌ No results found")
            else:
                print(f"   ✅ Found {len(results)} chunks:")
                for i, chunk in enumerate(results, 1):
                    score = chunk['score']
                    filename = chunk['filename']
                    content = chunk['content'][:100] + "..."
                    print(f"\n   [{i}] {filename} (relevance: {score*100:.1f}%)")
                    print(f"       {content}")
        except Exception as e:
            print(f"   ❌ Error: {e}")
    
    # Summary
    print("\n" + "=" * 80)
    print("📋 SUMMARY")
    print("=" * 80)
    
    if count > 0:
        print("""
✅ RAG Components Status:
   • Knowledge Base: ✓ Documents indexed
   • Chroma DB: ✓ Chunks stored
   • Query Function: Test results above

🔧 If queries return no results:
   1. Embedding function might be different
   2. Documents might be poorly chunked
   3. Semantic similarity might be low
   
🛠️ Next Steps:
   1. Test flow again with specific Python queries
   2. Check backend logs for RAG errors
   3. Verify system prompt is being used
   4. Check if RAG context is being appended
        """)
    else:
        print("""
❌ RAG Not Working: No chunks found in Chroma DB

Possible reasons:
   1. PDFs uploaded but not chunked
   2. Chunking service failed silently
   3. Database not persisting chunks
   
🛠️ Solution:
   1. Delete existing knowledge items
   2. Re-upload the Python PDFs
   3. Check backend logs during upload
        """)

asyncio.run(debug_rag())
