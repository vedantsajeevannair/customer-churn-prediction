import os
import sys
import tempfile

import pytest

# Make `app.backend.*` importable when pytest runs from the project root
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, ROOT)

# Point the persistence layer at a throwaway database BEFORE the app imports it
_fd, _db_path = tempfile.mkstemp(prefix="churnguard_test_", suffix=".db")
os.close(_fd)
os.environ["DATABASE_URL"] = f"sqlite:///{_db_path}"


@pytest.fixture(scope="session")
def client():
    from fastapi.testclient import TestClient
    from app.backend.main import app

    # Context manager triggers the startup event (artifact + DB init)
    with TestClient(app) as c:
        yield c

    os.unlink(_db_path)


@pytest.fixture()
def at_risk_customer():
    return {
        "Age": 24, "Gender": "Male", "Tenure": 3, "UsageFrequency": 4,
        "SupportCalls": 7, "PaymentDelay": 25, "SubscriptionType": "Basic",
        "ContractLength": "Monthly", "TotalSpend": 150, "LastInteraction": 28
    }


@pytest.fixture()
def loyal_customer():
    return {
        "Age": 46, "Gender": "Female", "Tenure": 58, "UsageFrequency": 25,
        "SupportCalls": 0, "PaymentDelay": 0, "SubscriptionType": "Premium",
        "ContractLength": "Annual", "TotalSpend": 950, "LastInteraction": 3
    }
