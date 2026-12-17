#!/usr/bin/env bash
# Refuses a deploy that would carry draft audio to the server.
#
# The draft recordings are made with macOS's built-in voices, which Apple
# licenses for personal, non-commercial use only. The live site sells
# tests, so those files must never reach it — not in the repository, not
# in the rsync, not in the media directory on the box.
#
# Run from the directory about to be deployed:
#   ops/check-no-draft-audio.sh /tmp/cefermock-src
set -euo pipefail

ROOT="${1:-.}"
bad=0

say() { printf "  %s\n" "$*" >&2; }

# 1. The folder itself, anywhere in the tree.
while IFS= read -r found; do
  [[ -z "$found" ]] && continue
  if [[ $bad -eq 0 ]]; then echo "REFUSING TO DEPLOY: draft audio found." >&2; fi
  bad=1
  say "$found"
done < <(find "$ROOT" -type d -name "draft-audio" -not -path "*/node_modules/*" 2>/dev/null)

# 2. Anything committed that looks like one of its files, in case the
#    folder was renamed but the contents came along anyway.
while IFS= read -r found; do
  [[ -z "$found" ]] && continue
  if [[ $bad -eq 0 ]]; then echo "REFUSING TO DEPLOY: draft audio found." >&2; fi
  bad=1
  say "$found"
done < <(find "$ROOT" -type f \( -name "*-part-*.m4a" -o -name "*-part-*.wav" \) -not -path "*/node_modules/*" -not -path "*/media/*" 2>/dev/null)

if [[ $bad -ne 0 ]]; then
  cat >&2 <<'WHY'

These are drafts spoken by macOS's built-in voices. Apple licenses them
for personal, non-commercial use only, so they stay on the Mac they were
made on. Delete them from the deploy source and run again; the real audio
comes from ElevenLabs, Azure, or a recording uploaded in admin.
WHY
  exit 1
fi

echo "No draft audio in the deploy. OK."
