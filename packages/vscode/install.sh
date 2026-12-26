#!/usr/bin/env sh
# Installs the extension built in dist/ into the VS Code that edits this repository:
# in the dev container, its VS Code server, which needs no window open, as when the container starts;
# elsewhere, the `code` command.
# The same build again installs nothing: VS Code would ask to restart its extensions each time the container starts.
set -eu
cd "$(dirname "$0")"
vsix="$PWD/dist/learning.vsix"
sum=$(cat dist/extension.js node_modules/learning-step-typescript-plugin/index.js syntaxes/*.json step-language.json package.json | sha256sum | cut -d " " -f 1)
installed="$HOME/.cache/learning-vscode.sha256"
if [ "$(cat "$installed" 2>/dev/null)" = "$sum" ]; then
  exit 0
fi
server=$(ls -t "$HOME"/.vscode-server/bin/*/bin/code-server 2>/dev/null | head -n 1 || true)
if [ -n "$server" ]; then
  "$server" --install-extension "$vsix" --force
elif command -v code >/dev/null; then
  code --install-extension "$vsix" --force
else
  echo "VS Code is not installed here: install $vsix from VS Code's Extensions view (… > Install from VSIX)." >&2
  exit 1
fi
mkdir -p "$(dirname "$installed")"
echo "$sum" >"$installed"
