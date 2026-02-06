from fastapi import FastAPI, APIRouter, HTTPException, Depends, status
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
import os
import logging
from pathlib import Path
from pydantic import BaseModel, Field, ConfigDict
from typing import List, Optional, Dict, Any
import uuid
from datetime import datetime, timezone, timedelta, date
from passlib.context import CryptContext
from jose import JWTError, jwt

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

# MongoDB connection
mongo_url = os.environ['MONGO_URL']
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ['DB_NAME']]

# Password hashing
pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")

# JWT settings
SECRET_KEY = os.environ.get('SECRET_KEY', 'tempo-ambassadors-secret-key-change-in-production')
ALGORITHM = "HS256"
ACCESS_TOKEN_EXPIRE_MINUTES = 60 * 24 * 7  # 7 days

security = HTTPBearer()

# Create the main app
app = FastAPI()
api_router = APIRouter(prefix="/api")

# ============ Auth Models ============
class UserLogin(BaseModel):
    username: str
    password: str

class Token(BaseModel):
    access_token: str
    token_type: str

class User(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    username: str
    full_name: str
    hashed_password: str

# ============ Ambassador Models ============
class Ambassador(BaseModel):
    model_config = ConfigDict(extra="ignore")
    ambassador_id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    name: str
    role: str  # Promoter/Host/Influencer
    active: bool = True
    target_bottles_weekly: int
    target_value_weekly: float

class AmbassadorCreate(BaseModel):
    name: str
    role: str
    target_bottles_weekly: int
    target_value_weekly: float

class AmbassadorUpdate(BaseModel):
    name: Optional[str] = None
    role: Optional[str] = None
    active: Optional[bool] = None
    target_bottles_weekly: Optional[int] = None
    target_value_weekly: Optional[float] = None

# ============ Bottle Models ============
class Bottle(BaseModel):
    model_config = ConfigDict(extra="ignore")
    bottle_id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    bottle_name: str
    category: str  # Champagne/Tequila/Whiskey/Vodka/Other
    default_price_zar: float

class BottleCreate(BaseModel):
    bottle_name: str
    category: str
    default_price_zar: float

class BottleUpdate(BaseModel):
    bottle_name: Optional[str] = None
    category: Optional[str] = None
    default_price_zar: Optional[float] = None

# ============ Weekly Sales Entry Models ============
class WeeklySalesEntry(BaseModel):
    model_config = ConfigDict(extra="ignore")
    entry_id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    week_start_date: str  # ISO date string (Monday)
    ambassador_id: str
    bottle_id: Optional[str] = None
    bottle_name: str
    quantity: int
    unit_price_zar: float
    total_value_zar: float
    notes: Optional[str] = None
    created_at: str = Field(default_factory=lambda: datetime.now(timezone.utc).isoformat())

class WeeklySalesEntryCreate(BaseModel):
    week_start_date: str
    ambassador_id: str
    bottle_id: Optional[str] = None
    bottle_name: str
    quantity: int
    unit_price_zar: float
    notes: Optional[str] = None

class BulkSalesEntry(BaseModel):
    entries: List[WeeklySalesEntryCreate]

# ============ Shift Schedule Models ============
class ShiftSchedule(BaseModel):
    model_config = ConfigDict(extra="ignore")
    schedule_id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    week_start_date: str  # ISO date string (Monday)
    ambassador_id: str
    shifts_scheduled: int  # Number of shifts scheduled for the week

class ShiftScheduleCreate(BaseModel):
    week_start_date: str
    ambassador_id: str
    shifts_scheduled: int

class ShiftScheduleUpdate(BaseModel):
    shifts_scheduled: Optional[int] = None

# ============ Auth Helpers ============
def verify_password(plain_password, hashed_password):
    return pwd_context.verify(plain_password, hashed_password)

def get_password_hash(password):
    return pwd_context.hash(password)

def create_access_token(data: dict):
    to_encode = data.copy()
    expire = datetime.now(timezone.utc) + timedelta(minutes=ACCESS_TOKEN_EXPIRE_MINUTES)
    to_encode.update({"exp": expire})
    encoded_jwt = jwt.encode(to_encode, SECRET_KEY, algorithm=ALGORITHM)
    return encoded_jwt

async def get_current_user(credentials: HTTPAuthorizationCredentials = Depends(security)):
    credentials_exception = HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Could not validate credentials",
        headers={"WWW-Authenticate": "Bearer"},
    )
    try:
        token = credentials.credentials
        payload = jwt.decode(token, SECRET_KEY, algorithms=[ALGORITHM])
        username: str = payload.get("sub")
        if username is None:
            raise credentials_exception
    except JWTError:
        raise credentials_exception
    
    user = await db.users.find_one({"username": username}, {"_id": 0})
    if user is None:
        raise credentials_exception
    return User(**user)

