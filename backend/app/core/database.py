from app.core.config import settings
from sqlalchemy import create_engine, event
from sqlalchemy.orm import declarative_base, sessionmaker

# Engine with SQLite connect_args for multithreading compatibility
engine = create_engine(
    settings.SYNC_DATABASE_URL,
    connect_args={"check_same_thread": False, "timeout": 30}
    if "sqlite" in settings.SYNC_DATABASE_URL
    else {},
    echo=False,
    future=True,
)

if "sqlite" in settings.SYNC_DATABASE_URL:

    @event.listens_for(engine, "connect")
    def set_sqlite_pragma(dbapi_connection, connection_record):
        cursor = dbapi_connection.cursor()
        cursor.execute("PRAGMA journal_mode=WAL")
        cursor.execute("PRAGMA synchronous=NORMAL")
        cursor.execute("PRAGMA busy_timeout=30000")
        cursor.close()


SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)

Base = declarative_base()


def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
