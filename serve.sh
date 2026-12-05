#!/usr/bin/env bash
# Sirve la aplicación en http://127.0.0.1:<puerto>. Uso: ./serve.sh [puerto]
set -euo pipefail

PORT="${1:-8000}"
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$ROOT"

printf 'PVF polar: sirviendo %s\n' "$ROOT"
printf 'Abre en el navegador: http://127.0.0.1:%s/\n' "$PORT"
printf 'Detén el servidor con Ctrl+C.\n\n'

exec python3 -m http.server "$PORT" --bind 127.0.0.1
