#!/usr/bin/env bash
set -euo pipefail

APP_DIR="/opt/zars-brain"
REPO_URL="https://github.com/tayyabjan1/zar-s-Brein.git"

# Add 2GB swap on 1GB RAM instances (like t3.micro) so Docker builds never OOM
if [ ! -f /swapfile ]; then
  echo "==> Creating 2GB swap file for smooth Docker builds..."
  sudo fallocate -l 2G /swapfile
  sudo chmod 600 /swapfile
  sudo mkswap /swapfile
  sudo swapon /swapfile
  echo '/swapfile none swap sw 0 0' | sudo tee -a /etc/fstab >/dev/null
fi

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
