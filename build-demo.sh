#!/bin/sh
# Construit la démo (public/demo/) à partir de l'appli : même interface, faux Firebase en mémoire.
set -e
cd "$(dirname "$0")"
mkdir -p public/demo
sed -E "s#https://www\.gstatic\.com/firebasejs/[0-9.]+/firebase-(app|auth|firestore)\.js#./fake-firebase.js#g" public/app.js > public/demo/app.js
cp demo-src/fake-firebase.js public/demo/fake-firebase.js
sed -e 's|href="/styles.css">|href="/styles.css">\n<style>.demo-bar{position:sticky;top:0;z-index:5;background:var(--soleil);color:var(--on-accent);font:700 13px/18px var(--font);text-align:center;padding:7px 12px}.demo-bar a{color:inherit}#app{height:calc(100dvh - 32px)}</style>|' \
    -e 's#<title>Escale</title>#<title>Escale — démo</title>#' \
    -e 's#<body>#<body>\n<div class="demo-bar">Démo, données fictives · <a href="/app/">Vraie appli</a></div>#' \
    -e 's#src="/app.js"#src="/demo/app.js"#' public/app/index.html > public/demo/index.html
grep -c "fake-firebase" public/demo/app.js
