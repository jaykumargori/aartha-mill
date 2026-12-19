set -eu
for path in ../src/*; do
  case "${path##*/}" in
    index.html|mill.js|mill.css) continue ;;
  esac
  cp -R "$path" src/
done
if [ -x ./node_modules/.bin/vite ]; then
  ./node_modules/.bin/vite build
elif [ -n "${VITE:-}" ]; then
  "$VITE" build
else
  echo "Install cloud dependencies with bun install before building." >&2
  exit 1
fi
