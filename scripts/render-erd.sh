#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."

CHROME_PATH="${CHROME_PATH:-$(command -v google-chrome || command -v chromium || command -v chromium-browser)}"
PUPPETEER_CONFIG="$(mktemp)"
trap 'rm -f "$PUPPETEER_CONFIG"' EXIT
printf '{"executablePath":"%s","args":["--no-sandbox"]}' "$CHROME_PATH" > "$PUPPETEER_CONFIG"

for source in docs/database/diagrams/*.mmd; do
  PUPPETEER_SKIP_DOWNLOAD=1 npx -y @mermaid-js/mermaid-cli@11 \
    -i "$source" -o "${source%.mmd}.svg" \
    -c scripts/mermaid.config.json -p "$PUPPETEER_CONFIG" -b "#F6F1EA" --quiet
  echo "rendered ${source%.mmd}.svg"
done
