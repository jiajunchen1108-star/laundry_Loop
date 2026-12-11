#!/bin/sh
# Copy the shared resident page into a self-contained WKWebView resource folder.
set -eu

root=$(CDPATH= cd -- "$(dirname -- "$0")/.." && pwd)
target="$root/.runtime/ios-preview/WebApp"
if [ "$#" -gt 0 ]; then target=$1; fi
case "$target" in
  /*/WebApp) ;;
  *) echo "Expected an absolute destination ending in /WebApp" >&2; exit 1 ;;
esac

staging=$(mktemp -d)
trap 'rm -rf "$staging"' EXIT
/usr/bin/rsync -r --exclude='.DS_Store' --exclude='/index.html' --exclude='/adapters/live-api.js' \
  "$root/web/" "$staging/"
mkdir -p "$staging/shared/i18n"
cp "$root/shared/constants.js" "$root/shared/pickupTiming.js" "$root/shared/pickupScore.js" "$staging/shared/"
cp "$root/shared/i18n/base.js" "$staging/shared/i18n/"

sed \
  -e 's/<html lang="zh-CN">/<html lang="zh-CN" data-access="browser" data-iphone-app data-offline-demo>/' \
  -e '/<meta name="theme-color"/a\
  <meta http-equiv="Content-Security-Policy" content="default-src '"'"'none'"'"'; script-src '"'"'self'"'"' file:; style-src '"'"'self'"'"' file: '"'"'unsafe-inline'"'"'; img-src '"'"'self'"'"' file: data:; connect-src '"'"'none'"'"'; base-uri '"'"'none'"'"'; form-action '"'"'none'"'"'">
' \
  -e '/href="styles\/room-navigation.css"/a\
  <link rel="stylesheet" href="styles/ios-offline.css">
' \
  -e 's|adapters/live-api.js|adapters/ios-offline-api.js|' \
  -e '/src="views\/screens.js"/a\
  <script defer src="adapters/ios-offline-controls.js"></script>
' \
  "$root/web/index.html" > "$staging/index.html"

mkdir -p "$target"
/usr/bin/rsync -rc --delete "$staging/" "$target/"
