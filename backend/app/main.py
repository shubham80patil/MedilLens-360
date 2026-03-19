from fastapi import FastAPI, File, UploadFile, HTTPException, Depends, status
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from pydantic import BaseModel, EmailStr
from datetime import datetime, timedelta
from typing import List, Optional
from sqlmodel import Session, select
from contextlib import asynccontextmanager
import shutil
import os
import uuid
import json

from jose import JWTError, jwt
from passlib.context import CryptContext

from app.ocr_engine import extract_text_from_image, parse_prescription_text
from app.risk_analysis import analyze_risks, generate_schedule
from app.rag_engine import generate_response
from app.report_analyzer import extract_text_from_pdf, extract_text_from_report_image, analyze_medical_report
from app.database import create_db_and_tables, get_session
from app.models import ChatSession, ChatMessage, UserProfile, Prescription, User, MedicalReport

# ─── Auth Config ─────────────────────────────────────────────────────────────
SECRET_KEY = os.getenv("SECRET_KEY", "medilens-360-super-secret-jwt-key-change-in-prod")
ALGORITHM = "HS256"
ACCESS_TOKEN_EXPIRE_MINUTES = 60 * 24 * 7  # 7 days

import warnings
warnings.filterwarnings("ignore", message=".*error reading bcrypt version.*")

pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")
bearer_scheme = HTTPBearer(auto_error=False)

def hash_password(password: str) -> str:
    return pwd_context.hash(password)

def verify_password(plain: str, hashed: str) -> bool:
    return pwd_context.verify(plain, hashed)

def create_access_token(data: dict) -> str:
    to_encode = data.copy()
    expire = datetime.utcnow() + timedelta(minutes=ACCESS_TOKEN_EXPIRE_MINUTES)
    to_encode.update({"exp": expire})
    return jwt.encode(to_encode, SECRET_KEY, algorithm=ALGORITHM)

def decode_token(token: str) -> dict:
    try:
        return jwt.decode(token, SECRET_KEY, algorithms=[ALGORITHM])
    except JWTError:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid or expired token")

def get_current_user(
    credentials: HTTPAuthorizationCredentials = Depends(bearer_scheme),
    session: Session = Depends(get_session),
) -> User:
    if not credentials:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Not authenticated")
    payload = decode_token(credentials.credentials)
    user_id: int = payload.get("sub")
    if user_id is None:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid token payload")
    user = session.get(User, int(user_id))
    if not user:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="User not found")
    return user

def get_optional_user(
    credentials: HTTPAuthorizationCredentials = Depends(bearer_scheme),
    session: Session = Depends(get_session),
) -> Optional[User]:
    if not credentials:
        return None
    try:
        payload = decode_token(credentials.credentials)
        user_id = payload.get("sub")
        if user_id is None:
            return None
        return session.get(User, int(user_id))
    except Exception:
        return None

# ─── App Lifecycle ────────────────────────────────────────────────────────────
@asynccontextmanager
async def lifespan(app: FastAPI):
    create_db_and_tables()
    yield

app = FastAPI(title="MediLens-360 API", lifespan=lifespan)

os.makedirs("uploads", exist_ok=True)
app.mount("/uploads", StaticFiles(directory="uploads"), name="uploads")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# ─── Pydantic Models ──────────────────────────────────────────────────────────
class Medicine(BaseModel):
    name: str
    dosage: Optional[str] = None
    frequency: Optional[str] = None

class PatientProfile(BaseModel):
    name: Optional[str] = None
    age: Optional[str] = None
    allergies: List[str] = []
    conditions: List[str] = []

class RiskAnalysisRequest(BaseModel):
    medicines: List[Medicine]
    patient_profile: PatientProfile

class RegisterRequest(BaseModel):
    email: str
    password: str

class LoginRequest(BaseModel):
    email: str
    password: str

# ─── Basic Routes ─────────────────────────────────────────────────────────────
@app.get("/")
def read_root():
    return {"message": "MediLens-360 Backend is running"}

@app.get("/health")
def health_check():
    return {"status": "healthy"}

