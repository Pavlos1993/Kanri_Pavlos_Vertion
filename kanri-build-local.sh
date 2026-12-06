#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"
stage="$PWD/sigma-build-root"
export PATH="$stage/bin:$stage/usr/bin:$PATH"
export LD_LIBRARY_PATH="$stage/usr/lib/x86_64-linux-gnu"
export PKG_CONFIG_PATH="$stage/usr/lib/x86_64-linux-gnu/pkgconfig:$stage/usr/share/pkgconfig"
export PKG_CONFIG_SYSROOT_DIR="$stage"
export CARGO_HOME="$PWD/sigma-cargo-cache"
export CARGO_TARGET_DIR="$PWD/sigma-src/src-tauri/target"
export CARGO_BUILD_JOBS=6
export CARGO_PROFILE_DEV_DEBUG=0
export CARGO_PROFILE_DEV_INCREMENTAL=false
cd kanri-src/src-tauri
cargo build --locked --bin kanri
