#!/bin/sh
# Shared helper: link the installed OpenClaw so bare "openclaw/plugin-sdk/*" imports
# resolve, and print the TypeScript compiler path. Find tsc beside OpenClaw when
# it is not bundled (npm i -g openclaw typescript @types/node). The plugin is
# os: darwin, which blocks `npm install` of this package on Linux runners.
#
# Usage: tsc=$(sh scripts/openclaw-sdk.sh) || exit 1
set -eu

root=$(CDPATH= cd -- "$(dirname -- "$0")/.." && pwd)
openclaw_root=${OPENCLAW_ROOT:-"$(npm root -g)/openclaw"}

if [ ! -d "$openclaw_root" ]; then
  echo "openclaw not found at $openclaw_root; install it (npm i -g openclaw) or set OPENCLAW_ROOT" >&2
  exit 1
fi

tsc="$openclaw_root/node_modules/typescript/bin/tsc"
[ -f "$tsc" ] || tsc="$root/node_modules/typescript/bin/tsc"
[ -f "$tsc" ] || tsc="$(dirname "$openclaw_root")/typescript/bin/tsc"
if [ ! -f "$tsc" ]; then
  echo "no TypeScript compiler found; install typescript and @types/node beside OpenClaw" >&2
  exit 1
fi

mkdir -p "$root/node_modules"
ln -sfn "$openclaw_root" "$root/node_modules/openclaw"
[ -d "$openclaw_root/node_modules/@types" ] && ln -sfn "$openclaw_root/node_modules/@types" "$root/node_modules/@types"
if [ ! -d "$openclaw_root/node_modules/@types" ] && [ -d "$(dirname "$openclaw_root")/@types" ]; then
  ln -sfn "$(dirname "$openclaw_root")/@types" "$root/node_modules/@types"
fi

echo "$tsc"
