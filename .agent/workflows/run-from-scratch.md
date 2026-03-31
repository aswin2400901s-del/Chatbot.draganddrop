---
description: How to run VSNAP.AI (backend and frontend) from scratch
---

Follow these steps to set up and run VSNAP.AI locally.

### 1. Prerequisites
- **Python 3.12**
- **Node.js** (v18+)
- **NPM**

### 2. Backend Setup
// turbo
1. Create and activate a virtual environment in the root directory:
   ```powershell
   python -m venv .venv
   .\.venv\Scripts\Activate.ps1
   ```
// turbo
2. Install Python dependencies:
   ```powershell
   pip install -r backend/requirements.txt
   ```
3. Ensure the `.env` file exists in the root (it already exists in this project with default SQLite settings).
// turbo
4. Start the backend server:
   ```powershell
   cd backend
   python -m uvicorn app.main:app --reload --port 8000
   ```
   *The database tables and seed data will be created automatically on the first run.*

### 3. Frontend Setup
// turbo
1. Navigate to the `frontend` directory:
   ```powershell
   cd frontend
   ```
// turbo
2. Install Node dependencies:
   ```powershell
   npm install
   ```
// turbo
3. Start the Angular development server:
   ```powershell
   npm run start
   ```
   *The frontend will be available at [http://localhost:4200,http://192.168.0.131:4200](http://localhost:4200,http://192.168.0.131:4200).*

### 4. Verification
- Access the API documentation at [http://localhost:8000/docs](http://localhost:8000/docs).
- Log in to the frontend using the seeded user:
  - **Email**: `admin@vsnap.ai`
  - **Password**: `admin123`
