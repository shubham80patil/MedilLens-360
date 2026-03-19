from sqlmodel import SQLModel, Field
from typing import Optional
from datetime import datetime
import uuid


class User(SQLModel, table=True):
    """Stores registered user credentials."""
    id: Optional[int] = Field(default=None, primary_key=True)
    email: str = Field(unique=True, index=True)
    hashed_password: str
    created_at: datetime = Field(default_factory=datetime.utcnow)


class ChatSession(SQLModel, table=True):
    """Represents a conversation session."""
    id: str = Field(default_factory=lambda: str(uuid.uuid4()), primary_key=True)
    created_at: datetime = Field(default_factory=datetime.utcnow)
    patient_identifier: Optional[str] = None


class ChatMessage(SQLModel, table=True):
    """A single message in a chat session."""
    id: Optional[int] = Field(default=None, primary_key=True)
    session_id: str = Field(foreign_key="chatsession.id")
    role: str  # "user" or "assistant"
    content: str
    timestamp: datetime = Field(default_factory=datetime.utcnow)


class UserProfile(SQLModel, table=True):
    """Stores the user's health profile, linked to a User."""
    id: Optional[int] = Field(default=None, primary_key=True)
    user_id: Optional[int] = Field(default=None, foreign_key="user.id")
    name: str
    age: str
    allergies: str = Field(default="[]")   # JSON string
    conditions: str = Field(default="[]")  # JSON string
    updated_at: datetime = Field(default_factory=datetime.utcnow)


class Prescription(SQLModel, table=True):
    """Stores uploaded prescription data, linked to a User."""
    id: Optional[int] = Field(default=None, primary_key=True)
    user_id: Optional[int] = Field(default=None, foreign_key="user.id")
    filename: str
    upload_date: datetime = Field(default_factory=datetime.utcnow)
    extracted_medicines: str = Field(default="[]")  # JSON string
    raw_text: Optional[str] = None
    image_path: Optional[str] = None
    risk_data: Optional[str] = Field(default=None)  # JSON string – persisted analysis results


class MedicalReport(SQLModel, table=True):
    """Stores uploaded medical report data, linked to a User."""
    id: Optional[int] = Field(default=None, primary_key=True)
    user_id: Optional[int] = Field(default=None, foreign_key="user.id")
    report_name: str  # e.g. "Report 1", "Report 2"
    report_type: str = Field(default="Other")  # Blood Test / MRI Report / CT Scan Report / Other
    filename: str  # Original upload filename
    file_path: Optional[str] = None  # Server path to stored file
    file_type: str = Field(default="image")  # "image" or "pdf"
    extracted_text: Optional[str] = None  # OCR/extracted text
    summary: Optional[str] = None  # AI-generated findings summary
    upload_date: datetime = Field(default_factory=datetime.utcnow)
