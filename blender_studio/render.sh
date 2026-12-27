#!/usr/bin/env bash
set -euo pipefail
STUDIO_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
exec blender --background --python-exit-code 1 --python "${STUDIO_DIR}/render_queue.py" -- "$@"
