#!/bin/bash
# Dê dois cliques neste arquivo para ligar o DeckPhone.
cd "$(dirname "$0")" || exit 1
export PATH="$PWD/node/bin:/usr/local/bin:/opt/homebrew/bin:$HOME/.volta/bin:$PATH"
if ! command -v node >/dev/null && [ -s "$HOME/.nvm/nvm.sh" ]; then . "$HOME/.nvm/nvm.sh"; fi
if ! command -v node >/dev/null; then
  echo "Não encontrei o Node.js neste Mac. Instale a versão LTS em https://nodejs.org e tente de novo."
  exit 1
fi
export DECK_RELIGA=1
while true; do
  node "$PWD/servidor.js" "$@"
  saida=$?
  [ $saida -eq 75 ] || exit $saida   # 75 = o programa foi atualizado, liga de novo
  set --
done
