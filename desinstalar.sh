#!/bin/bash
# Remove o DeckPhone deste Mac, inclusive a senha, os botões e as configurações.
set -euo pipefail
NOME="DeckPhone"
echo "  Isto apaga o $NOME e as suas configurações deste Mac."
if [ "${1:-}" != --sim ]; then
  printf '  Digite SIM para continuar: '; read -r r < /dev/tty
  [ "$r" = SIM ] || { echo "  Nada foi apagado."; exit 0; }
fi
pkill -f "$HOME/Library/Application Support/$NOME/servidor.js" 2>/dev/null || true
rm -f "$HOME/Library/LaunchAgents/local.deckphone.plist"
rm -rf "$HOME/Applications/$NOME.app" "$HOME/Library/Application Support/$NOME"
echo "  Removido. Se quiser, tire também as permissões do Terminal em Ajustes > Privacidade e Segurança."
