#!/bin/sh
# Typecheck against the installed OpenClaw SDK and an available TypeScript compiler.
set -eu
root=$(CDPATH= cd -- "$(dirname -- "$0")/.." && pwd)
tsc=$(sh "$root/scripts/openclaw-sdk.sh")
exec node "$tsc" --noEmit -p "$root/tsconfig.json"