# ============ Auth Routes ============
@api_router.post("/auth/login", response_model=Token)
async def login(user_data: UserLogin):
    user = await db.users.find_one({"username": user_data.username}, {"_id": 0})
    if not user or not verify_password(user_data.password, user["hashed_password"]):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Incorrect username or password",
            headers={"WWW-Authenticate": "Bearer"},
        )
    
    access_token = create_access_token(data={"sub": user["username"]})
    return {"access_token": access_token, "token_type": "bearer"}

@api_router.get("/auth/me", response_model=User)
async def get_me(current_user: User = Depends(get_current_user)):
    return current_user

# ============ Ambassador Routes ============
@api_router.post("/ambassadors", response_model=Ambassador)
async def create_ambassador(ambassador: AmbassadorCreate, current_user: User = Depends(get_current_user)):
    ambassador_obj = Ambassador(**ambassador.model_dump())
    doc = ambassador_obj.model_dump()
    await db.ambassadors.insert_one(doc)
    return ambassador_obj

@api_router.get("/ambassadors", response_model=List[Ambassador])
async def get_ambassadors(current_user: User = Depends(get_current_user)):
    ambassadors = await db.ambassadors.find({}, {"_id": 0}).to_list(1000)
    return ambassadors

@api_router.get("/ambassadors/{ambassador_id}", response_model=Ambassador)
async def get_ambassador(ambassador_id: str, current_user: User = Depends(get_current_user)):
    ambassador = await db.ambassadors.find_one({"ambassador_id": ambassador_id}, {"_id": 0})
    if not ambassador:
        raise HTTPException(status_code=404, detail="Ambassador not found")
    return ambassador

@api_router.put("/ambassadors/{ambassador_id}", response_model=Ambassador)
async def update_ambassador(ambassador_id: str, update_data: AmbassadorUpdate, current_user: User = Depends(get_current_user)):
    update_dict = {k: v for k, v in update_data.model_dump().items() if v is not None}
    if not update_dict:
        raise HTTPException(status_code=400, detail="No fields to update")
    
    result = await db.ambassadors.update_one(
        {"ambassador_id": ambassador_id},
        {"$set": update_dict}
    )
    if result.matched_count == 0:
        raise HTTPException(status_code=404, detail="Ambassador not found")
    
    ambassador = await db.ambassadors.find_one({"ambassador_id": ambassador_id}, {"_id": 0})
    return ambassador

@api_router.delete("/ambassadors/{ambassador_id}")
async def delete_ambassador(ambassador_id: str, current_user: User = Depends(get_current_user)):
    result = await db.ambassadors.delete_one({"ambassador_id": ambassador_id})
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Ambassador not found")
    return {"message": "Ambassador deleted"}

# ============ Bottle Routes ============
@api_router.post("/bottles", response_model=Bottle)
async def create_bottle(bottle: BottleCreate, current_user: User = Depends(get_current_user)):
    bottle_obj = Bottle(**bottle.model_dump())
    doc = bottle_obj.model_dump()
    await db.bottles.insert_one(doc)
    return bottle_obj

