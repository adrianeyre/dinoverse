#!/usr/bin/env bash
# Builds every model file for one procedural Creature, from its spec, into public/:
#   models/<id>-life.glb, models/<id>-life-lod.glb, models/ar/<id>-life-ar.glb,
#   models/print/<id>-life.stl, images/creatures/<id>.svg
# and writes the Hotspot anchors to <work>/<id>-anchors.json.
#
# Usage (from the repo root): bash scripts/models/blender/procedural/build.sh <id> <work-dir> [lengthM]
# The length defaults to the spec's; pass the content log's length to override it.
set -euo pipefail
id=$1
work=$2
P="$(cd "$(dirname "$0")" && pwd)"
B=(blender -b --factory-startup -P)
GT=(npx --no-install @gltf-transform/cli)
mkdir -p "$work"
spec="$P/specs/$id.json"
if [ -n "${3:-}" ]; then
  python3 -c "import json,sys; s=json.load(open(sys.argv[1])); s['length']=float(sys.argv[2]); json.dump(s, open(sys.argv[3],'w'))" "$spec" "$3" "$work/$id-spec.json"
  spec="$work/$id-spec.json"
fi
L=$(python3 -c "import json,sys; print(json.load(open(sys.argv[1]))['length'])" "$spec")

# 1. Generate the painted high-poly solid, the side-on picture and the Hotspot anchors.
"${B[@]}" "$P/gen.py" -- "$spec" "$work/$id-hi.glb" --svg "$work/$id.svg" --anchors "$work/$id-anchors.json" > "$work/$id-gen.log" 2>&1
# 2. Bake the vertex colours and the skin bumps into a base-colour texture and a normal map.
"${B[@]}" "$P/../hero-dpp/bake_colours.py" -- "$work/$id-hi.glb" "$work/$id-master.glb" 60000 1024 > "$work/$id-bake.log" 2>&1
# 3. Variants: desktop, level of detail and AR.
"${B[@]}" "$P/../variant.py" -- "$work/$id-master.glb" "$work/v_${id}_full.glb" 60000 1024 0 "$L" > /dev/null 2>&1
"${B[@]}" "$P/../variant.py" -- "$work/$id-master.glb" "$work/v_${id}_lod.glb" 15000 512 0 "$L" > /dev/null 2>&1
"${B[@]}" "$P/../variant.py" -- "$work/$id-master.glb" "$work/v_${id}_ar.glb" 40000 1024 0 "$L" > /dev/null 2>&1
# 4. Compress (Meshopt + WebP for the web; no extensions and JPEG for AR).
"${GT[@]}" optimize "$work/v_${id}_full.glb" "$work/$id-life.glb" --compress meshopt --simplify false --texture-compress webp --texture-size 1024 > /dev/null
"${GT[@]}" optimize "$work/v_${id}_lod.glb" "$work/$id-life-lod.glb" --compress meshopt --simplify false --texture-compress webp --texture-size 512 > /dev/null
"${GT[@]}" optimize "$work/v_${id}_ar.glb" "$work/${id}_ar_tmp.glb" --compress false --simplify false --texture-compress auto --texture-size 1024 --sparse false > /dev/null
"${GT[@]}" jpeg "$work/${id}_ar_tmp.glb" "$work/$id-life-ar.glb" --quality 80 --formats '*' > /dev/null
# 5. Print file: one watertight solid, 150 mm long, on a thin base.
"${B[@]}" "$P/../print/make_print.py" -- "$work/$id-life-ar.glb" "$work/$id-life.stl" 150 0.6 30000 base 0 > "$work/$id-print.log" 2>&1
grep -q "non_manifold 0" "$work/$id-print.log" || { echo "✖ $id print file is not manifold"; exit 1; }
# 6. Copy into the repo.
cp "$work/$id-life.glb" "$work/$id-life-lod.glb" public/models/
cp "$work/$id-life-ar.glb" public/models/ar/
cp "$work/$id-life.stl" public/models/print/
cp "$work/$id.svg" public/images/creatures/
printf '✔ %s  life %s  lod %s  ar %s  stl %s\n' "$id" \
  "$(du -k public/models/$id-life.glb | cut -f1)K" "$(du -k public/models/$id-life-lod.glb | cut -f1)K" \
  "$(du -k public/models/ar/$id-life-ar.glb | cut -f1)K" "$(du -k public/models/print/$id-life.stl | cut -f1)K"
