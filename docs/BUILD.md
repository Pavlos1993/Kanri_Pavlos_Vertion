# Build and install on Ubuntu

Run these commands from a clone of this repository. The active customization was developed on Linux. Other platforms need their equivalent Tauri prerequisites and may lack Linux-specific integrations.

## Prerequisites

Install Node.js 22 LTS, Yarn Classic 1.x, and a current stable Rust toolchain with Cargo. Install the Linux build libraries and Git:

```bash
sudo apt update
sudo apt install build-essential pkg-config curl git libssl-dev libgtk-3-dev \
  libwebkit2gtk-4.1-dev libayatana-appindicator3-dev librsvg2-dev patchelf
```

See the [Tauri prerequisites](https://tauri.app/start/prerequisites/) for distribution-specific package names.

## Development and packaging

```bash
cd kanri-src
yarn install --frozen-lockfile
yarn tauri dev
```

To build release packages:

```bash
yarn generate
yarn tauri build
```

On Linux, look under `kanri-src/src-tauri/target/release/bundle/` relative to the repository root. To install a generated Debian package, run `sudo apt install /absolute/path/to/generated-package.deb`. The app uses the upstream Kanri identifier, so export your boards from an existing Kanri installation before replacing it.

For a native build without packaging, run `yarn generate` from `kanri-src` and `cargo build --locked --manifest-path src-tauri/Cargo.toml --bin kanri`. The root `kanri-build-local.sh` records the original machine’s staged build and depends on directories outside this checkout.

## Verification

Run the tests with `yarn vitest run` from `kanri-src`. After building, open Kanri and create a board, move a card, reopen the board, and verify that the move was saved. For Git history, link a test repository, select a merge commit, and check its changed files. For agents, use the test in Settings → Connections before sending a board brief.

## Data and backups

Kanri saves boards locally. Use its Import/Export controls to back up boards or move them between installations. Local attachment, background, and Git repository paths refer to files on the original machine. Back up those files separately or relink them after moving the boards. Before copying the Linux data directory, close Kanri so pending writes finish. On a standard Linux installation the directory is under `${XDG_DATA_HOME:-$HOME/.local/share}/tech.trobonox.kanri`.
