"""Phase 3 Ecosystem: Nearby Doctors/Hospitals/Pharmacies & Pakistani Emergency Hub."""

from __future__ import annotations

import math
from typing import List, Optional

import httpx
from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.db.models import EmergencyContact, User
from app.db.session import get_db
from app.deps import get_current_user, get_current_user_optional
from app.schemas.schemas import EmergencyContactCreate, EmergencyContactResponse

router = APIRouter(prefix="/ecosystem", tags=["Ecosystem & Emergency Hub"])

_PAKISTAN_EMERGENCY_HOTLINES = [
    {
        "id": "rescue_1122",
        "phone": "1122",
        "name_en": "Rescue 1122 Emergency",
        "name_ur": "ریسکیو 1122 ایمرجنسی",
        "name_sd": "ريسڪيو 1122 ايمرجنسي",
        "category": "Ambulance & Fire",
    },
    {
        "id": "edhi_115",
        "phone": "115",
        "name_en": "Edhi Ambulance Service",
        "name_ur": "ایدھی ایمبولینس سروس",
        "name_sd": "ايڌي ايمبولينس سروس",
        "category": "Ambulance",
    },
    {
        "id": "chhipa_1020",
        "phone": "1020",
        "name_en": "Chhipa Ambulance",
        "name_ur": "چھیپا ایمبولینس",
        "name_sd": "ڇيپا ايمبولينس",
        "category": "Ambulance",
    },
    {
        "id": "health_helpline_1166",
        "phone": "1166",
        "name_en": "Sehat Tahaffuz Health Helpline",
        "name_ur": "صحت تحفظ ہیلپ لائن",
        "name_sd": "صحت تحفظ هيلپ لائين",
        "category": "National Health Helpline",
    },
]

_FALLBACK_PROVIDERS = [
    {
        "name": "Aga Khan University Hospital",
        "type": "hospital",
        "address": "Stadium Road, Karachi",
        "lat": 24.8920,
        "lng": 67.0747,
        "phone": "+92-21-111-911-911",
    },
    {
        "name": "Jinnah Postgraduate Medical Centre (JPMC)",
        "type": "hospital",
        "address": "Rafiqui H.J. Shaheed Road, Karachi",
        "lat": 24.8523,
        "lng": 67.0439,
        "phone": "+92-21-99201300",
    },
    {
        "name": "Dvago Pharmacy — Clifton",
        "type": "pharmacy",
        "address": "Block 4 Clifton, Karachi",
        "lat": 24.8138,
        "lng": 67.0300,
        "phone": "+92-21-111-138-246",
    },
    {
        "name": "Shaukat Khanum Memorial Hospital",
        "type": "hospital",
        "address": "Johar Town, Lahore",
        "lat": 31.4622,
        "lng": 74.2676,
        "phone": "+92-42-35905000",
    },
    {
        "name": "Clinix Pharmacy — Gulberg",
        "type": "pharmacy",
        "address": "Main Boulevard Gulberg, Lahore",
        "lat": 31.5105,
        "lng": 74.3441,
        "phone": "+92-42-111-254-649",
    },
    {
        "name": "PIMS Hospital Islamabad",
        "type": "hospital",
        "address": "Sector G-8/3, Islamabad",
        "lat": 33.7002,
        "lng": 73.0528,
        "phone": "+92-51-9261170",
    },
    {
        "name": "Dr. Sara Ahmed — Family Medicine Clinic",
        "type": "doctor",
        "address": "Saddar Medical Centre, Hyderabad",
        "lat": 25.3960,
        "lng": 68.3578,
        "phone": "+92-22-2781234",
    },
    {
        "name": "Liaquat University Hospital",
        "type": "hospital",
        "address": "Civil Hospital Road, Hyderabad",
        "lat": 25.3914,
        "lng": 68.3663,
        "phone": "+92-22-9210205",
    },
]


def _haversine_km(lat1: float, lon1: float, lat2: float, lon2: float) -> float:
    r = 6371.0
    dlat = math.radians(lat2 - lat1)
    dlon = math.radians(lon2 - lon1)
    a = (
        math.sin(dlat / 2) ** 2
        + math.cos(math.radians(lat1)) * math.cos(math.radians(lat2)) * math.sin(dlon / 2) ** 2
    )
    return round(2 * r * math.asin(math.sqrt(a)), 2)


