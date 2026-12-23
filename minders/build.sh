#!/bin/sh
# Gera dist/index.html com CSS e JS embutidos — versão de arquivo único
# usada para publicar o Artifact (arquivos relativos não são servidos lá).
# Uso: sh build.sh
set -e
cd "$(dirname "$0")"
mkdir -p dist
awk '
  /<link rel="stylesheet" href="styles.css">/ {
    print "<style>"
    while ((getline line < "styles.css") > 0) print line
    close("styles.css")
    print "</style>"
    next
  }
  /<script src="app.js">/ {
    print "<script>"
    while ((getline line < "app.js") > 0) print line
    close("app.js")
    print "</script>"
    next
  }
  { print }
' index.html > dist/index.html
echo "dist/index.html gerado ($(wc -l < dist/index.html) linhas)"
