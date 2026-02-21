from fastapi import APIRouter, Depends, Request, HTTPException
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from authlib.integrations.starlette_client import OAuth
from starlette.responses import RedirectResponse
import uuid

from app.database import get_db
from app.models.user import User
from app.auth import create_access_token
from app.config import settings

router = APIRouter(prefix="/api/oauth", tags=["oauth"])

oauth = OAuth()
oauth.register(
    name="google",
    client_id=settings.GOOGLE_CLIENT_ID or "placeholder",
    client_secret=settings.GOOGLE_CLIENT_SECRET or "placeholder",
    server_metadata_url="https://accounts.google.com/.well-known/openid-configuration",
    client_kwargs={"scope": "openid email profile"},
)

@router.get("/login")
async def login(request: Request):
    if not settings.GOOGLE_CLIENT_ID or not settings.GOOGLE_CLIENT_SECRET:
        raise HTTPException(status_code=400, detail="Google OAuth not configured")
    redirect_uri = request.url_for("auth_callback")
    return await oauth.google.authorize_redirect(request, str(redirect_uri))

@router.get("/callback", name="auth_callback")
async def auth_callback(request: Request, db: AsyncSession = Depends(get_db)):
    try:
        token = await oauth.google.authorize_access_token(request)
    except Exception as e:
        raise HTTPException(status_code=401, detail=f"OAuth failed: {str(e)}")
    
    user_info = token.get("userinfo")
    if not user_info:
        raise HTTPException(status_code=401, detail="Failed to fetch user info")

    email = user_info.get("email")
    google_id = user_info.get("sub")
    full_name = user_info.get("name")

    # Check if user exists
    user = await db.scalar(select(User).where(User.google_id == google_id))
    if not user:
        # Check if email exists to link account
        user = await db.scalar(select(User).where(User.email == email))
        if user:
            user.google_id = google_id
        else:
            # Create new user
            user = User(
                email=email,
                google_id=google_id,
                full_name=full_name,
                hashed_password=None, # Social users might not have a password
            )
            db.add(user)
        
        await db.commit()
        await db.refresh(user)

    access_token = create_access_token(str(user.id))
    
    # Redirect back to frontend with token
    frontend_url = settings.CORS_ORIGINS.split(",")[0]
    return RedirectResponse(url=f"{frontend_url}/oauth-callback?token={access_token}")
