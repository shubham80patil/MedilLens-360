import sys
import os
import pytest
from unittest.mock import MagicMock, patch
from fastapi.testclient import TestClient
from datetime import datetime
import json

# Add backend to path
sys.path.append(os.path.abspath(os.path.join(os.path.dirname(__file__), '../backend')))

from app.main import app, get_session
from app.models import Prescription, UserProfile, ChatSession
from sqlmodel import Session, SQLModel, create_engine
from sqlmodel.pool import StaticPool

# Setup in-memory DB
@pytest.fixture(name="session")
def session_fixture():
    engine = create_engine(
        "sqlite://", 
        connect_args={"check_same_thread": False}, 
        poolclass=StaticPool
    )
    SQLModel.metadata.create_all(engine)
    with Session(engine) as session:
        yield session

@pytest.fixture(name="client")
def client_fixture(session: Session):
    def get_session_override():
        return session

    app.dependency_overrides[get_session] = get_session_override
    client = TestClient(app)
    yield client
    app.dependency_overrides.clear()

@patch("app.main.generate_response")
def test_chat_with_prescription_context(mock_generate_response, client, session):
    # 1. Create a dummy prescription
    prescription = Prescription(
        filename="test_prescription.jpg",
        upload_date=datetime.utcnow(),
        extracted_medicines=json.dumps([{"name": "TestMedicine", "dosage": "500mg", "frequency": "BD"}]),
        raw_text="Test Prescription Text"
    )
    session.add(prescription)
    session.commit()

    # 2. Mock generate_response to return what it received
    async def side_effect(message, history, patient_profile, medicines, prescriptions):
        return json.dumps({
            "message": message,
            "prescriptions_count": len(prescriptions),
            "first_prescription_filename": prescriptions[0]["filename"] if prescriptions else None
        })
    
    mock_generate_response.side_effect = side_effect

    # 3. Call chat endpoint
    response = client.post("/chat", json={
        "message": "What medicines are in my prescription?",
        "history": []
    })

    # 4. Verify response
    assert response.status_code == 200
    data = response.json()
    
    # Check if our mock was called with prescriptions
    call_args = mock_generate_response.call_args
    assert call_args is not None
    _, kwargs = call_args
    
    assert "prescriptions" in kwargs
    assert len(kwargs["prescriptions"]) == 1
    assert kwargs["prescriptions"][0]["filename"] == "test_prescription.jpg"
    print("\nTest passed: Prescriptions were correctly passed to generate_response")

if __name__ == "__main__":
    # Manually run the test function if pytest is not available or for quick check
    # But usually we run this with pytest
    pass
