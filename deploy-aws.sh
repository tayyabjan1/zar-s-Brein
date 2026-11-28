#!/usr/bin/env bash
set -euo pipefail

APP_DIR="/opt/zars-brain"
REPO_URL="https://github.com/tayyabjan1/zar-s-Brein.git"

echo "==> Installing Docker & Git if needed..."
if ! command -v docker >/dev/null 2>&1; then
  sudo apt-get update -y
  sudo apt-get install -y ca-certificates curl git
  curl -fsSL https://get.docker.com | sudo sh
  sudo usermod -aG docker "$USER" || true
fi

if [ ! -d "$APP_DIR/.git" ]; then
  echo "==> Cloning Zar's Brain into $APP_DIR..."
  sudo mkdir -p "$APP_DIR"
  sudo chown -R "$USER:$USER" "$APP_DIR"
  git clone "$REPO_URL" "$APP_DIR"
else
  echo "==> Pulling latest Zar's Brain updates..."
  cd "$APP_DIR"
  git pull origin main
fi

cd "$APP_DIR"
echo "==> Building & starting Zar's Brain (.NET 10 + Web + Mobile + APK + Auto-HTTPS)..."
sudo docker compose -f docker-compose.aws.yml up -d --build

echo ""
echo "==> Done! Zar's Brain is live at https://zarsbrain.zarstech.com"
echo "    Health check: https://zarsbrain.zarstech.com/api/health"
echo "    Android APK:  https://zarsbrain.zarstech.com/zars-brain.apk"
