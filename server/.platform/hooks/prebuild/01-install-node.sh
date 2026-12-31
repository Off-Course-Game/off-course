#!/usr/bin/env bash
set -euo pipefail

NODE_VERSION="24.22.3"
NPM_VERSION="11.19.1"
NODE_HOME="/opt/off-course/node"

echo "Installing OFF COURSE Node.js runtime"

mkdir -p "$NODE_HOME"

ARCHIVE="node-v${NODE_VERSION}-linux-x64.tar.xz"
TEMP_DIR="$(mktemp -d)"
trap 'rm -rf "$TEMP_DIR"' EXIT

cd "$TEMP_DIR"

curl -fsSLO "https://nodejs.org/dist/v${NODE_VERSION}/${ARCHIVE}"
curl -fsSLO "https://nodejs.org/dist/v${NODE_VERSION}/SHASUMS256.txt"

grep "  ${ARCHIVE}$" SHASUMS256.txt | sha256sum -c -

tar -xJf "$ARCHIVE" \
  -C "$NODE_HOME" \
  --strip-components=1

export PATH="$NODE_HOME/bin:$PATH"

npm install --global "npm@${NPM_VERSION}"

test "$(node -v)" = "v${NODE_VERSION}"
test "$(npm -v)" = "${NPM_VERSION}"

cd /var/app/staging

npm ci --omit=dev

echo "OFF COURSE dependencies installed successfully"