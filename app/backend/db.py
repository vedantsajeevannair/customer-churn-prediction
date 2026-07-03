"""SQLAlchemy persistence layer.

Every prediction served by the API is logged here, giving the app a real
audit trail: server-side history, SQL-aggregated stats, and batch job
records. SQLite by default; point DATABASE_URL at MySQL/Postgres to swap
engines without code changes.
"""
import os
from datetime import datetime, timezone

from sqlalchemy import (
    create_engine, Integer, String, Float, DateTime, ForeignKey, func
)
from sqlalchemy.orm import (
    DeclarativeBase, Mapped, mapped_column, relationship, sessionmaker
)

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
DEFAULT_DB_PATH = os.path.join(BASE_DIR, "..", "..", "data", "churnguard.db")
DATABASE_URL = os.environ.get("DATABASE_URL", f"sqlite:///{os.path.abspath(DEFAULT_DB_PATH)}")

engine = create_engine(
    DATABASE_URL,
    connect_args={"check_same_thread": False} if DATABASE_URL.startswith("sqlite") else {},
)
SessionLocal = sessionmaker(bind=engine, autoflush=False, expire_on_commit=False)


class Base(DeclarativeBase):
    pass


def utcnow():
    return datetime.now(timezone.utc)


class BatchJob(Base):
    __tablename__ = "batch_jobs"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=utcnow, index=True)
    source_name: Mapped[str] = mapped_column(String(255), default="api")
    total: Mapped[int] = mapped_column(Integer)
    high_risk: Mapped[int] = mapped_column(Integer)
    medium_risk: Mapped[int] = mapped_column(Integer)
    low_risk: Mapped[int] = mapped_column(Integer)
    average_probability: Mapped[float] = mapped_column(Float)

    predictions: Mapped[list["Prediction"]] = relationship(back_populates="batch_job")


class Prediction(Base):
    __tablename__ = "predictions"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=utcnow, index=True)
    source: Mapped[str] = mapped_column(String(16), default="single", index=True)  # single | batch
    batch_id: Mapped[int | None] = mapped_column(ForeignKey("batch_jobs.id"), nullable=True)
    customer_ref: Mapped[str] = mapped_column(String(64), default="")

    # Customer inputs
    age: Mapped[int] = mapped_column(Integer)
    gender: Mapped[str] = mapped_column(String(8))
    tenure: Mapped[int] = mapped_column(Integer)
    usage_frequency: Mapped[int] = mapped_column(Integer)
    support_calls: Mapped[int] = mapped_column(Integer)
    payment_delay: Mapped[int] = mapped_column(Integer)
    subscription_type: Mapped[str] = mapped_column(String(16))
    contract_length: Mapped[str] = mapped_column(String(16))
    total_spend: Mapped[float] = mapped_column(Float)
    last_interaction: Mapped[int] = mapped_column(Integer)

    # Model outputs
    churn_probability: Mapped[float] = mapped_column(Float)
    risk_level: Mapped[str] = mapped_column(String(8), index=True)
    top_driver: Mapped[str] = mapped_column(String(64), default="")

    batch_job: Mapped[BatchJob | None] = relationship(back_populates="predictions")

    def to_dict(self) -> dict:
        return {
            "id": self.id,
            "created_at": self.created_at.isoformat() + "Z",
            "source": self.source,
            "customer_ref": self.customer_ref,
            "age": self.age,
            "gender": self.gender,
            "tenure": self.tenure,
            "usage_frequency": self.usage_frequency,
            "support_calls": self.support_calls,
            "payment_delay": self.payment_delay,
            "subscription_type": self.subscription_type,
            "contract_length": self.contract_length,
            "total_spend": self.total_spend,
            "last_interaction": self.last_interaction,
            "churn_probability": self.churn_probability,
            "risk_level": self.risk_level,
            "top_driver": self.top_driver,
        }


def init_db():
    Base.metadata.create_all(engine)


def log_prediction(session, customer: dict, prob: float, risk: str,
                   top_driver: str = "", source: str = "single",
                   batch_id: int | None = None, customer_ref: str = "") -> Prediction:
    row = Prediction(
        source=source,
        batch_id=batch_id,
        customer_ref=customer_ref,
        age=customer["Age"],
        gender=customer["Gender"],
        tenure=customer["Tenure"],
        usage_frequency=customer["UsageFrequency"],
        support_calls=customer["SupportCalls"],
        payment_delay=customer["PaymentDelay"],
        subscription_type=customer["SubscriptionType"],
        contract_length=customer["ContractLength"],
        total_spend=customer["TotalSpend"],
        last_interaction=customer["LastInteraction"],
        churn_probability=prob,
        risk_level=risk,
        top_driver=top_driver,
    )
    session.add(row)
    return row


def prediction_stats(session) -> dict:
    """Aggregate stats computed in SQL, not Python."""
    total = session.query(func.count(Prediction.id)).scalar() or 0
    if total == 0:
        return {"total": 0, "high": 0, "medium": 0, "low": 0, "average_probability": 0.0}

    by_risk = dict(
        session.query(Prediction.risk_level, func.count(Prediction.id))
        .group_by(Prediction.risk_level)
        .all()
    )
    avg_prob = session.query(func.avg(Prediction.churn_probability)).scalar() or 0.0
    return {
        "total": total,
        "high": by_risk.get("High", 0),
        "medium": by_risk.get("Medium", 0),
        "low": by_risk.get("Low", 0),
        "average_probability": round(float(avg_prob), 4),
    }
