#!/usr/bin/env python3
"""
Script to check the Untitled Flow configuration
"""
import asyncio
import sys
import os
import json

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from backend.app.database import AsyncSessionLocal
from backend.app.models.flow import Flow
from sqlalchemy import select, desc


async def get_untitled_flow():
    async with AsyncSessionLocal() as db:
        # Get the most recent "Untitled Flow"
        result = await db.execute(
            select(Flow)
            .where(Flow.name == "Untitled Flow")
            .order_by(desc(Flow.updated_at))
        )
        flow = result.scalars().first()
        
        if not flow:
            print("❌ No 'Untitled Flow' found!")
            return
        
        print("=" * 80)
        print(f"✅ FLOW FOUND: {flow.name}")
        print("=" * 80)
        print(f"\nFlow ID: {flow.id}")
        print(f"User ID: {flow.user_id}")
        print(f"Created: {flow.created_at}")
        print(f"Updated: {flow.updated_at}")
        print(f"Published: {flow.is_published}")
        print(f"\n--- FLOW DATA ---\n")
        
        # Pretty print the flow data
        print(json.dumps(flow.flow_data, indent=2))
        
        print("\n" + "=" * 80)
        print("ANALYSIS:")
        print("=" * 80)
        
        nodes = flow.flow_data.get("nodes", [])
        edges = flow.flow_data.get("edges", [])
        
        print(f"\n📊 Nodes: {len(nodes)}")
        for node in nodes:
            node_type = node.get("type", "unknown")
            node_id = node.get("id", "?")
            print(f"  • {node_id}: {node_type}")
            if node_type == "aiAgentNode":
                use_rag = node.get("data", {}).get("useRag", False)
                print(f"    └─ RAG: {use_rag}")
        
        print(f"\n🔗 Connections: {len(edges)}")
        for edge in edges:
            source = edge.get("source", "?")
            target = edge.get("target", "?")
            print(f"  • {source} ➜ {target}")
        
        print("\n" + "=" * 80)


if __name__ == "__main__":
    asyncio.run(get_untitled_flow())