@api_router.get("/bottles", response_model=List[Bottle])
async def get_bottles(current_user: User = Depends(get_current_user)):
    bottles = await db.bottles.find({}, {"_id": 0}).to_list(1000)
    return bottles

@api_router.put("/bottles/{bottle_id}", response_model=Bottle)
async def update_bottle(bottle_id: str, update_data: BottleUpdate, current_user: User = Depends(get_current_user)):
    update_dict = {k: v for k, v in update_data.model_dump().items() if v is not None}
    if not update_dict:
        raise HTTPException(status_code=400, detail="No fields to update")
    
    result = await db.bottles.update_one(
        {"bottle_id": bottle_id},
        {"$set": update_dict}
    )
    if result.matched_count == 0:
        raise HTTPException(status_code=404, detail="Bottle not found")
    
    bottle = await db.bottles.find_one({"bottle_id": bottle_id}, {"_id": 0})
    return bottle

@api_router.delete("/bottles/{bottle_id}")
async def delete_bottle(bottle_id: str, current_user: User = Depends(get_current_user)):
    result = await db.bottles.delete_one({"bottle_id": bottle_id})
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Bottle not found")
    return {"message": "Bottle deleted"}

# ============ Weekly Sales Entry Routes ============
@api_router.post("/sales-entries", response_model=WeeklySalesEntry)
async def create_sales_entry(entry: WeeklySalesEntryCreate, current_user: User = Depends(get_current_user)):
    total_value = entry.quantity * entry.unit_price_zar
    entry_obj = WeeklySalesEntry(
        **entry.model_dump(),
        total_value_zar=total_value
    )
    doc = entry_obj.model_dump()
    await db.weekly_sales_entries.insert_one(doc)
    return entry_obj

@api_router.post("/sales-entries/bulk", response_model=List[WeeklySalesEntry])
async def create_bulk_sales_entries(bulk_data: BulkSalesEntry, current_user: User = Depends(get_current_user)):
    entries_to_insert = []
    created_entries = []
    
    for entry in bulk_data.entries:
        total_value = entry.quantity * entry.unit_price_zar
        entry_obj = WeeklySalesEntry(
            **entry.model_dump(),
            total_value_zar=total_value
        )
        entries_to_insert.append(entry_obj.model_dump())
        created_entries.append(entry_obj)
    
    if entries_to_insert:
        await db.weekly_sales_entries.insert_many(entries_to_insert)
    
    return created_entries

@api_router.get("/sales-entries", response_model=List[WeeklySalesEntry])
async def get_sales_entries(week_start_date: Optional[str] = None, current_user: User = Depends(get_current_user)):
    query = {}
    if week_start_date:
        query["week_start_date"] = week_start_date
    
    # Limit to 1000 entries to prevent performance issues
    entries = await db.weekly_sales_entries.find(query, {"_id": 0}).limit(1000).to_list(None)
    return entries

@api_router.delete("/sales-entries/{entry_id}")
async def delete_sales_entry(entry_id: str, current_user: User = Depends(get_current_user)):
    result = await db.weekly_sales_entries.delete_one({"entry_id": entry_id})
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Entry not found")
    return {"message": "Entry deleted"}

# ============ Shift Schedule Routes ============
@api_router.post("/schedules", response_model=ShiftSchedule)
async def create_schedule(schedule: ShiftScheduleCreate, current_user: User = Depends(get_current_user)):
    # Check if schedule already exists for this week and ambassador
    existing = await db.shift_schedules.find_one({
        "week_start_date": schedule.week_start_date,
        "ambassador_id": schedule.ambassador_id
    }, {"_id": 0})
    
    if existing:
        raise HTTPException(status_code=400, detail="Schedule already exists for this week and ambassador")
    
    schedule_obj = ShiftSchedule(**schedule.model_dump())
    doc = schedule_obj.model_dump()
    await db.shift_schedules.insert_one(doc)
    return schedule_obj

