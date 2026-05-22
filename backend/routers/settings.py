from fastapi import APIRouter, Depends, HTTPException, status
from datetime import datetime, timezone
from typing import Optional

from database import db
from utils import get_current_user
from models import Settings, SettingsUpdate

router = APIRouter()

@router.get("/settings", response_model=Settings)
async def get_settings(current_user: dict = Depends(get_current_user)):
    # Only SuperUser can access settings
    if current_user["role"] != "SuperUser":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Only SuperUser can access global settings"
        )
    
    settings = await db.settings.find_one({"id": "site_settings"}, {"_id": 0})
    if not settings:
        # Return default if not exists
        return Settings()
    
    return settings

@router.patch("/settings", response_model=Settings)
async def update_settings(settings_data: SettingsUpdate, current_user: dict = Depends(get_current_user)):
    # Only SuperUser can change settings
    if current_user["role"] != "SuperUser":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Only SuperUser can modify global settings"
        )
    
    update_dict = {k: v for k, v in settings_data.model_dump().items() if v is not None}
    update_dict["updated_at"] = datetime.now(timezone.utc).isoformat()
    
    # Use upsert to create if it doesn't exist
    await db.settings.update_one(
        {"id": "site_settings"},
        {"$set": update_dict},
        upsert=True
    )
    
    updated_settings = await db.settings.find_one({"id": "site_settings"}, {"_id": 0})
    return updated_settings
