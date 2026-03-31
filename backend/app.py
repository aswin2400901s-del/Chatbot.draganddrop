import uvicorn
from app.main import app

# VSNAP.AI Backend Entry Point
# To run from the root directory: python backend/app.py
# This script starts the FastAPI server on port 8000 and enables auto-reload for development.
if __name__ == "__main__":
    uvicorn.run("app.main:app", host="0.0.0.0", port=8000, reload=True)
