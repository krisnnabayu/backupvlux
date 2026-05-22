"""
Organization Configuration Router
Manages global organization settings, division mappings, and feature flags
that replace hardcoded rules throughout the application.

SuperUsers can:
1. Define division mappings (which division ID is for Fiberzone, TS, etc.)
2. Configure division hierarchies (TS manages Apps)
3. Set up concatenation filters (Infra & Fiberzone)
4. Configure role restrictions (Staff-only divisions)
5. Enable/disable features (Fiberzone dashboard, special schedules)
"""

from fastapi import APIRouter, Depends, HTTPException, status
from datetime import datetime, timezone

from database import db
from utils import get_current_user
from models import OrganizationConfig, OrganizationConfigUpdate, DivisionMapping

router = APIRouter()


# ============ GET ORGANIZATION CONFIG ============

@router.get("/org-config")
async def get_org_config(current_user: dict = Depends(get_current_user)):
    """Get current organization configuration (viewable by all authenticated users)"""
    org_config = await db.org_config.find_one({"id": "org_config"}, {"_id": 0})
    
    if not org_config:
        # Return default if not exists
        return OrganizationConfig()
    
    return org_config


# ============ UPDATE ORGANIZATION CONFIG ============

@router.put("/org-config")
async def update_org_config(
    config_data: OrganizationConfigUpdate,
    current_user: dict = Depends(get_current_user),
):
    """Update organization configuration (SuperUser only)"""
    if current_user["role"] != "SuperUser":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Only SuperUser can modify organization config",
        )
    
    update_dict = {k: v for k, v in config_data.model_dump().items() if v is not None}
    update_dict["updated_at"] = datetime.now(timezone.utc).isoformat()
    
    # Use upsert to create if it doesn't exist
    result = await db.org_config.update_one(
        {"id": "org_config"},
        {"$set": update_dict},
        upsert=True,
    )
    
    updated_config = await db.org_config.find_one({"id": "org_config"}, {"_id": 0})
    return updated_config


# ============ SET DIVISION MAPPING ============

@router.post("/org-config/mappings")
async def set_division_mapping(
    mapping: DivisionMapping,
    current_user: dict = Depends(get_current_user),
):
    """
    Set or update division ID mappings for features that reference specific divisions
    
    Example: Map which division ID is "Fiberzone" for use throughout the app
    """
    if current_user["role"] != "SuperUser":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Only SuperUser can set division mappings",
        )
    
    # Validate all mapped single divisions exist
    all_single_div_ids = [
        mapping.manager_division_id,
        mapping.admin_division_id,
        mapping.apps_division_id,
        mapping.infra_division_id,
        mapping.ts_division_id,
    ]
    
    for div_id in all_single_div_ids:
        if div_id:
            div = await db.divisions.find_one({"id": div_id}, {"_id": 0})
            if not div:
                raise HTTPException(
                    status_code=400,
                    detail=f"Division ID '{div_id}' not found",
                )
    
    # Validate multi-select fiberzone_division_ids
    for div_id in (mapping.fiberzone_division_ids or []):
        div = await db.divisions.find_one({"id": div_id}, {"_id": 0})
        if not div:
            raise HTTPException(
                status_code=400,
                detail=f"Fiberzone Division ID '{div_id}' not found",
            )

    # Validate multi-select sales_department_ids
    for dept_id in (mapping.sales_department_ids or []):
        dept = await db.departments.find_one({"id": dept_id}, {"_id": 0})
        if not dept:
            raise HTTPException(
                status_code=400,
                detail=f"Sales Department ID '{dept_id}' not found",
            )
    
    if mapping.tech_ops_department_id:
        dept = await db.departments.find_one({"id": mapping.tech_ops_department_id}, {"_id": 0})
        if not dept:
            raise HTTPException(
                status_code=400,
                detail=f"Department ID '{mapping.tech_ops_department_id}' not found",
            )
            
    if mapping.sales_department_id:
        dept = await db.departments.find_one({"id": mapping.sales_department_id}, {"_id": 0})
        if not dept:
            raise HTTPException(
                status_code=400,
                detail=f"Sales Department ID '{mapping.sales_department_id}' not found",
            )
    
    # Update in org config
    update_dict = {
        "division_mappings": mapping.model_dump(),
        "updated_at": datetime.now(timezone.utc).isoformat(),
    }
    
    await db.org_config.update_one(
        {"id": "org_config"},
        {"$set": update_dict},
        upsert=True,
    )
    
    updated_config = await db.org_config.find_one({"id": "org_config"}, {"_id": 0})
    return updated_config


# ============ SET DIVISION HIERARCHY ============

