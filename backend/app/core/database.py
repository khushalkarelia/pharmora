import os
import ssl
os.environ["DISABLE_SQLALCHEMY_CEXT"] = "1"

from sqlalchemy import create_engine
from sqlalchemy.engine import make_url
from sqlalchemy.orm import declarative_base, sessionmaker
from app.core.config import settings


def _build_engine_config(raw_url: str) -> tuple[str, dict, dict]:
    """Normalize database URLs and build dialect-specific SQLAlchemy engine options."""
    url = make_url(raw_url)
    connect_args: dict = {}
    engine_kwargs: dict = {"echo": False}

    if url.drivername.startswith("sqlite"):
        connect_args["check_same_thread"] = False
        return raw_url, connect_args, engine_kwargs

    engine_kwargs["pool_pre_ping"] = True

    if url.drivername in ("mysql", "mysql+mysqldb"):
        url = url.set(drivername="mysql+pymysql")

    if url.drivername.startswith("mysql"):
        query = dict(url.query)
        ssl_mode = query.pop("ssl-mode", query.pop("sslmode", None))
        if ssl_mode is not None:
            url = url.set(query=query)
            mode = str(ssl_mode).strip().lower()
            if mode not in ("disabled", "disable", "false", "0", ""):
                ctx = ssl.create_default_context()
                if mode not in ("verify_identity", "verify-full", "verify_ca"):
                    ctx.check_hostname = False
                    ctx.verify_mode = ssl.CERT_NONE
                connect_args["ssl"] = ctx

    return url.render_as_string(hide_password=False), connect_args, engine_kwargs


database_url, connect_args, engine_kwargs = _build_engine_config(settings.DATABASE_URL)

engine = create_engine(
    database_url,
    connect_args=connect_args,
    **engine_kwargs,
)

SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)

Base = declarative_base()

def get_db():
    """Dependency that creates an independent database session per request."""
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