async def _query_overpass(lat: float, lng: float, facility_type: str, radius_m: int) -> List[dict]:
    amenity_map = {
        "hospital": "hospital",
        "pharmacy": "pharmacy",
        "doctor": "doctors|clinic",
    }
    amenity = amenity_map.get(facility_type, "hospital|pharmacy|doctors|clinic")
    ql = f"""
    [out:json][timeout:6];
    (
      node["amenity"~"{amenity}"](around:{radius_m},{lat},{lng});
      way["amenity"~"{amenity}"](around:{radius_m},{lat},{lng});
    );
    out center 15;
    """
    try:
        async with httpx.AsyncClient(timeout=6.0) as client:
            resp = await client.post(
                get_settings().overpass_api_url,
                data={"data": ql},
                headers={"User-Agent": "MediBridge-AI/1.0"},
            )
            if resp.status_code != 200:
                return []
            elements = resp.json().get("elements", [])
            results = []
            for el in elements:
                tags = el.get("tags", {})
                name = tags.get("name")
                if not name:
                    continue
                elat = el.get("lat") or el.get("center", {}).get("lat")
                elng = el.get("lon") or el.get("center", {}).get("lon")
                if elat is None or elng is None:
                    continue
                results.append(
                    {
                        "name": name,
                        "type": tags.get("amenity", facility_type),
                        "address": tags.get("addr:full") or tags.get("addr:street") or "Nearby (OpenStreetMap)",
                        "lat": float(elat),
                        "lng": float(elng),
                        "phone": tags.get("phone") or tags.get("contact:phone") or "",
                        "distance_km": _haversine_km(lat, lng, float(elat), float(elng)),
                    }
                )
            results.sort(key=lambda item: item["distance_km"])
            return results[:15]
    except Exception:
        return []


@router.get("/nearby")
async def find_nearby_care(
    lat: float = Query(default=24.8607, ge=-90, le=90),
    lng: float = Query(default=67.0011, ge=-180, le=180),
    type: str = Query(default="all", pattern="^(all|hospital|pharmacy|doctor)$"),
    radius_m: int = Query(default=5000, ge=500, le=25000),
    live_osm: bool = Query(default=False, description="Query live OpenStreetMap Overpass API"),
):
    providers: List[dict] = []
    source = "pakistan_curated_directory"
    live_ok = False

    if live_osm:
        providers = await _query_overpass(lat, lng, type, radius_m)
        if providers:
            source = "openstreetmap_overpass"
            live_ok = True

    if not providers:
        for p in _FALLBACK_PROVIDERS:
            if type != "all" and p["type"] != type:
                continue
            providers.append(
                {
                    **p,
                    "distance_km": _haversine_km(lat, lng, p["lat"], p["lng"]),
                }
            )
        providers.sort(key=lambda item: item["distance_km"])

    return {
        "center": {"lat": lat, "lng": lng},
        "filter_type": type,
        "source": source,
        # Lets the app say honestly whether results are live map data or the built-in directory.
        "live_requested": live_osm,
        "live_succeeded": live_ok,
        "results": providers,
    }


@router.get("/emergency")
def get_emergency_hub(
    lang: str = Query(default="en", pattern="^(en|ur|sd)$"),
    current_user: Optional[User] = Depends(get_current_user_optional),
    db: Session = Depends(get_db),
):
    name_key = {"ur": "name_ur", "sd": "name_sd"}.get(lang, "name_en")
    hotlines = [
        {
            "id": h["id"],
            "name": h[name_key],
            "phone": h["phone"],
            "category": h["category"],
        }
        for h in _PAKISTAN_EMERGENCY_HOTLINES
    ]

    personal_contacts = []
    if current_user:
        rows = (
            db.query(EmergencyContact)
            .filter(EmergencyContact.user_id == current_user.id)
            .order_by(EmergencyContact.created_at.desc())
            .all()
        )
        personal_contacts = [
            {
                "id": c.id,
                "name": c.name,
                "relation": c.relation,
                "phone_number": c.phone_number,
                "created_at": c.created_at,
            }
            for c in rows
        ]

    return {
        "hotlines": hotlines,
        "personal_contacts": personal_contacts,
    }


@router.post("/emergency/contacts", response_model=EmergencyContactResponse, status_code=status.HTTP_201_CREATED)
def add_emergency_contact(
    payload: EmergencyContactCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    contact = EmergencyContact(
        user_id=current_user.id,
        name=payload.name,
        relation=payload.relation,
        phone_number=payload.phone_number,
    )
    db.add(contact)
    db.commit()
    db.refresh(contact)
    return contact


@router.delete("/emergency/contacts/{contact_id}")
def delete_emergency_contact(
    contact_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    contact = (
        db.query(EmergencyContact)
        .filter(EmergencyContact.id == contact_id, EmergencyContact.user_id == current_user.id)
        .first()
    )
    if not contact:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Contact not found.")
    db.delete(contact)
    db.commit()
    return {"status": "deleted", "contact_id": contact_id}