@api_router.get("/schedules", response_model=List[ShiftSchedule])
async def get_schedules(week_start_date: Optional[str] = None, ambassador_id: Optional[str] = None, current_user: User = Depends(get_current_user)):
    query = {}
    if week_start_date:
        query["week_start_date"] = week_start_date
    if ambassador_id:
        query["ambassador_id"] = ambassador_id
    
    schedules = await db.shift_schedules.find(query, {"_id": 0}).to_list(10000)
    return schedules

@api_router.put("/schedules/{schedule_id}", response_model=ShiftSchedule)
async def update_schedule(schedule_id: str, update_data: ShiftScheduleUpdate, current_user: User = Depends(get_current_user)):
    update_dict = {k: v for k, v in update_data.model_dump().items() if v is not None}
    if not update_dict:
        raise HTTPException(status_code=400, detail="No fields to update")
    
    result = await db.shift_schedules.update_one(
        {"schedule_id": schedule_id},
        {"$set": update_dict}
    )
    if result.matched_count == 0:
        raise HTTPException(status_code=404, detail="Schedule not found")
    
    schedule = await db.shift_schedules.find_one({"schedule_id": schedule_id}, {"_id": 0})
    return schedule

@api_router.delete("/schedules/{schedule_id}")
async def delete_schedule(schedule_id: str, current_user: User = Depends(get_current_user)):
    result = await db.shift_schedules.delete_one({"schedule_id": schedule_id})
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Schedule not found")
    return {"message": "Schedule deleted"}

# Bulk create schedules for a week
@api_router.post("/schedules/bulk")
async def create_bulk_schedules(schedules: List[ShiftScheduleCreate], current_user: User = Depends(get_current_user)):
    created_schedules = []
    
    for schedule_data in schedules:
        # Check if already exists
        existing = await db.shift_schedules.find_one({
            "week_start_date": schedule_data.week_start_date,
            "ambassador_id": schedule_data.ambassador_id
        }, {"_id": 0})
        
        if existing:
            # Update existing
            await db.shift_schedules.update_one(
                {
                    "week_start_date": schedule_data.week_start_date,
                    "ambassador_id": schedule_data.ambassador_id
                },
                {"$set": {"shifts_scheduled": schedule_data.shifts_scheduled}}
            )
            created_schedules.append(ShiftSchedule(**{**existing, "shifts_scheduled": schedule_data.shifts_scheduled}))
        else:
            # Create new
            schedule_obj = ShiftSchedule(**schedule_data.model_dump())
            doc = schedule_obj.model_dump()
            await db.shift_schedules.insert_one(doc)
            created_schedules.append(schedule_obj)
    
    return created_schedules

# ============ Analytics Routes ============
@api_router.get("/analytics/overview")
async def get_overview_analytics(week_start_date: str, current_user: User = Depends(get_current_user)):
    # Get entries for the week with projection for only needed fields
    entries = await db.weekly_sales_entries.find(
        {"week_start_date": week_start_date},
        {"_id": 0, "total_value_zar": 1, "quantity": 1, "ambassador_id": 1}
    ).to_list(None)
    
    if not entries:
        return {
            "total_value": 0,
            "total_bottles": 0,
            "avg_value_per_bottle": 0,
            "top_ambassador": None
        }
    
    # Calculate totals
    total_value = sum(entry["total_value_zar"] for entry in entries)
    total_bottles = sum(entry["quantity"] for entry in entries)
    avg_value_per_bottle = total_value / total_bottles if total_bottles > 0 else 0
    
    # Calculate per ambassador
    ambassador_stats = {}
    for entry in entries:
        amb_id = entry["ambassador_id"]
        if amb_id not in ambassador_stats:
            ambassador_stats[amb_id] = {"value": 0, "bottles": 0}
        ambassador_stats[amb_id]["value"] += entry["total_value_zar"]
        ambassador_stats[amb_id]["bottles"] += entry["quantity"]
    
    # Find top ambassador
    top_ambassador_id = max(ambassador_stats, key=lambda x: ambassador_stats[x]["value"]) if ambassador_stats else None
    top_ambassador = None
    if top_ambassador_id:
        ambassador = await db.ambassadors.find_one({"ambassador_id": top_ambassador_id}, {"_id": 0})
        if ambassador:
            top_ambassador = {
                "ambassador_id": top_ambassador_id,
                "name": ambassador["name"],
                "value": ambassador_stats[top_ambassador_id]["value"],
                "bottles": ambassador_stats[top_ambassador_id]["bottles"]
            }
    
    return {
        "total_value": total_value,
        "total_bottles": total_bottles,
        "avg_value_per_bottle": avg_value_per_bottle,
        "top_ambassador": top_ambassador
    }

