#!/bin/sh
# Production entrypoint (Railway): apply migrations, then serve on $PORT on all interfaces.
set -e
# Trust X-Forwarded-* from Railway's edge proxy (env var instead of a literal * argument, which some shells glob)
export FORWARDED_ALLOW_IPS="${FORWARDED_ALLOW_IPS:-*}"
alembic upgrade head
exec uvicorn app.main:app --host 0.0.0.0 --port "${PORT:-8000}" --proxy-headers
