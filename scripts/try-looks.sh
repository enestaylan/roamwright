cd "$(dirname "$0")/.."
echo "== 1"
node scripts/try-bird.mjs examples/istanbul-today/index.html scripts/legsn.json --cell=800x450 --out=stills/1
echo "== 2"
node scripts/try-bird.mjs examples/bilkent/index.html scripts/legsc.json --cell=800x450 --out=stills/2
