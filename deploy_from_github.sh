#!/usr/bin/env bash
# Deploy CeferMock on the VPS. Run ON the server, as a user with sudo:
#
#   sudo /opt/cefermock/deploy_from_github.sh
#
# Modelled on chinozlik's script, which has been running this box for
# months. Everything is its own: its own directory, its own database, its
# own service, its own nginx file, its own port. Nothing it does can touch
# chinozlik.
set -euo pipefail

REPO_DIR="${REPO_DIR:-/opt/cefermock}"
SOURCE_DIR="${SOURCE_DIR:-/tmp/cefermock-src}"
GIT_URL="${GIT_URL:-git@github.com:qxc7000/onsonCefer.git}"
BRANCH="${BRANCH:-main}"
SERVICE_NAME="${SERVICE_NAME:-cefermock.service}"
APP_USER="${APP_USER:-chinozadmin}"
PORT="${PORT:-3003}"
DOMAIN="${DOMAIN:-cefermock.chinozlik.uz}"
DEPLOY_KEY_PATH="${DEPLOY_KEY_PATH:-/root/.ssh/github_deploy}"

SYSTEMD_UNIT_SOURCE="$REPO_DIR/ops/systemd/cefermock.service"
SYSTEMD_UNIT_TARGET="/etc/systemd/system/cefermock.service"
BOT_SERVICE="${BOT_SERVICE:-cefermock-bot.service}"
NGINX_SITE_SOURCE="$REPO_DIR/ops/nginx/cefermock.conf"
NGINX_SITE_TARGET="/etc/nginx/sites-available/cefermock"

RUN_MIGRATIONS="${RUN_MIGRATIONS:-1}"
INSTALL_SYSTEMD_UNIT="${INSTALL_SYSTEMD_UNIT:-1}"
INSTALL_NGINX_CONFIG="${INSTALL_NGINX_CONFIG:-1}"
RELOAD_NGINX="${RELOAD_NGINX:-1}"
RUN_HEALTHCHECK="${RUN_HEALTHCHECK:-1}"

say() { printf "\n\033[1m==> %s\033[0m\n" "$*"; }

if [[ -f "$DEPLOY_KEY_PATH" ]]; then
  export GIT_SSH_COMMAND="ssh -i $DEPLOY_KEY_PATH -o IdentitiesOnly=yes"
fi

say "Fetching $BRANCH"
mkdir -p "$(dirname "$SOURCE_DIR")"
if [[ ! -d "$SOURCE_DIR/.git" ]]; then
  rm -rf "$SOURCE_DIR"
  git clone --branch "$BRANCH" "$GIT_URL" "$SOURCE_DIR"
else
  git -C "$SOURCE_DIR" remote set-url origin "$GIT_URL"
  git -C "$SOURCE_DIR" fetch origin
  git -C "$SOURCE_DIR" checkout "$BRANCH"
  git -C "$SOURCE_DIR" reset --hard "origin/$BRANCH"
fi
DEPLOYED_COMMIT="$(git -C "$SOURCE_DIR" rev-parse --short HEAD)"

# Draft audio is spoken by macOS's built-in voices, which Apple licenses
# for personal, non-commercial use only. It must never reach a box that
# sells tests, so the deploy stops here rather than tidying up after.
say "Checking for draft audio"
"$SOURCE_DIR/ops/check-no-draft-audio.sh" "$SOURCE_DIR"

say "Syncing into $REPO_DIR"
mkdir -p "$REPO_DIR"
# .env, media/ and node_modules are excluded: they live on the server and
# must survive a deploy. Losing media/ would lose candidates' Writing scans.
# The leading slashes matter: they anchor each pattern to the top of the
# transfer. Unanchored, "media" also matched src/app/api/media/ and
# "reference" would match anything similarly named, so the app was
# deployed with routes missing and the build failed on them.
rsync -az --delete \
  --exclude "/.git" \
  --exclude "/node_modules" \
  --exclude "/.next" \
  --exclude "/.env" \
  --exclude "/media" \
  --exclude "/reference" \
  --exclude "/draft-audio" \
  "$SOURCE_DIR/" "$REPO_DIR/"

if [[ ! -f "$REPO_DIR/.env" ]]; then
  echo "ERROR: $REPO_DIR/.env is missing. Copy .env.example to it and fill it in." >&2
  exit 1
fi

say "Installing dependencies"
cd "$REPO_DIR"
# Everything, not --omit=dev. The build happens here, and the things it
# needs are dev dependencies: typescript and tailwind for `next build`,
# and dotenv, which prisma.config.ts imports — without it `prisma
# generate` dies in postinstall before the build is even reached.
npm ci --no-audit --no-fund || npm install --no-audit --no-fund

if [[ "$RUN_MIGRATIONS" == "1" ]]; then
  say "Applying database migrations"
  # deploy, never `migrate dev`: it must never offer to reset live data.
  npx prisma migrate deploy
fi

say "Building"
npm run build

chown -R "$APP_USER":"$APP_USER" "$REPO_DIR"

if [[ "$INSTALL_SYSTEMD_UNIT" == "1" ]]; then
  say "Installing the services"
  install -m 0644 "$SYSTEMD_UNIT_SOURCE" "$SYSTEMD_UNIT_TARGET"
  install -m 0644 "$REPO_DIR/ops/systemd/cefermock-bot.service" /etc/systemd/system/cefermock-bot.service
  install -m 0644 "$REPO_DIR/ops/systemd/cefermock-backup.service" /etc/systemd/system/cefermock-backup.service
  install -m 0644 "$REPO_DIR/ops/systemd/cefermock-backup.timer" /etc/systemd/system/cefermock-backup.timer
  systemctl daemon-reload
  systemctl enable "$SERVICE_NAME" "$BOT_SERVICE" cefermock-backup.timer
fi

if [[ "$INSTALL_NGINX_CONFIG" == "1" ]]; then
  say "Installing the nginx site"
  install -m 0644 "$NGINX_SITE_SOURCE" "$NGINX_SITE_TARGET"
  ln -sfn "$NGINX_SITE_TARGET" /etc/nginx/sites-enabled/cefermock
fi

say "Restarting $SERVICE_NAME"
systemctl restart "$SERVICE_NAME"

# The bot is restarted separately and never fails the deploy: a Telegram
# outage must not stop the exam site going live.
say "Restarting $BOT_SERVICE"
systemctl restart "$BOT_SERVICE" || echo "warning: the bot did not restart; the exam site is unaffected"

if [[ "$RELOAD_NGINX" == "1" ]]; then
  say "Reloading nginx"
  # Test first: a bad config must not take chinozlik down with it.
  nginx -t
  systemctl reload nginx
fi

if [[ "$RUN_HEALTHCHECK" == "1" ]]; then
  say "Health check"
  ok=0
  for i in $(seq 1 20); do
    code="$(curl -s -o /dev/null -w '%{http_code}' "http://127.0.0.1:$PORT/" || true)"
    if [[ "$code" == "200" ]]; then ok=1; break; fi
    sleep 2
  done
  if [[ "$ok" != "1" ]]; then
    echo "FAILED: $DOMAIN did not answer on 127.0.0.1:$PORT" >&2
    systemctl status "$SERVICE_NAME" --no-pager -l | tail -20 >&2
    exit 1
  fi
  echo "OK"
fi

say "Deployed $DEPLOYED_COMMIT to https://$DOMAIN"
