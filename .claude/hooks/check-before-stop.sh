#!/usr/bin/env bash
# Stop hook: the agent may not end a turn while code it has changed fails
# the fast checks CI runs. An instruction to "run the checks" works most of
# the time; this is for the rest.
#
# The build is not here: it takes too long to run at the end of every turn.
# It stays a step of the workflow, and CI runs it.
set -u

input=$(cat)

# The agent is already continuing because this hook blocked it once. Let it
# stop now, so a failure it cannot fix is reported instead of looped on.
if [ "$(jq -r '.stop_hook_active // false' <<<"$input")" = "true" ]; then
  exit 0
fi

cd "${CLAUDE_PROJECT_DIR:-$(pwd)}" || exit 0

# Only when code has changed since the last commit: a turn that answered a
# question, or one whose work is already committed, has nothing to check.
changed=$(git status --porcelain -- \
  '*.ts' '*.tsx' '*.mts' '*.js' '*.jsx' '*.mjs' '*.css' '*.json' 2>/dev/null)
if [ -z "$changed" ]; then
  exit 0
fi

failures=""
check() {
  local output
  if ! output=$("$@" 2>&1); then
    # The end of the output has the summary; the whole of it can be long.
    failures+=$'\n'"--- failed: $*"$'\n'"$(tail -n 40 <<<"$output")"$'\n'
  fi
}

check npm run --silent format:check
check npm run --silent lint:check
check npm run --silent typecheck

if [ -n "$failures" ]; then
  {
    echo "Changed code does not pass the checks yet."
    echo "$failures"
    echo "Fix the cause (see AGENTS.md, Commands). If something here cannot"
    echo "be fixed in this turn, say which check fails and why in your reply."
  } >&2
  # Exit 2 keeps the agent working, with the text above as the reason.
  exit 2
fi
