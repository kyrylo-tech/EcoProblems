from collections.abc import Iterator
from datetime import UTC, datetime
from enum import StrEnum
from typing import Annotated

from fastapi import Depends
from sqlalchemy import DateTime, Enum, MetaData, String, TypeDecorator, create_engine, event, make_url
from sqlalchemy.ext.compiler import compiles
from sqlalchemy.orm import DeclarativeBase, Mapped, Session, mapped_column, sessionmaker
from sqlalchemy.sql.functions import GenericFunction

from app.config import settings

IS_SQLITE = make_url(settings.database_url).get_backend_name() == "sqlite"

engine = create_engine(
    settings.database_url,
    echo=settings.debug,
    **(
        {"connect_args": {"check_same_thread": False}}
        # MySQL drops idle connections (wait_timeout): check and recycle them
        if IS_SQLITE
        else {"pool_pre_ping": True, "pool_recycle": 1800}
    ),
)


class casefold(GenericFunction):  # noqa: N801 — SQL function name, used as func.casefold(...)
    """Unicode-aware lower-casing for case-insensitive search (Cyrillic included)."""

    type = String()
    inherit_cache = True


@compiles(casefold, "mysql")
def _casefold_mysql(element, compiler, **kw) -> str:
    # MySQL's lower() is Unicode-aware for utf8mb4
    return f"lower({compiler.process(element.clauses, **kw)})"


def _casefold(value: str | None) -> str | None:
    return value.casefold() if value is not None else None


if IS_SQLITE:

    @event.listens_for(engine, "connect")
    def _sqlite_setup(dbapi_connection, _connection_record) -> None:
        cursor = dbapi_connection.cursor()
        cursor.execute("PRAGMA foreign_keys=ON")
        cursor.execute("PRAGMA journal_mode=WAL")
        cursor.close()
        # SQLite's lower()/LIKE are ASCII-only; register casefold() for Unicode-aware search
        dbapi_connection.create_function("casefold", 1, _casefold, deterministic=True)


SessionLocal = sessionmaker(bind=engine, autoflush=False, expire_on_commit=False)

# Stable constraint names so Alembic batch migrations work on SQLite
NAMING_CONVENTION = {
    "ix": "ix_%(column_0_label)s",
    "uq": "uq_%(table_name)s_%(column_0_name)s",
    "ck": "ck_%(table_name)s_%(constraint_name)s",
    "fk": "fk_%(table_name)s_%(column_0_name)s_%(referred_table_name)s",
    "pk": "pk_%(table_name)s",
}


class Base(DeclarativeBase):
    metadata = MetaData(naming_convention=NAMING_CONVENTION)


def utcnow() -> datetime:
    return datetime.now(UTC)


class UTCDateTime(TypeDecorator[datetime]):
    """SQLite has no timezone support: store naive UTC, always return aware UTC."""

    impl = DateTime
    cache_ok = True

    def process_bind_param(self, value: datetime | None, dialect) -> datetime | None:
        if value is None:
            return None
        if value.tzinfo is None:
            raise ValueError("Naive datetime is not allowed, use timezone-aware UTC")
        return value.astimezone(UTC).replace(tzinfo=None)

    def process_result_value(self, value: datetime | None, dialect) -> datetime | None:
        return value.replace(tzinfo=UTC) if value is not None else None


def enum_column(enum_cls: type[StrEnum]) -> Enum:
    """Store enum *values* ("admin"), not names ("ADMIN"), as plain VARCHAR."""
    return Enum(enum_cls, native_enum=False, length=32, values_callable=lambda e: [m.value for m in e])


class TimestampMixin:
    created_at: Mapped[datetime] = mapped_column(UTCDateTime(), default=utcnow)
    updated_at: Mapped[datetime] = mapped_column(UTCDateTime(), default=utcnow, onupdate=utcnow)


def get_db() -> Iterator[Session]:
    with SessionLocal() as session:
        yield session


DbSession = Annotated[Session, Depends(get_db)]