@api_router.get("/analytics/leaderboard")
async def get_leaderboard(week_start_date: str, rank_by: str = "value", scheduled_only: bool = False, current_user: User = Depends(get_current_user)):
    # Get all ambassadors
    ambassadors = await db.ambassadors.find({"active": True}, {"_id": 0}).to_list(1000)
    
    # Get schedules for the week if filtering by scheduled
    schedules = {}
    if scheduled_only:
        schedule_list = await db.shift_schedules.find(
            {"week_start_date": week_start_date},
            {"_id": 0}
        ).to_list(1000)
        schedules = {s["ambassador_id"]: s["shifts_scheduled"] for s in schedule_list}
    
    # Get entries for the week with projection for only needed fields
    entries = await db.weekly_sales_entries.find(
        {"week_start_date": week_start_date},
        {"_id": 0, "ambassador_id": 1, "total_value_zar": 1, "quantity": 1}
    ).to_list(None)
    
    # Calculate per ambassador stats
    ambassador_stats = {}
    for entry in entries:
        amb_id = entry["ambassador_id"]
        if amb_id not in ambassador_stats:
            ambassador_stats[amb_id] = {"value": 0, "bottles": 0}
        ambassador_stats[amb_id]["value"] += entry["total_value_zar"]
        ambassador_stats[amb_id]["bottles"] += entry["quantity"]
    
    # Build leaderboard
    leaderboard = []
    for ambassador in ambassadors:
        amb_id = ambassador["ambassador_id"]
        
        # If scheduled_only filter is on, skip unscheduled ambassadors
        if scheduled_only and amb_id not in schedules:
            continue
        
        stats = ambassador_stats.get(amb_id, {"value": 0, "bottles": 0})
        shifts = schedules.get(amb_id, 0) if schedules else 0
        
        leaderboard.append({
            "ambassador_id": amb_id,
            "name": ambassador["name"],
            "role": ambassador["role"],
            "bottles_week": stats["bottles"],
            "value_week": stats["value"],
            "target_bottles_weekly": ambassador["target_bottles_weekly"],
            "target_value_weekly": ambassador["target_value_weekly"],
            "bottles_progress": (stats["bottles"] / ambassador["target_bottles_weekly"] * 100) if ambassador["target_bottles_weekly"] > 0 else 0,
            "value_progress": (stats["value"] / ambassador["target_value_weekly"] * 100) if ambassador["target_value_weekly"] > 0 else 0,
            "shifts_scheduled": shifts,
            "is_scheduled": amb_id in schedules if schedules else False,
            "value_per_shift": (stats["value"] / shifts) if shifts > 0 else 0,
            "bottles_per_shift": (stats["bottles"] / shifts) if shifts > 0 else 0
        })
    
    # Sort by rank_by
    if rank_by == "bottles":
        leaderboard.sort(key=lambda x: x["bottles_week"], reverse=True)
    else:
        leaderboard.sort(key=lambda x: x["value_week"], reverse=True)
    
    # Add rank
    for i, item in enumerate(leaderboard):
        item["rank"] = i + 1
    
    return leaderboard

