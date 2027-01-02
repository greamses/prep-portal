#!/bin/bash
# Copies the street into a website folder: tools/to-site.sh <folder>, served at /street/
set -e; cd "$(dirname "$0")/.."; D=$1; mkdir -p "$D"
for f in $(find index.html style.css phone.css main.js assets boutique toys park home beauty cars uni campus shared vendor -type f \( -name '*.js' -o -name '*.css' -o -name '*.html' -o -name '*.webp' -o -name '*.bin' -o -name '*.woff2' -o -name '*.mp3' \)); do mkdir -p "$D/$(dirname $f)"; cp $f "$D/$f"; done
# the light must match the buildings, so its address changes whenever it does
stamp() { h=$(sha256sum $1 | cut -c1-10); n=$(basename $1); sed -i "s#assets/$n'#assets/$n?v=$h'#" "$D/$2"; grep -q "$n?v=$h" "$D/$2"; }
stamp boutique/assets/junior.webp boutique/main.js; stamp boutique/assets/men.webp boutique/main.js; stamp boutique/assets/light.webp boutique/main.js; stamp boutique/assets/env.webp boutique/main.js; stamp boutique/assets/folds.bin boutique/main.js; stamp toys/assets/light.webp toys/main.js; stamp toys/assets/env.webp toys/main.js; stamp assets/street.webp shared/host.js; stamp park/assets/park.webp park/main.js; stamp home/assets/home.webp home/main.js; stamp home/assets/lamps.webp home/main.js; stamp beauty/assets/beauty.webp beauty/main.js; stamp cars/assets/cars.webp cars/main.js
# underwear stays out of the shop until the website knows that the visitor is an adult (HANDOVER.md)
sed -i 's#<html#<html data-grown="no"#' "$D/index.html"; grep -q 'data-grown="no"' "$D/index.html"
# addresses are taken from /street/ even when the page is opened without the last slash
sed -i 's#<meta charset="utf-8">#<meta charset="utf-8">\n<base href="/street/">#; s#"three":"./vendor#"three":"/street/vendor#; /name="claude:search"/s#name="claude:search"#name="description"#; s#<link rel="stylesheet" href="style.css"#<link rel="icon" type="image/png" sizes="32x32" href="/favicon-32.png">\n<link rel="stylesheet" href="style.css"#' "$D/index.html"
# people on the phone answer through Prep Portal's own chat, which needs its sign-in
sed -i 's#"three":"/street/vendor/three.module.min.js"#&,"firebase/app":"https://www.gstatic.com/firebasejs/12.13.0/firebase-app.js","firebase/auth":"https://www.gstatic.com/firebasejs/12.13.0/firebase-auth.js","firebase/firestore":"https://www.gstatic.com/firebasejs/12.13.0/firebase-firestore.js","firebase/storage":"https://www.gstatic.com/firebasejs/12.13.0/firebase-storage.js","firebase/database":"https://www.gstatic.com/firebasejs/12.13.0/firebase-database.js"#' "$D/index.html"; grep -q 'firebase/auth' "$D/index.html"
# while it is being tested, only the admin comes in: the game starts from the door and from nowhere else
cp tools/site/door.js "$D/door.js"; sed -i 's#<script type="module" src="main.js"></script>#<script type="module" src="/street/door.js"></script>#; s#<html data-grown="no"#<html data-grown="no" data-shut="yes"#; s#<meta charset="utf-8">#&\n<style>html[data-shut]{background:\#14110f}html[data-shut] body{visibility:hidden}</style>#' "$D/index.html"; grep -q 'street/door.js' "$D/index.html"; grep -q 'data-shut="yes"' "$D/index.html"; ! grep -q 'src="main.js"' "$D/index.html"
# nothing of the game is fetched before the door opens
sed -i 's#<link rel="modulepreload"#<link rel="later"#' "$D/index.html"; ! grep -q 'rel="modulepreload"' "$D/index.html"
