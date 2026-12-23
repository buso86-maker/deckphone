#!/bin/bash
# Instala ou atualiza o DeckPhone. Não pede senha de administrador e só mexe na sua pasta de usuário.
#   Programa:  ~/Library/Application Support/DeckPhone
#   App:       ~/Applications/DeckPhone.app
set -euo pipefail

NOME="DeckPhone"
REPO="buso86-maker/deckphone"
BASE="$HOME/Library/Application Support/$NOME"
APP="$HOME/Applications/$NOME.app"
NODE_SITE="https://nodejs.org/dist/latest-v24.x"

parar() { echo; echo "  $*" >&2; exit 1; }

principal() {
  [ "$(uname -s)" = Darwin ] || parar "O $NOME funciona só no macOS."
  local v; v=$(sw_vers -productVersion)
  local a=${v%%.*} r=${v#*.}; r=${r%%.*}; [ "$r" = "$v" ] && r=0
  if [ "$a" -lt 13 ] || { [ "$a" -eq 13 ] && [ "$r" -lt 5 ]; }; then parar "É preciso ter o macOS 13.5 ou mais novo. O seu é o $v."; fi

  TMP=$(mktemp -d); trap 'rm -rf "$TMP"' EXIT
  local origem; origem=$(cd "$(dirname "${BASH_SOURCE[0]:-/}")" 2>/dev/null && pwd || echo /)
  if [ ! -f "$origem/servidor.js" ] || [ ! -f "$origem/app/abrir" ]; then
    echo "  Baixando o ${NOME}…"
    curl -fsSL "https://github.com/$REPO/archive/refs/heads/main.tar.gz" -o "$TMP/programa.tar.gz" || parar "Não consegui baixar. Confira a internet e tente de novo."
    mkdir "$TMP/programa"; tar -xzf "$TMP/programa.tar.gz" -C "$TMP/programa" --strip-components 1
    origem="$TMP/programa"
  fi

  mkdir -p "$BASE" "$HOME/Applications"
  preparar_node

  echo "  Instalando…"
  # A pasta dados, com a sua senha e os seus botões, nunca é tocada.
  local f
  for f in publico extras licencas; do rm -rf "${BASE:?}/$f"; cp -R "$origem/$f" "$BASE/$f"; done
  for f in mac.js servicos.js medidas.js servidor.js iniciar.command desinstalar.sh GUIA.md LICENSE; do cp "$origem/$f" "$BASE/$f"; done
  chmod +x "$BASE/iniciar.command" "$BASE/desinstalar.sh"

  rm -rf "$APP"; mkdir -p "$APP/Contents/MacOS" "$APP/Contents/Resources"
  cp "$origem/app/Info.plist" "$APP/Contents/Info.plist"
  cp "$origem/app/abrir" "$APP/Contents/MacOS/abrir"; chmod +x "$APP/Contents/MacOS/abrir"
  cp "$origem/app/icone.icns" "$APP/Contents/Resources/icone.icns"

  echo
  echo "  Pronto! O $NOME está na pasta Aplicativos do seu usuário."
  if [ -z "${SEM_ABRIR:-}" ]; then
    echo "  Uma janela do Terminal vai abrir com o endereço e a senha para usar no celular."
    open "$APP" || echo "  Abra o $NOME em $APP"
  fi
}

node_serve() { [ -x "$1" ] && "$1" -e 'process.exit(Number(process.versions.node.split(".")[0]) >= 18 ? 0 : 1)' 2>/dev/null; }

# Usa o Node.js que já existe no Mac. Se não houver, baixa o oficial só para este programa.
preparar_node() {
  node_serve "$BASE/node/bin/node" && return
  if [ -z "${NODE_PROPRIO:-}" ]; then
    local n
    for n in "$(command -v node || true)" /opt/homebrew/bin/node /usr/local/bin/node; do node_serve "$n" && return; done
  fi
  local tipo=x64; [ "$(uname -m)" = arm64 ] && tipo=arm64
  [ "$tipo" = x64 ] && [ "$(sysctl -n hw.optional.arm64 2>/dev/null || echo 0)" = 1 ] && tipo=arm64
  echo "  Baixando o Node.js oficial…"
  curl -fsSL "$NODE_SITE/SHASUMS256.txt" -o "$TMP/somas.txt" || parar "Não consegui baixar o Node.js. Confira a internet e tente de novo."
  local linha; linha=$(grep -E "  node-v[0-9.]+-darwin-$tipo\.tar\.gz$" "$TMP/somas.txt" | head -1) || true
  [ -n "$linha" ] || parar "Não encontrei o Node.js para este Mac. Instale por https://nodejs.org e rode de novo."
  local arq=${linha##* }
  curl -fL --progress-bar "$NODE_SITE/$arq" -o "$TMP/$arq" || parar "O download do Node.js falhou. Tente de novo."
  (cd "$TMP" && echo "$linha" | shasum -a 256 -c - >/dev/null 2>&1) || parar "O Node.js baixado não confere com o original. Nada foi instalado."
  mkdir "$TMP/node"; tar -xzf "$TMP/$arq" -C "$TMP/node" --strip-components 1
  rm -rf "$BASE/node"; mkdir -p "$BASE/node/bin"; cp "$TMP/node/bin/node" "$BASE/node/bin/node"; cp "$TMP/node/LICENSE" "$BASE/node/LICENSE"
  node_serve "$BASE/node/bin/node" || parar "O Node.js não funcionou neste Mac. Instale por https://nodejs.org e rode de novo."
}

principal "$@"   # no fim do arquivo: se o download for cortado, nada roda pela metade