@api_router.get("/analytics/trends")
async def get_trends(weeks: int = 6, current_user: User = Depends(get_current_user)):
    # Calculate cutoff date for fetching only required weeks
    from datetime import timedelta
    cutoff_date = (datetime.now(timezone.utc) - timedelta(weeks=weeks)).date().isoformat()
    
    # Get entries only from the cutoff date with projection
    all_entries = await db.weekly_sales_entries.find(
        {"week_start_date": {"$gte": cutoff_date}},
        {"_id": 0, "week_start_date": 1, "total_value_zar": 1, "quantity": 1}
    ).to_list(None)
    
    # Group by week
    week_stats = {}
    for entry in all_entries:
        week = entry["week_start_date"]
        if week not in week_stats:
            week_stats[week] = {"value": 0, "bottles": 0}
        week_stats[week]["value"] += entry["total_value_zar"]
        week_stats[week]["bottles"] += entry["quantity"]
    
    # Sort by date and get last N weeks
    sorted_weeks = sorted(week_stats.keys(), reverse=True)[:weeks]
    sorted_weeks.reverse()  # Oldest to newest
    
    trends = []
    for week in sorted_weeks:
        trends.append({
            "week": week,
            "total_value": week_stats[week]["value"],
            "total_bottles": week_stats[week]["bottles"]
        })
    
    return trends

@api_router.get("/analytics/ambassador-profile/{ambassador_id}")
async def get_ambassador_profile(ambassador_id: str, current_user: User = Depends(get_current_user)):
    # Get ambassador
    ambassador = await db.ambassadors.find_one({"ambassador_id": ambassador_id}, {"_id": 0})
    if not ambassador:
        raise HTTPException(status_code=404, detail="Ambassador not found")
    
    # Get entries for this ambassador from last 6 months only
    from datetime import timedelta
    cutoff_date = (datetime.now(timezone.utc) - timedelta(weeks=26)).date().isoformat()
    
    entries = await db.weekly_sales_entries.find(
        {"ambassador_id": ambassador_id, "week_start_date": {"$gte": cutoff_date}},
        {"_id": 0, "week_start_date": 1, "total_value_zar": 1, "quantity": 1}
    ).to_list(None)
    
    # Get schedule history
    schedules = await db.shift_schedules.find(
        {"ambassador_id": ambassador_id},
        {"_id": 0}
    ).to_list(10000)
    schedule_map = {s["week_start_date"]: s["shifts_scheduled"] for s in schedules}
    
    # Group by week
    week_stats = {}
    for entry in entries:
        week = entry["week_start_date"]
        if week not in week_stats:
            week_stats[week] = {"value": 0, "bottles": 0}
        week_stats[week]["value"] += entry["total_value_zar"]
        week_stats[week]["bottles"] += entry["quantity"]
    
    # Get last 6 weeks trend
    sorted_weeks = sorted(week_stats.keys(), reverse=True)[:6]
    sorted_weeks.reverse()
    
    trends = []
    for week in sorted_weeks:
        shifts = schedule_map.get(week, 0)
        value = week_stats[week]["value"]
        bottles = week_stats[week]["bottles"]
        trends.append({
            "week": week,
            "value": value,
            "bottles": bottles,
            "shifts": shifts,
            "value_per_shift": (value / shifts) if shifts > 0 else 0,
            "bottles_per_shift": (bottles / shifts) if shifts > 0 else 0
        })
    
    # Calculate best week
    best_week = None
    if week_stats:
        best_week_date = max(week_stats, key=lambda x: week_stats[x]["value"])
        shifts_best = schedule_map.get(best_week_date, 0)
        best_week = {
            "week": best_week_date,
            "value": week_stats[best_week_date]["value"],
            "bottles": week_stats[best_week_date]["bottles"],
            "shifts": shifts_best
        }
    
    # Get current week stats
    latest_week = sorted_weeks[-1] if sorted_weeks else None
    current_stats = week_stats.get(latest_week, {"value": 0, "bottles": 0}) if latest_week else {"value": 0, "bottles": 0}
    current_shifts = schedule_map.get(latest_week, 0) if latest_week else 0
    
    return {
        "ambassador": ambassador,
        "current_week_value": current_stats["value"],
        "current_week_bottles": current_stats["bottles"],
        "current_week_shifts": current_shifts,
        "trends": trends,
        "best_week": best_week,
        "schedule_history": schedules
    }

