#!/usr/bin/env bash
set -e

if ! command -v node >/dev/null 2>&1; then
  echo "[ERROR] Node.js 22.5+ is required. Download from https://nodejs.org/"
  exit 1
fi

if [ ! -d "node_modules" ]; then
  echo "Installing dependencies for first run..."
  npm install
fi

echo "Starting iSaw market on http://localhost:3000"
npm run dev