# ─── Auth Endpoints ───────────────────────────────────────────────────────────
@app.post("/auth/register")
def register(req: RegisterRequest, session: Session = Depends(get_session)):
    """Register a new user."""
    existing = session.exec(select(User).where(User.email == req.email.lower())).first()
    if existing:
        raise HTTPException(status_code=400, detail="Email already registered")

    if len(req.password) < 6:
        raise HTTPException(status_code=400, detail="Password must be at least 6 characters")

    # bcrypt hard limit is 72 bytes
    if len(req.password.encode("utf-8")) > 72:
        raise HTTPException(status_code=400, detail="Password must not exceed 72 characters")

    try:
        hashed = hash_password(req.password)
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Password hashing failed: {str(e)}")

    user = User(
        email=req.email.lower(),
        hashed_password=hashed,
    )
    session.add(user)
    session.commit()
    session.refresh(user)

    token = create_access_token({"sub": str(user.id)})
    return {"access_token": token, "token_type": "bearer", "email": user.email}

@app.post("/auth/login")
def login(req: LoginRequest, session: Session = Depends(get_session)):
    """Login with email and password, returns JWT token."""
    user = session.exec(select(User).where(User.email == req.email.lower())).first()
    if not user or not verify_password(req.password, user.hashed_password):
        raise HTTPException(status_code=401, detail="Invalid email or password")

    token = create_access_token({"sub": str(user.id)})
    return {"access_token": token, "token_type": "bearer", "email": user.email}

@app.get("/auth/me")
def get_me(current_user: User = Depends(get_current_user)):
    """Return current user info."""
    return {"id": current_user.id, "email": current_user.email}

# ─── Profile Endpoints ────────────────────────────────────────────────────────
@app.post("/profile")
def update_profile(
    profile: PatientProfile,
    session: Session = Depends(get_session),
    current_user: User = Depends(get_current_user),
):
    """Create or update the user profile for the logged-in user."""
    existing = session.exec(
        select(UserProfile).where(UserProfile.user_id == current_user.id)
    ).first()

    if existing:
        existing.name = profile.name
        existing.age = profile.age
        existing.allergies = json.dumps(profile.allergies)
        existing.conditions = json.dumps(profile.conditions)
        existing.updated_at = datetime.utcnow()
        session.add(existing)
    else:
        new_profile = UserProfile(
            user_id=current_user.id,
            name=profile.name,
            age=profile.age,
            allergies=json.dumps(profile.allergies),
            conditions=json.dumps(profile.conditions),
        )
        session.add(new_profile)

    session.commit()
    return {"message": "Profile updated successfully"}

@app.get("/profile")
def get_profile(
    session: Session = Depends(get_session),
    current_user: User = Depends(get_current_user),
):
    """Get the profile for the logged-in user."""
    profile = session.exec(
        select(UserProfile).where(UserProfile.user_id == current_user.id)
    ).first()

    if not profile:
        return {}

    return {
        "name": profile.name,
        "age": profile.age,
        "allergies": json.loads(profile.allergies),
        "conditions": json.loads(profile.conditions),
    }

# ─── Prescription Endpoints ───────────────────────────────────────────────────
@app.get("/prescriptions")
def get_prescriptions(
    session: Session = Depends(get_session),
    current_user: User = Depends(get_current_user),
):
    """Get all prescriptions for the logged-in user."""
    prescriptions = session.exec(
        select(Prescription)
        .where(Prescription.user_id == current_user.id)
        .order_by(Prescription.upload_date.desc())
    ).all()

    return [
        {
            "id": p.id,
            "filename": p.filename,
            "upload_date": p.upload_date,
            "medicines": json.loads(p.extracted_medicines) if p.extracted_medicines else [],
            "image_url": p.image_path,
            "risk_data": json.loads(p.risk_data) if p.risk_data else None,
        }
        for p in prescriptions
    ]