@api_router.get("/analytics/comparison")
async def get_weekly_comparison(week_start_date: str, current_user: User = Depends(get_current_user)):
    # Parse the week date
    from datetime import datetime, timedelta
    current_week_date = datetime.fromisoformat(week_start_date)
    previous_week_date = current_week_date - timedelta(days=7)
    previous_week_str = previous_week_date.date().isoformat()
    
    # Get ambassadors
    ambassadors = await db.ambassadors.find({"active": True}, {"_id": 0}).to_list(1000)
    
    # Get entries for both weeks with projection
    current_entries = await db.weekly_sales_entries.find(
        {"week_start_date": week_start_date},
        {"_id": 0, "ambassador_id": 1, "total_value_zar": 1, "quantity": 1}
    ).to_list(None)
    
    previous_entries = await db.weekly_sales_entries.find(
        {"week_start_date": previous_week_str},
        {"_id": 0, "ambassador_id": 1, "total_value_zar": 1, "quantity": 1}
    ).to_list(None)
    
    # Calculate stats
    def calc_stats(entries):
        stats = {}
        for entry in entries:
            amb_id = entry["ambassador_id"]
            if amb_id not in stats:
                stats[amb_id] = {"value": 0, "bottles": 0}
            stats[amb_id]["value"] += entry["total_value_zar"]
            stats[amb_id]["bottles"] += entry["quantity"]
        return stats
    
    current_stats = calc_stats(current_entries)
    previous_stats = calc_stats(previous_entries)
    
    # Build comparison
    comparison = []
    for ambassador in ambassadors:
        amb_id = ambassador["ambassador_id"]
        current = current_stats.get(amb_id, {"value": 0, "bottles": 0})
        previous = previous_stats.get(amb_id, {"value": 0, "bottles": 0})
        
        value_delta = current["value"] - previous["value"]
        bottles_delta = current["bottles"] - previous["bottles"]
        
        value_percent = (value_delta / previous["value"] * 100) if previous["value"] > 0 else 0
        bottles_percent = (bottles_delta / previous["bottles"] * 100) if previous["bottles"] > 0 else 0
        
        # Flag needs attention
        needs_attention = (
            current["value"] < ambassador["target_value_weekly"] * 0.6 or
            value_delta < 0
        )
        
        comparison.append({
            "ambassador_id": amb_id,
            "name": ambassador["name"],
            "current_week": current,
            "previous_week": previous,
            "value_delta": value_delta,
            "bottles_delta": bottles_delta,
            "value_percent_change": value_percent,
            "bottles_percent_change": bottles_percent,
            "needs_attention": needs_attention
        })
    
    # Find most improved
    if comparison:
        most_improved = max(comparison, key=lambda x: x["value_delta"])
    else:
        most_improved = None
    
    return {
        "comparison": comparison,
        "most_improved": most_improved
    }

# ============ Utility Routes ============
@api_router.get("/weeks")
async def get_available_weeks(current_user: User = Depends(get_current_user)):
    entries = await db.weekly_sales_entries.find({}, {"_id": 0, "week_start_date": 1}).to_list(10000)
    weeks = list(set([entry["week_start_date"] for entry in entries]))
    weeks.sort(reverse=True)
    return weeks

# Include the router
app.include_router(api_router)

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=os.environ.get('CORS_ORIGINS', '*').split(','),
    allow_methods=["*"],
    allow_headers=["*"],
)

logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s'
)
logger = logging.getLogger(__name__)

@app.on_event("shutdown")
async def shutdown_db_client():
    client.close()