@router.post("/org-config/hierarchy")
async def set_division_hierarchy(
    hierarchy_data: dict,  # {parent_id: [child_ids]}
    current_user: dict = Depends(get_current_user),
):
    """
    Configure division hierarchy (which divisions manage which)
    
    Example:
    {
        "ts_id": ["apps_id"],
        "infra_id": ["fiberzone_id"]
    }
    """
    if current_user["role"] != "SuperUser":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Only SuperUser can set division hierarchy",
        )
    
    division_hierarchy = hierarchy_data.get("hierarchy", {})
    
    # Validate all IDs in hierarchy exist
    all_ids = set()
    for parent_id, child_ids in division_hierarchy.items():
        all_ids.add(parent_id)
        all_ids.update(child_ids)
    
    for div_id in all_ids:
        div = await db.divisions.find_one({"id": div_id}, {"_id": 0})
        if not div:
            raise HTTPException(
                status_code=400,
                detail=f"Division ID '{div_id}' not found in hierarchy",
            )
    
    # Update organization config
    update_dict = {
        "division_hierarchy": division_hierarchy,
        "updated_at": datetime.now(timezone.utc).isoformat(),
    }
    
    await db.org_config.update_one(
        {"id": "org_config"},
        {"$set": update_dict},
        upsert=True,
    )
    
    updated_config = await db.org_config.find_one({"id": "org_config"}, {"_id": 0})
    return updated_config


# ============ SET DIVISION CONCATENATIONS ============

@router.post("/org-config/concatenations")
async def set_division_concatenations(
    concat_data: dict,  # {label: [division_ids]}
    current_user: dict = Depends(get_current_user),
):
    """
    Configure division concatenations for multi-division filters
    
    Example:
    {
        "concatenations": {
            "Infra & Fiberzone": ["infra_id", "fiberzone_id"],
            "TS & Apps": ["ts_id", "apps_id"]
        }
    }
    """
    if current_user["role"] != "SuperUser":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Only SuperUser can set division concatenations",
        )
    
    division_concatenations = concat_data.get("concatenations", {})
    
    # Validate all IDs exist
    all_ids = set()
    for label, div_ids in division_concatenations.items():
        all_ids.update(div_ids)
    
    for div_id in all_ids:
        div = await db.divisions.find_one({"id": div_id}, {"_id": 0})
        if not div:
            raise HTTPException(
                status_code=400,
                detail=f"Division ID '{div_id}' not found in concatenations",
            )
    
    # Update organization config
    update_dict = {
        "division_concatenations": division_concatenations,
        "updated_at": datetime.now(timezone.utc).isoformat(),
    }
    
    await db.org_config.update_one(
        {"id": "org_config"},
        {"$set": update_dict},
        upsert=True,
    )
    
    updated_config = await db.org_config.find_one({"id": "org_config"}, {"_id": 0})
    return updated_config


# ============ SET STAFF-ONLY DIVISIONS ============

@router.post("/org-config/staff-only-divisions")
async def set_staff_only_divisions(
    data: dict,  # {division_ids: [...]}
    current_user: dict = Depends(get_current_user),
):
    """
    Configure which divisions are restricted to Staff role only
    
    Example:
    {
        "division_ids": ["apps_id", "fiberzone_id"]
    }
    """
    if current_user["role"] != "SuperUser":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Only SuperUser can set staff-only divisions",
        )
    
    staff_only_ids = data.get("division_ids", [])
    
    # Validate all IDs exist
    for div_id in staff_only_ids:
        div = await db.divisions.find_one({"id": div_id}, {"_id": 0})
        if not div:
            raise HTTPException(
                status_code=400,
                detail=f"Division ID '{div_id}' not found",
            )
    
    # Update organization config
    update_dict = {
        "staff_only_division_ids": staff_only_ids,
        "updated_at": datetime.now(timezone.utc).isoformat(),
    }
    
    await db.org_config.update_one(
        {"id": "org_config"},
        {"$set": update_dict},
        upsert=True,
    )
    
    updated_config = await db.org_config.find_one({"id": "org_config"}, {"_id": 0})
    return updated_config


# ============ ENABLE/DISABLE FEATURES ============

@router.post("/org-config/features")
async def configure_features(
    features: dict,  # {enable_fiberzone_dashboard: bool, enable_fiberzone_special_schedule: bool}
    current_user: dict = Depends(get_current_user),
):
    """Configure feature flags globally"""
    if current_user["role"] != "SuperUser":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Only SuperUser can configure features",
        )
    
    update_dict = {}
    if "enable_fiberzone_dashboard" in features:
        update_dict["enable_fiberzone_dashboard"] = features["enable_fiberzone_dashboard"]
    if "enable_fiberzone_special_schedule" in features:
        update_dict["enable_fiberzone_special_schedule"] = features["enable_fiberzone_special_schedule"]
    
    if not update_dict:
        return await db.org_config.find_one({"id": "org_config"}, {"_id": 0})
    
    update_dict["updated_at"] = datetime.now(timezone.utc).isoformat()
    
    await db.org_config.update_one(
        {"id": "org_config"},
        {"$set": update_dict},
        upsert=True,
    )
    
    updated_config = await db.org_config.find_one({"id": "org_config"}, {"_id": 0})
    return updated_config