@app.post("/analyze_prescription")
async def analyze_prescription(
    file: UploadFile = File(...),
    session: Session = Depends(get_session),
    current_user: User = Depends(get_current_user),
):
    if not file.content_type.startswith("image/"):
        raise HTTPException(status_code=400, detail="File must be an image")

    try:
        unique_filename = f"{uuid.uuid4()}_{file.filename}"
        file_path = os.path.join("uploads", unique_filename)

        with open(file_path, "wb") as buffer:
            shutil.copyfileobj(file.file, buffer)

        file.file.seek(0)
        contents = await file.read()

        text = extract_text_from_image(contents)
        result = parse_prescription_text(text)

        if not result.get("is_prescription", False):
            if os.path.exists(file_path):
                os.remove(file_path)
            raise HTTPException(
                status_code=400,
                detail=result.get("validation_message", "Image is not a valid prescription."),
            )

        prescription = Prescription(
            user_id=current_user.id,
            filename=file.filename,
            extracted_medicines=json.dumps(result.get("medicines", [])),
            raw_text=result.get("raw_text", ""),
            image_path=f"/uploads/{unique_filename}",
        )
        session.add(prescription)
        session.commit()
        session.refresh(prescription)

        result["id"] = prescription.id
        result["image_url"] = prescription.image_path
        return result

    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@app.delete("/prescriptions/{prescription_id}")
def delete_prescription(
    prescription_id: int,
    session: Session = Depends(get_session),
    current_user: User = Depends(get_current_user),
):
    """Delete a prescription (only if it belongs to the logged-in user)."""
    prescription = session.get(Prescription, prescription_id)
    if not prescription:
        raise HTTPException(status_code=404, detail="Prescription not found")
    if prescription.user_id != current_user.id:
        raise HTTPException(status_code=403, detail="Not authorized")

    if prescription.image_path:
        relative_path = prescription.image_path.lstrip("/")
        if os.path.exists(relative_path):
            try:
                os.remove(relative_path)
            except Exception as e:
                print(f"Error deleting file {relative_path}: {e}")

    session.delete(prescription)
    session.commit()
    return {"message": "Prescription deleted successfully"}

# ─── Prescription Analysis Storage ────────────────────────────────────────────────────────
class AnalysisPayload(BaseModel):
    medicines: list = []
    risk_analysis: Optional[dict] = None
    schedule: list = []

@app.post("/prescriptions/{prescription_id}/analysis")
def save_prescription_analysis(
    prescription_id: int,
    payload: AnalysisPayload,
    session: Session = Depends(get_session),
    current_user: User = Depends(get_current_user),
):
    """Persist analysis results (medicines + risk) for a prescription."""
    prescription = session.get(Prescription, prescription_id)
    if not prescription:
        raise HTTPException(status_code=404, detail="Prescription not found")
    if prescription.user_id != current_user.id:
        raise HTTPException(status_code=403, detail="Not authorized")

    prescription.risk_data = json.dumps({
        "medicines": payload.medicines,
        "risk_analysis": payload.risk_analysis,
        "schedule": payload.schedule,
    })
    session.add(prescription)
    session.commit()
    return {"message": "Analysis saved"}

@app.get("/prescriptions/{prescription_id}/analysis")
def get_prescription_analysis(
    prescription_id: int,
    session: Session = Depends(get_session),
    current_user: User = Depends(get_current_user),
):
    """Get the stored analysis results for a prescription."""
    prescription = session.get(Prescription, prescription_id)
    if not prescription:
        raise HTTPException(status_code=404, detail="Prescription not found")
    if prescription.user_id != current_user.id:
        raise HTTPException(status_code=403, detail="Not authorized")

    if not prescription.risk_data:
        return {"medicines": [], "risk_analysis": None, "schedule": []}

    return json.loads(prescription.risk_data)

# ─── Risk Analysis ────────────────────────────────────────────────────────────
@app.post("/analyze_risks")
async def analyze_risks_endpoint(
    request: RiskAnalysisRequest,
    current_user: User = Depends(get_current_user),
):
    try:
        medicines_dict = [med.model_dump() for med in request.medicines]
        profile_dict = request.patient_profile.model_dump()
        risk_result = analyze_risks(medicines_dict, profile_dict)
        schedule = generate_schedule(medicines_dict)
        return {"risk_analysis": risk_result, "schedule": schedule}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@app.post("/generate_schedule")
async def generate_schedule_endpoint(
    medicines: List[Medicine],
    current_user: User = Depends(get_current_user),
):
    try:
        medicines_dict = [med.model_dump() for med in medicines]
        schedule = generate_schedule(medicines_dict)
        return {"schedule": schedule}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

# ─── Medical Reports ──────────────────────────────────────────────────────────

