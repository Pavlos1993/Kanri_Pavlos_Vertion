# Build and install Brewlane

Brewlane is a fork of [Kanri](https://github.com/trobonox/kanri), originally created by Trobonox with contributions from the Kanri community.

## Ubuntu

Run these commands from a clone of this repository. The active customization was developed on Linux. Other platforms need their equivalent Tauri prerequisites and may lack Linux-specific integrations.

### Prerequisites

Install Node.js 22 LTS, Yarn Classic 1.x, and a current stable Rust toolchain with Cargo. Install the Linux build libraries and Git:

```bash
sudo apt update
sudo apt install build-essential pkg-config curl git libssl-dev libgtk-3-dev \
  libwebkit2gtk-4.1-dev libayatana-appindicator3-dev librsvg2-dev patchelf
```

See the [Tauri prerequisites](https://tauri.app/start/prerequisites/) for distribution-specific package names.

### Development and packaging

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

## Apple silicon macOS

Install Xcode or its command line tools, Node.js 22, Yarn Classic 1.22, and a stable Rust toolchain. From the repository root, build a native application bundle.

```bash
cd kanri-src
yarn install --frozen-lockfile
yarn generate
./node_modules/.bin/tauri build --bundles app --ci -- --locked
```

Open `kanri-src/src-tauri/target/release/bundle/macos/Brewlane.app` from the repository root. You can copy it to Applications. If the locally built bundle needs an ad hoc signature, run `codesign --force --sign -` followed by the path to the bundle before opening it. Back up boards before replacing an existing Kanri installation. The direct API provider keyring and local dictation setup described below are Linux-specific.

## Optional local dictation on Linux

Install the PipeWire utilities and CMake. Build the [whisper.cpp CLI](https://github.com/ggml-org/whisper.cpp) with static libraries, and download the multilingual `base-q5_1` model through its model script.

```bash
sudo apt install pipewire-bin cmake
git clone https://github.com/ggml-org/whisper.cpp.git
cd whisper.cpp
cmake -S . -B build -DBUILD_SHARED_LIBS=OFF -DWHISPER_BUILD_TESTS=OFF
cmake --build build --config Release --target whisper-cli
bash models/download-ggml-model.sh base-q5_1

voice_dir="$HOME/.local/share/kanri-install/voice"
install -d "$voice_dir"
install -m 755 build/bin/whisper-cli "$voice_dir/"
install -m 644 models/ggml-base-q5_1.bin "$voice_dir/"
```

Open **Settings → Connections → Local dictation**, check the setup, and try a short phrase in the board microphone. Dictation also works in Plan with AI and card comments. The Greece offline overview and downloaded map areas are stored separately from source code. On any installation, use **Map → Download area** while online to save an area.

## Verification

After building, open Brewlane and create a board, move a card, reopen the board, and verify that the move was saved. For Git history, link a test repository, select a merge commit, and check its changed files. For a direct API provider, use **Test connection** in Settings → Connections. Then use a sample board to verify a board microphone request, its reply, and the notification link.

## Data and backups

Brewlane saves boards locally. Use its Import/Export controls to back up boards or move them between installations. Local attachment, background, and Git repository paths refer to files on the original machine. Back up those files separately or relink them after moving the boards. Before copying the Linux data directory, close Brewlane so pending writes finish. On a standard Linux installation the directory is under `${XDG_DATA_HOME:-$HOME/.local/share}/tech.trobonox.kanri`.
