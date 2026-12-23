# DeckPhone

Transforme um celular velho num painel de atalhos para o seu Mac, pelo Wi-Fi. Não precisa instalar nada no celular: ele só abre uma página.

![Tela inicial no celular](imagens/inicio.png)

## Instalar

No Mac, abra o **Terminal**, cole esta linha e aperte Enter:

```bash
curl -fsSL https://raw.githubusercontent.com/buso86-maker/deckphone/main/instalar.sh | bash
```

Uma janela vai mostrar o **endereço** e a **senha**. Se o Mac perguntar se pode aceitar conexões, clique em **Permitir**.

No celular, conectado ao mesmo Wi-Fi:

1. Abra o endereço no navegador e digite a senha.
2. No iPhone, toque em **Compartilhar** e em **Adicionar à Tela de Início**, para abrir em tela cheia.

Pronto. Nas próximas vezes ele liga sozinho quando você entra no Mac. Para abrir o editor, ou ligar de novo, use o app **DeckPhone**, na pasta Aplicativos do seu usuário.

**Precisa de:** macOS 13.5 ou mais novo. No celular, iOS 15.4 ou um Android com o Chrome atualizado. Foi testado no uso diário com macOS 27 e um iPhone com iOS 15.8.

## O que ele faz

| Aba | Para que serve |
|---|---|
| **Início** | Relógio, clima, agenda, o que está tocando, cotações e o que mais você quiser |
| **Aplicativos** | Botões para abrir apps e sites |
| **Controles** | Microfone, volume, captura de tela, Downloads, bloquear e acordar o Mac |
| **Desempenho** | Processador, memória, internet, disco e bateria ao vivo; toque em cada um para ver os detalhes |
| **Agenda e Timer** | Calendário e eventos do Google e da Apple, e um timer que avisa no Mac e no celular |
| **Cotação** | Moedas, Bitcoin e bolsas num painel de mercado |
| **Abertos** | Trazer para a frente, esconder ou fechar os apps abertos |
| **Acesso** | Ver a tela do Mac e, se você permitir, clicar por ela |
| **Internet, GitHub e IA** | Conexão, contribuições e uso do Codex e do Claude Code |

![Desempenho](imagens/desempenho.png)

![Cotação](imagens/cotacao.png)

Tudo é editável no Mac: abas, botões, ícones, blocos, tamanhos, cores e a barra das abas, no estilo do Mac ou do Windows. No celular, deslize o dedo para trocar de tela.

![Editor](imagens/editor.png)

O [guia completo](GUIA.md) explica cada aba, as permissões do macOS e como usar fora de casa.

## Segurança

- Só responde a aparelhos da sua rede local, com senha, e trava depois de erros seguidos. O editor só abre no próprio Mac.
- O celular não envia comandos. Ele só escolhe entre ações prontas, e os programas que o Mac pode rodar são fixos.
- As suas configurações ficam só no seu Mac, na pasta `dados`.
- **No Wi-Fi a conexão é HTTP, sem criptografia.** Use só numa rede em que você confia e nunca abra portas no roteador.

Antes de colar qualquer comando no Terminal, vale ler o que ele faz. Este é o [instalar.sh](instalar.sh): ele não pede senha de administrador, usa o Node.js que você já tem ou baixa o oficial, e só mexe na sua pasta de usuário.

## Atualizar e remover

Para atualizar, rode a linha de instalação de novo. A senha e os botões continuam iguais.

Para remover:

```bash
bash ~/Library/Application\ Support/DeckPhone/desinstalar.sh
```

## Ajudar

Achou um problema ou teve uma ideia? Abra uma [issue](https://github.com/buso86-maker/deckphone/issues) com a versão do macOS, o modelo do celular e, se puder, um print sem dados pessoais. O código é Node.js puro, sem dependências: `servidor.js` (página, senha e configuração), `mac.js`, `servicos.js` e `medidas.js` (conversa com o macOS) e `publico/` (celular e editor).

*English: turns an old phone into a control panel for your Mac over Wi-Fi, with no phone app to install. The interface is in Brazilian Portuguese for now, and translations are welcome.*

## Licença

[MIT](LICENSE). Veja também os [créditos](CREDITOS.md). Projeto independente, sem ligação com a Elgato nem com o produto Stream Deck.
