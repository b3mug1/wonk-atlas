#!/usr/bin/env bash
# Builds the site and publishes it to the Atlas EC2 server.
# Usage: SSH_KEY=~/.ssh/<key>.pem HOST=<ip> deploy/deploy.sh
set -euo pipefail
cd "$(dirname "$0")/.."
: "${SSH_KEY:?set SSH_KEY}" "${HOST:?set HOST}"
npm test
npm run build
release=$(date -u +%Y%m%d%H%M%S)
tar -czf - -C dist . -C ../deploy Caddyfile | ssh -i "$SSH_KEY" -o StrictHostKeyChecking=yes -o UserKnownHostsFile=deploy/known_hosts "ubuntu@$HOST" "
  set -e
  mkdir -p /srv/atlas/$release && tar -xzf - -C /srv/atlas/$release
  sudo mv /srv/atlas/$release/Caddyfile /etc/caddy/Caddyfile
  sudo caddy validate --config /etc/caddy/Caddyfile --adapter caddyfile >/dev/null 2>&1
  ln -sfn /srv/atlas/$release /srv/atlas/current
  sudo systemctl reload-or-restart caddy
  ls -1d /srv/atlas/2* | head -n -3 | xargs -r rm -rf"
echo "Published release $release"
