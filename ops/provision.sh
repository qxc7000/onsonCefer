#!/usr/bin/env bash
# First-time setup for CeferMock on the VPS. Run ONCE, on the server:
#
#   sudo bash /tmp/provision.sh
#
# Creates its own database role, its own database, its own directory and
# its own .env with freshly generated secrets. It touches nothing that
# belongs to chinozlik: not its database, not its files, not its nginx.
#
# Safe to re-run: every step checks before it creates. It will not
# overwrite an existing .env.
set -euo pipefail

APP_USER="${APP_USER:-chinozadmin}"
APP_DIR="${APP_DIR:-/opt/cefermock}"
DB_NAME="${DB_NAME:-cefermock}"
DB_USER="${DB_USER:-cefermock}"

if [[ "$(id -u)" != "0" ]]; then
  echo "Run with sudo." >&2
  exit 1
fi

say() { printf "\n\033[1m==> %s\033[0m\n" "$*"; }

say "Database role and database"
if sudo -u postgres psql -tAc "SELECT 1 FROM pg_roles WHERE rolname='$DB_USER'" | grep -q 1; then
  echo "role $DB_USER already exists — leaving it alone"
  DB_PASS=""
else
  DB_PASS="$(openssl rand -base64 24 | tr -d '/+=' | head -c 24)"
  sudo -u postgres psql -qc "CREATE ROLE $DB_USER LOGIN PASSWORD '$DB_PASS';"
  echo "role $DB_USER created"
fi

if sudo -u postgres psql -tAc "SELECT 1 FROM pg_database WHERE datname='$DB_NAME'" | grep -q 1; then
  echo "database $DB_NAME already exists — leaving it alone"
else
  sudo -u postgres createdb -O "$DB_USER" "$DB_NAME"
  echo "database $DB_NAME created"
fi

say "Directories"
mkdir -p "$APP_DIR" "$APP_DIR/media"

say "Environment file"
if [[ -f "$APP_DIR/.env" ]]; then
  echo "$APP_DIR/.env already exists — not touching it"
else
  if [[ -z "$DB_PASS" ]]; then
    echo "ERROR: the database role already existed, so its password is unknown." >&2
    echo "Set a new one and write .env by hand:" >&2
    echo "  sudo -u postgres psql -c \"ALTER ROLE $DB_USER PASSWORD 'new-password';\"" >&2
    exit 1
  fi
  ADMIN_PASS="$(openssl rand -base64 18 | tr -d '/+=' | head -c 18)"
  cat > "$APP_DIR/.env" <<ENV
DATABASE_URL="postgresql://$DB_USER:$DB_PASS@localhost:5432/$DB_NAME?schema=public"
ADMIN_PASSWORD="$ADMIN_PASS"
ADMIN_SESSION_SECRET="$(openssl rand -base64 48 | tr -d '\n')"
MEDIA_DIR="$APP_DIR/media"
IMPORT_TOKEN="$(openssl rand -base64 32 | tr -d '\n')"
TELEGRAM_BOT_TOKEN=""
TELEGRAM_BOT_USERNAME=""
ENV
  echo ".env written"
  echo
  echo "  ADMIN PASSWORD: $ADMIN_PASS"
  echo "  Save it now. It is also in $APP_DIR/.env if you lose it."
fi

say "Permissions"
chown -R "$APP_USER":"$APP_USER" "$APP_DIR"
chmod 600 "$APP_DIR/.env"

say "Done"
echo "Next: sudo GIT_URL=https://github.com/qxc7000/onsonCefer.git \\"
echo "        $APP_DIR/deploy_from_github.sh"
