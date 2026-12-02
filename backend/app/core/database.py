import json
import os
import ssl
os.environ["DISABLE_SQLALCHEMY_CEXT"] = "1"

from sqlalchemy import create_engine
from sqlalchemy.engine import make_url
from sqlalchemy.orm import declarative_base, sessionmaker
from app.core.config import settings


def _build_mysql_ssl_context(ssl_raw: str) -> ssl.SSLContext | None:
    """Convert MySQL URL ssl/ssl-mode/sslmode query strings into an SSLContext for PyMySQL."""
    raw = str(ssl_raw).strip()
    mode = raw.lower()
    ca_file = None
    verify_cert = False
    verify_hostname = False

    if raw.startswith("{"):
        try:
            cfg = json.loads(raw)
        except json.JSONDecodeError:
            cfg = {}
        if isinstance(cfg, dict):
            ca_file = cfg.get("ca")
            if cfg.get("rejectUnauthorized") is True:
                verify_cert = bool(ca_file)
                verify_hostname = bool(ca_file)
        mode = "required"

    if mode in ("disabled", "disable", "false", "0", "none", ""):
        return None

    if mode in ("verify_identity", "verify-full"):
        verify_cert = True
        verify_hostname = True
    elif mode in ("verify_ca", "verify-ca"):
        verify_cert = True
        verify_hostname = False

    ctx = ssl.create_default_context(cafile=ca_file)
    ctx.verify_flags &= ~getattr(ssl, "VERIFY_X509_STRICT", 0)
    ctx.check_hostname = verify_hostname
    ctx.verify_mode = ssl.CERT_REQUIRED if verify_cert else ssl.CERT_NONE
    return ctx


def _build_engine_config(raw_url: str) -> tuple[str, dict, dict]:
    """Normalize database URLs and build dialect-specific SQLAlchemy engine options."""
    url = make_url(raw_url)
    connect_args: dict = {}
    engine_kwargs: dict = {"echo": False}

    if url.drivername.startswith("sqlite"):
        connect_args["check_same_thread"] = False
        return raw_url, connect_args, engine_kwargs

    engine_kwargs["pool_pre_ping"] = True
    engine_kwargs["pool_recycle"] = 240

    if url.drivername in ("mysql", "mysql+mysqldb"):
        url = url.set(drivername="mysql+pymysql")

    if url.drivername.startswith("mysql"):
        connect_args["connect_timeout"] = 15
        query = dict(url.query)
        ssl_raw = None
        for key in ("ssl", "ssl-mode", "sslmode"):
            if key in query:
                ssl_raw = query.pop(key)
        if ssl_raw is not None:
            url = url.set(query=query)
            ctx = _build_mysql_ssl_context(ssl_raw)
            if ctx is not None:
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
