set -eu
ESBUILD="${ESBUILD:-./local/node_modules/.bin/esbuild}"
if [ ! -x "$ESBUILD" ]; then
  ESBUILD=esbuild
fi
NODE_PATH="$PWD/local/node_modules" "$ESBUILD" local/main.jsx --bundle --minify --outfile=local/app.js