# Initialize seed data
@app.on_event("startup")
async def startup_seed_data():
    # Check if we need to seed
    existing_users = await db.users.count_documents({})
    if existing_users == 0:
        # Create default user
        default_user = User(
            username="admin",
            full_name="Admin User",
            hashed_password=get_password_hash("admin123")
        )
        await db.users.insert_one(default_user.model_dump())
        logger.info("Created default user: admin / admin123")
    
    existing_ambassadors = await db.ambassadors.count_documents({})
    if existing_ambassadors == 0:
        # Seed ambassadors
        ambassador_names = [
            ("Thabo Mokoena", "Promoter", 50, 45000),
            ("Naledi Khumalo", "Host", 60, 55000),
            ("Sipho Dlamini", "Influencer", 45, 50000),
            ("Zinhle Nkosi", "Promoter", 55, 48000),
            ("Lerato Mthembu", "Host", 50, 46000),
            ("Bongani Ndlovu", "Promoter", 40, 42000),
            ("Nomsa Zwane", "Influencer", 65, 60000),
            ("Tshepo Moloi", "Host", 48, 44000),
            ("Ayanda Shabalala", "Promoter", 52, 47000)
        ]
        
        ambassadors = []
        for name, role, bottles, value in ambassador_names:
            amb = Ambassador(
                name=name,
                role=role,
                target_bottles_weekly=bottles,
                target_value_weekly=value
            )
            ambassadors.append(amb.model_dump())
        
        await db.ambassadors.insert_many(ambassadors)
        logger.info(f"Seeded {len(ambassadors)} ambassadors")
        
        # Seed bottles
        bottles_data = [
            ("Moët & Chandon", "Champagne", 1200),
            ("Veuve Clicquot", "Champagne", 1500),
            ("Dom Pérignon", "Champagne", 3500),
            ("Patrón Silver", "Tequila", 950),
            ("Don Julio 1942", "Tequila", 2800),
            ("Johnnie Walker Blue", "Whiskey", 3200),
            ("Glenfiddich 18", "Whiskey", 1800),
            ("Macallan 12", "Whiskey", 1400),
            ("Belvedere", "Vodka", 850),
            ("Grey Goose", "Vodka", 900),
            ("Hennessy VS", "Other", 1100),
            ("Rémy Martin XO", "Other", 2500)
        ]
        
        bottles = []
        for name, category, price in bottles_data:
            bottle = Bottle(
                bottle_name=name,
                category=category,
                default_price_zar=price
            )
            bottles.append(bottle.model_dump())
        
        await db.bottles.insert_many(bottles)
        logger.info(f"Seeded {len(bottles)} bottles")
        
        # Seed 6 weeks of sales data
        import random
        from datetime import date, timedelta
        
        # Get the ambassadors and bottles we just created
        ambassador_ids = [amb["ambassador_id"] for amb in ambassadors]
        bottle_list = bottles
        
        # Generate last 6 weeks (ending with current week)
        today = date.today()
        current_monday = today - timedelta(days=today.weekday())
        
        entries = []
        for week_offset in range(5, -1, -1):
            week_start = current_monday - timedelta(weeks=week_offset)
            week_str = week_start.isoformat()
            
            # Generate 30-50 random entries per week
            for _ in range(random.randint(30, 50)):
                ambassador_id = random.choice(ambassador_ids)
                bottle = random.choice(bottle_list)
                quantity = random.randint(1, 5)
                
                entry = WeeklySalesEntry(
                    week_start_date=week_str,
                    ambassador_id=ambassador_id,
                    bottle_id=bottle["bottle_id"],
                    bottle_name=bottle["bottle_name"],
                    quantity=quantity,
                    unit_price_zar=bottle["default_price_zar"],
                    total_value_zar=quantity * bottle["default_price_zar"]
                )
                entries.append(entry.model_dump())
        
        await db.weekly_sales_entries.insert_many(entries)
        logger.info(f"Seeded {len(entries)} sales entries across 6 weeks")