@app.post("/reports/upload")
async def upload_report(
    file: UploadFile = File(...),
    session: Session = Depends(get_session),
    current_user: User = Depends(get_current_user),
):
    """Upload a medical report (PDF/JPG/PNG), extract text, analyze, and store."""
    allowed_types = ["image/jpeg", "image/png", "image/jpg", "application/pdf"]
    if file.content_type not in allowed_types:
        raise HTTPException(status_code=400, detail="File must be PDF, JPG, or PNG")

    try:
        # Read file bytes
        contents = await file.read()

        # Save file to disk
        unique_filename = f"{uuid.uuid4()}_{file.filename}"
        file_path = os.path.join("uploads", unique_filename)
        with open(file_path, "wb") as buffer:
            buffer.write(contents)

        # Determine file type
        is_pdf = file.content_type == "application/pdf"
        file_type = "pdf" if is_pdf else "image"

        # Extract text
        if is_pdf:
            extracted_text = extract_text_from_pdf(contents)
            # If PyPDF2 extraction is poor, try Gemini as fallback
            if not extracted_text or len(extracted_text.strip()) < 20:
                extracted_text = extract_text_from_report_image(contents)
        else:
            extracted_text = extract_text_from_report_image(contents)

        # AI analysis
        analysis = analyze_medical_report(extracted_text)

        # Auto-name: count existing reports for this user
        existing_count = len(session.exec(
            select(MedicalReport).where(MedicalReport.user_id == current_user.id)
        ).all())
        report_name = f"Report {existing_count + 1}"

        # Create DB entry
        report = MedicalReport(
            user_id=current_user.id,
            report_name=report_name,
            report_type=analysis.get("report_type", "Other"),
            filename=file.filename,
            file_path=f"/uploads/{unique_filename}",
            file_type=file_type,
            extracted_text=extracted_text,
            summary=analysis.get("summary", ""),
        )
        session.add(report)
        session.commit()
        session.refresh(report)

        return {
            "id": report.id,
            "report_name": report.report_name,
            "report_type": report.report_type,
            "filename": report.filename,
            "file_path": report.file_path,
            "file_type": report.file_type,
            "extracted_text": report.extracted_text,
            "summary": report.summary,
            "upload_date": report.upload_date,
        }

    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@app.get("/reports")
def get_reports(
    session: Session = Depends(get_session),
    current_user: User = Depends(get_current_user),
):
    """Get all medical reports for the logged-in user."""
    reports = session.exec(
        select(MedicalReport)
        .where(MedicalReport.user_id == current_user.id)
        .order_by(MedicalReport.upload_date.desc())
    ).all()

    return [
        {
            "id": r.id,
            "report_name": r.report_name,
            "report_type": r.report_type,
            "filename": r.filename,
            "file_path": r.file_path,
            "file_type": r.file_type,
            "summary": r.summary,
            "upload_date": r.upload_date,
        }
        for r in reports
    ]


@app.get("/reports/{report_id}")
def get_report(
    report_id: int,
    session: Session = Depends(get_session),
    current_user: User = Depends(get_current_user),
):
    """Get a single medical report with full details."""
    report = session.get(MedicalReport, report_id)
    if not report:
        raise HTTPException(status_code=404, detail="Report not found")
    if report.user_id != current_user.id:
        raise HTTPException(status_code=403, detail="Not authorized")

    return {
        "id": report.id,
        "report_name": report.report_name,
        "report_type": report.report_type,
        "filename": report.filename,
        "file_path": report.file_path,
        "file_type": report.file_type,
        "extracted_text": report.extracted_text,
        "summary": report.summary,
        "upload_date": report.upload_date,
    }


@app.delete("/reports/{report_id}")
def delete_report(
    report_id: int,
    session: Session = Depends(get_session),
    current_user: User = Depends(get_current_user),
):
    """Delete an entire medical report and its file."""
    report = session.get(MedicalReport, report_id)
    if not report:
        raise HTTPException(status_code=404, detail="Report not found")
    if report.user_id != current_user.id:
        raise HTTPException(status_code=403, detail="Not authorized")

    # Delete file from disk
    if report.file_path:
        relative_path = report.file_path.lstrip("/")
        if os.path.exists(relative_path):
            try:
                os.remove(relative_path)
            except Exception as e:
                print(f"Error deleting file {relative_path}: {e}")

    session.delete(report)
    session.commit()
    return {"message": "Report deleted successfully"}


