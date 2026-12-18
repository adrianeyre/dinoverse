#!/usr/bin/env bash
# Rebuilds every 3D-print STL in public/models/print/ from the AR GLBs (#85). Run from the repo root.
set -euo pipefail
B="blender -b --factory-startup -P scripts/models/blender/print/make_print.py --"
mkdir -p public/models/print
# Not in the list: baryonyx-life and suchomimus-life, whose AR files are open surfaces that
# remesh into a hollow skin. They are made from closed copies (scripts/models/README.md, batch A).
# name                 support  inflate_mm
while read -r name support inflate; do
  $B "public/models/ar/$name-ar.glb" "public/models/print/$name.stl" 150 0.6 60000 "$support" "$inflate"
done <<'LIST'
allosaurus-life        base   0
amargasaurus-life      base   0
ankylosaurus-life      base   0
brachiosaurus-life     base   0
brontosaurus-life      base   0
carnotaurus-fossil     base   0.5
carnotaurus-life       base   0
ceratosaurus-life      base   0
deinocheirus-life      base   0
deinonychus-life       base   0
dilophosaurus-life     base   0
diplodocus-life        base   0
euoplocephalus-life    base   0
gallimimus-life        base   0
iguanodon-life         base   0
maiasaura-life         base   0
minmi-life             base   0
pachycephalosaurus-life base   0
parasaurolophus-life   base   0
psittacosaurus-life    base   0
pteranodon-life        stand  0
spinosaurus-life       base   0
stegosaurus-life       base   0
styracosaurus-life     base   0
t-rex-fossil           base   0.5
t-rex-life             base   0
therizinosaurus-life   base   0
triceratops-life       base   0
utahraptor-life        base   0
velociraptor-life      base   0
LIST
# Regaliceratops: its open mouth leads into a hollow body, so close the holes first (batch C).
blender -b --factory-startup -P scripts/models/blender/batch-c/fill_holes.py -- \
  public/models/ar/regaliceratops-life-ar.glb /tmp/regaliceratops-print-src.glb
$B /tmp/regaliceratops-print-src.glb public/models/print/regaliceratops-life.stl 150 0.6 60000 base 0

# The hundred procedural Creatures (scripts/models/blender/procedural/): every one stands on a
# base, with a smaller 30k-triangle budget to keep the published size down.
# The 69 added in the 200-Creature expansion use 20k triangles to keep the site under its size budget.
SMALLER=" gnathovorax panphagia pisanosaurus pampadromaeus unaysaurus chindesaurus coloradisaurus \
  guaibasaurus procompsognathus ingentia daemonosaurus pantydraco dracovenator abrictosaurus \
  yunnanosaurus sarahsaurus glacialisaurus segisaurus seitaad emausaurus ohmdenosaurus \
  tazoudasaurus piatnitzkysaurus dubreuillosaurus duriavenator datousaurus afrovenator jobaria \
  atlasaurus xiaosaurus tuojiangosaurus barosaurus ornitholestes echinodon hypselospinus \
  barilium nqwebasaurus leinkupal cedarosaurus iguanacolossus falcarius beipiaosaurus \
  sinornithosaurus dilong fukuiraptor fukuisaurus kryptops eocarcharia altirhinus \
  kunbarrasaurus aquilops abydosaurus mapusaurus diamantinasaurus deltadromeus eolambia \
  skorpiovenator timurlengia unenlagia futalognkosaurus hungarosaurus aucasaurus lythronax \
  gryposaurus gorgosaurus daspletosaurus centrosaurus chasmosaurus tarbosaurus "
for spec in scripts/models/blender/procedural/specs/*.json; do
  id="$(basename "$spec" .json)"
  tris=30000
  case "$SMALLER" in *" $id "*) tris=20000 ;; esac
  $B "public/models/ar/$id-life-ar.glb" "public/models/print/$id-life.stl" 150 0.6 "$tris" base 0
done
