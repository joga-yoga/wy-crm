#!/usr/bin/env bash
# No ports or external network. The only DB socket comes from this new container.
set -eu
backend="${M2_BACKEND:?Set M2_BACKEND to the matching wy-backend worktree}"
test -f "$backend/tests/test_crm_removals.py"
test -f "$PWD/tests/m2-fixtures.py"
pg=$(docker run -d --rm --network none --tmpfs /var/lib/postgresql/data -v /var/run/postgresql -e POSTGRES_HOST_AUTH_METHOD=trust -e POSTGRES_DB=m2_isolated postgres:17-alpine -c listen_addresses=)
trap 'docker stop "$pg" >/dev/null' EXIT
for n in $(seq 1 50); do
  if docker exec "$pg" sh -c 'test "$(cat /proc/1/comm)" = postgres && pg_isready -U postgres -d m2_isolated' >/dev/null; then break; fi
  sleep 0.3
done
docker run -i --rm --network none --read-only --tmpfs /tmp --volumes-from "$pg":ro \
  -v "$PWD/tests/m2-fixtures.py:/bridge.py:ro" -v "$backend:/app:ro" \
  -e PYTHONDONTWRITEBYTECODE=1 -e PYTHONPATH=/app/src \
  -e 'DATABASE_URL=postgresql://postgres@/m2_isolated?host=/var/run/postgresql' \
  wy-backend:local python -c '
import os, pytest, sys
from cryptography.fernet import Fernet
os.environ["PAYMENTS_ENCRYPTION_KEY"] = Fernet.generate_key().decode()
from tests.conftest import engine

assert engine.url.database=="m2_isolated" and engine.url.query["host"]=="/var/run/postgresql"
from alembic import command,config
command.upgrade(config.Config("alembic.ini"),"head")
if len(sys.argv)>1:
    sys.exit(pytest.main(["-p","no:cacheprovider","-q","--disable-warnings", "--tb=short", "--show-capture=no", *sys.argv[1:]]))
exec(open("/bridge.py").read())
' "$@"
