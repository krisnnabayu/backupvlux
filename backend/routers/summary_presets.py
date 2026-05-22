from fastapi import APIRouter, Depends, HTTPException
from datetime import datetime, timezone

from database import db
from utils import get_current_user, get_current_admin
from models import SummaryPreset, SummaryPresetCreate

router = APIRouter()

# Default summary presets to seed
DEFAULT_SUMMARY_PRESETS = [
    "Survey",
    "Vendor",
    "Request Barang",
    "Pengadaan Barang",
    "Setup & Konfigurasi AP/Switch",
    "Setup & Konfigurasi Vlepo STB/TAAS",
    "Pengiriman Barang",
    "Installasi FO Lastmile/Link",
    "Installasi Wireless",
    "Installasi Kabel Distribusi (panel)",
    "Installasi Kabel Backbone",
    "Installasi Kabel Endpoint (AP)",
    "Installasi Switch",
    "Installasi AP",
    "Installasi Vlepo",
    "Comissioning Test",
    "BAST",
]


@router.get("/summary-presets")
async def list_summary_presets(current_user: dict = Depends(get_current_user)):
    """List all summary presets. Any authenticated user can read. Auto-seeds defaults if empty."""
    count = await db.summary_presets.count_documents({})
    if count == 0:
        # Auto-seed defaults on first access
        for i, name in enumerate(DEFAULT_SUMMARY_PRESETS):
            preset = SummaryPreset(name=name, order=i)
            doc = preset.model_dump()
            doc["created_at"] = doc["created_at"].isoformat()
            await db.summary_presets.insert_one(doc)

    presets = await db.summary_presets.find(
        {}, {"_id": 0}
    ).sort("order", 1).to_list(500)
    return presets


@router.post("/summary-presets")
async def create_summary_preset(
    data: SummaryPresetCreate,
    current_user: dict = Depends(get_current_admin),
):
    """Create a new summary preset. SuperUser only."""
    # Check for duplicate name
    existing = await db.summary_presets.find_one({"name": data.name})
    if existing:
        raise HTTPException(status_code=400, detail=f"Preset '{data.name}' already exists")

    preset = SummaryPreset(name=data.name, order=data.order)
    doc = preset.model_dump()
    doc["created_at"] = doc["created_at"].isoformat()
    await db.summary_presets.insert_one(doc)
    return {"message": "Summary preset created", "id": preset.id}


@router.put("/summary-presets/{preset_id}")
async def update_summary_preset(
    preset_id: str,
    data: SummaryPresetCreate,
    current_user: dict = Depends(get_current_admin),
):
    """Update a summary preset. SuperUser only."""
    existing = await db.summary_presets.find_one({"id": preset_id})
    if not existing:
        raise HTTPException(status_code=404, detail="Preset not found")

    # Check duplicate name (excluding self)
    dup = await db.summary_presets.find_one({"name": data.name, "id": {"$ne": preset_id}})
    if dup:
        raise HTTPException(status_code=400, detail=f"Preset '{data.name}' already exists")

    await db.summary_presets.update_one(
        {"id": preset_id},
        {"$set": {"name": data.name, "order": data.order}},
    )
    return {"message": "Summary preset updated"}


@router.delete("/summary-presets/{preset_id}")
async def delete_summary_preset(
    preset_id: str,
    current_user: dict = Depends(get_current_admin),
):
    """Delete a summary preset. SuperUser only."""
    result = await db.summary_presets.delete_one({"id": preset_id})
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Preset not found")
    return {"message": "Summary preset deleted"}


@router.post("/summary-presets/seed")
async def seed_summary_presets(current_user: dict = Depends(get_current_admin)):
    """Seed default summary presets if the collection is empty. SuperUser only."""
    count = await db.summary_presets.count_documents({})
    if count > 0:
        return {"message": "Presets already exist", "count": count}

    for i, name in enumerate(DEFAULT_SUMMARY_PRESETS):
        preset = SummaryPreset(name=name, order=i)
        doc = preset.model_dump()
        doc["created_at"] = doc["created_at"].isoformat()
        await db.summary_presets.insert_one(doc)

    return {"message": f"Seeded {len(DEFAULT_SUMMARY_PRESETS)} default presets"}
