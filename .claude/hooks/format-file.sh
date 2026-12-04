#!/usr/bin/env bash
# PostToolUse hook (Edit|Write): format the file that was just edited, with
# the project's own Prettier, the same one `npm run format` and CI use.
#
# Format only. ESLint's fixes are not run here; lint and types are checked
# when the turn ends (check-before-stop.sh).
set -u

file=$(jq -r '.tool_input.file_path // empty')
[ -n "$file" ] || exit 0

project=${CLAUDE_PROJECT_DIR:-$(pwd)}
# A file outside the project (a scratch file, another repo) is not ours.
case "$file" in
  "$project"/*) ;;
  *) exit 0 ;;
esac
[ -f "$file" ] || exit 0

cd "$project" || exit 0
# --ignore-unknown: a file Prettier has no parser for is skipped, not an
# error. .prettierignore keeps it off generated files.
if ! output=$(npx --no-install prettier --write --ignore-unknown --log-level warn "$file" 2>&1); then
  # Usually a syntax error. Exit 2 sends this to the agent; the edit stands.
  echo "prettier could not format $file:" >&2
  echo "$output" >&2
  exit 2
fi