@app.delete("/reports/{report_id}/file")
def delete_report_file(
    report_id: int,
    session: Session = Depends(get_session),
    current_user: User = Depends(get_current_user),
):
    """Delete just the file from a report (keeps the report entry with text/summary)."""
    report = session.get(MedicalReport, report_id)
    if not report:
        raise HTTPException(status_code=404, detail="Report not found")
    if report.user_id != current_user.id:
        raise HTTPException(status_code=403, detail="Not authorized")

    if report.file_path:
        relative_path = report.file_path.lstrip("/")
        if os.path.exists(relative_path):
            try:
                os.remove(relative_path)
            except Exception as e:
                print(f"Error deleting file {relative_path}: {e}")

    report.file_path = None
    session.add(report)
    session.commit()
    return {"message": "File deleted successfully"}


# ─── Chat ─────────────────────────────────────────────────────────────────────
class ChatMessageGeneric(BaseModel):
    role: str
    content: str

class ChatRequest(BaseModel):
    message: str
    history: List[ChatMessageGeneric] = []
    patient_profile: Optional[PatientProfile] = None
    medicines: List[Medicine] = []
    session_id: Optional[str] = None

@app.post("/chat")
async def chat_endpoint(
    request: ChatRequest,
    session: Session = Depends(get_session),
    current_user: User = Depends(get_current_user),
):
    try:
        chat_session = None
        if request.session_id:
            chat_session = session.get(ChatSession, request.session_id)

        if not chat_session:
            chat_session = ChatSession(
                patient_identifier=request.patient_profile.name if request.patient_profile else current_user.email
            )
            session.add(chat_session)
            session.commit()
            session.refresh(chat_session)

        user_msg = ChatMessage(session_id=chat_session.id, role="user", content=request.message)
        session.add(user_msg)
        session.commit()

        statement = select(ChatMessage).where(ChatMessage.session_id == chat_session.id).order_by(ChatMessage.timestamp)
        db_messages = session.exec(statement).all()
        history_dicts = [{"role": m.role, "content": m.content} for m in db_messages]

        profile_dict = request.patient_profile.model_dump() if request.patient_profile else None
        medicines_dicts = [med.model_dump() for med in request.medicines]

        prescriptions = session.exec(
            select(Prescription)
            .where(Prescription.user_id == current_user.id)
            .order_by(Prescription.upload_date.desc())
        ).all()
        prescriptions_dicts = [
            {
                "filename": p.filename,
                "upload_date": p.upload_date.strftime("%Y-%m-%d"),
                "medicines": json.loads(p.extracted_medicines) if p.extracted_medicines else [],
                "raw_text": p.raw_text,
            }
            for p in prescriptions
        ]

        # Fetch medical reports for context
        medical_reports = session.exec(
            select(MedicalReport)
            .where(MedicalReport.user_id == current_user.id)
            .order_by(MedicalReport.upload_date.desc())
        ).all()
        reports_dicts = [
            {
                "report_name": r.report_name,
                "report_type": r.report_type,
                "upload_date": r.upload_date.strftime("%Y-%m-%d"),
                "summary": r.summary or "",
                "extracted_text": (r.extracted_text or "")[:500],  # Truncate for context window
            }
            for r in medical_reports
        ]

        response_text = await generate_response(
            message=request.message,
            history=history_dicts,
            patient_profile=profile_dict,
            medicines=medicines_dicts,
            prescriptions=prescriptions_dicts,
            medical_reports=reports_dicts,
        )

        bot_msg = ChatMessage(session_id=chat_session.id, role="assistant", content=response_text)
        session.add(bot_msg)
        session.commit()

        return {
            "response": response_text,
            "session_id": chat_session.id,
            "sources": ["MediLens-360 AI"],
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@app.get("/chat/history/{session_id}")
async def get_chat_history(
    session_id: str,
    session: Session = Depends(get_session),
    current_user: User = Depends(get_current_user),
):
    messages = session.exec(
        select(ChatMessage)
        .where(ChatMessage.session_id == session_id)
        .order_by(ChatMessage.timestamp)
    ).all()
    return messages
