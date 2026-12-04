#!/bin/bash
# Opens a temporary public URL (Cloudflare quick tunnel, no account) for the local PANIC.EXE server
# and writes it to .public_url, which the QR code on the main screen reads.
# Start the server first. Ctrl+C closes the tunnel and the URL stops working.
D="$(cd "$(dirname "$0")" && pwd)"
PORT="${PORT:-3131}"
rm -f "$D/.public_url"
trap 'rm -f "$D/.public_url"' EXIT
cloudflared tunnel --url "http://localhost:$PORT" --no-autoupdate 2>&1 | while IFS= read -r line; do
  echo "$line"
  if [[ -z "$found" && "$line" =~ (https://[a-z0-9-]+\.trycloudflare\.com) ]]; then
    found=1
    echo "${BASH_REMATCH[1]}" > "$D/.public_url"
    echo ">>> Audience: ${BASH_REMATCH[1]}/play   (reload the main screen for the new QR)"
  fi
done