# ============ HELPER: GET FIBERZONE DIVISION ID ============

@router.get("/org-config/fiberzone-ids")
async def get_fiberzone_division_ids():
    """
    Get the Fiberzone division IDs for feature-specific logic.
    Returns the multi-select array, auto-migrating legacy single ID.
    """
    org_config = await db.org_config.find_one({"id": "org_config"}, {"_id": 0})
    
    if not org_config:
        return {"fiberzone_division_ids": [], "message": "No org config found"}
    
    mappings = org_config.get("division_mappings", {})
    ids = list(mappings.get("fiberzone_division_ids", []))
    # Auto-migrate legacy single field
    legacy_id = mappings.get("fiberzone_division_id")
    if legacy_id and legacy_id not in ids:
        ids.append(legacy_id)
    
    if not ids:
        return {"fiberzone_division_ids": [], "message": "Fiberzone divisions not configured"}
    
    # Fetch division details
    divisions = await db.divisions.find({"id": {"$in": ids}}, {"_id": 0}).to_list(None)
    
    return {
        "fiberzone_division_ids": ids,
        "divisions": divisions,
    }


# ============ INITIALIZATION HELPER ============

@router.post("/org-config/initialize")
async def initialize_org_config(current_user: dict = Depends(get_current_user)):
    """
    Initialize organization config with default values based on existing divisions
    Useful for migration from hardcoded strings
    """
    if current_user["role"] != "SuperUser":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Only SuperUser can initialize org config",
        )
    
    # Get all divisions grouped by name for easy mapping
    all_divisions = await db.divisions.find({}, {"_id": 0}).to_list(None)
    
    div_by_name = {d.get("name"): d.get("id") for d in all_divisions}
    
    # Try to find mappings based on common names
    # Collect all divisions flagged as fiberzone
    fiberzone_ids = [d.get("id") for d in all_divisions if d.get("is_fiberzone")]
    # Also include division named "Fiberzone" even if flag not set
    if div_by_name.get("Fiberzone") and div_by_name["Fiberzone"] not in fiberzone_ids:
        fiberzone_ids.append(div_by_name["Fiberzone"])
    # Include "Enterprise Solution" if it exists
    if div_by_name.get("Enterprise Solution") and div_by_name["Enterprise Solution"] not in fiberzone_ids:
        fiberzone_ids.append(div_by_name["Enterprise Solution"])
    
    # Collect all departments flagged as sales
    sales_dept_ids = []
    if dept_by_name.get("Sales"):
        sales_dept_ids.append(dept_by_name["Sales"])
    
    mappings = {
        "fiberzone_division_ids": fiberzone_ids,
        "fiberzone_division_id": div_by_name.get("Fiberzone"),  # Keep legacy for compat
        "sales_department_ids": sales_dept_ids,
        "sales_department_id": dept_by_name.get("Sales"),  # Keep legacy for compat
        "apps_division_id": div_by_name.get("Apps"),
        "infra_division_id": div_by_name.get("Infra"),
        "ts_division_id": div_by_name.get("TS"),
        "admin_division_id": div_by_name.get("Admin"),
    }
    
    all_departments = await db.departments.find({}, {"_id": 0}).to_list(None)
    dept_by_name = {d.get("name"): d.get("id") for d in all_departments}
    mappings["tech_ops_department_id"] = dept_by_name.get("Technical Operation")
    
    # Filter out None values
    mappings = {k: v for k, v in mappings.items() if v}
    
    # Build hierarchy from division relationships in DB
    hierarchy = {}
    concatenations = {
        "Infra & Fiberzone": [div_by_name.get("Infra"), div_by_name.get("Fiberzone")],
        "TS & Apps": [div_by_name.get("TS"), div_by_name.get("Apps")],
    }
    # Filter out None values
    concatenations = {k: v for k, v in concatenations.items() if all(v)}
    
    # Store in org config
    org_config = OrganizationConfig(
        division_mappings=DivisionMapping(**mappings) if mappings else DivisionMapping(),
        division_hierarchy=hierarchy,
        division_concatenations=concatenations,
    )
    
    doc = org_config.model_dump()
    doc["created_at"] = doc["created_at"].isoformat()
    doc["updated_at"] = doc["updated_at"].isoformat()
    
    await db.org_config.update_one(
        {"id": "org_config"},
        {"$set": doc},
        upsert=True,
    )
    
    return org_config
