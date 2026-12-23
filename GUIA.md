# Guia do DeckPhone

Para instalar, veja o [README](README.md).

## Ligar
Abra o app **DeckPhone**, na pasta Aplicativos do seu usuário (no Finder, Command + Shift + H e depois Aplicativos). Se estiver desligado, ele liga; se já estiver ligado, abre o editor.

A janela do Terminal mostra o endereço. Na primeira vez, mostra também uma senha sorteada, que você pode trocar no editor. Deixe a janela aberta, minimizada se quiser; Control + C desliga.

Se o macOS perguntar se o `node` pode aceitar conexões de entrada, clique em **Permitir**.

## Ligar junto com o Mac
Quando você entra na sua conta, o Terminal abre e o DeckPhone liga sozinho. Para mudar isso, desmarque **Ligar junto com o Mac** no editor.

## Abrir no celular
1. Conecte o celular ao mesmo Wi-Fi do Mac.
2. Abra o endereço no navegador e digite a senha.
3. iPhone: Compartilhar > Adicionar à Tela de Início. Abra pelo ícone para ter tela cheia.
   Android: toque no botão de tela cheia, no canto de baixo.

## Abas
As abas ficam numa barra embaixo, escondida para a tela inteira ser da aba. Ela aparece ao tocar num lugar vazio ou no traço de baixo, e some sozinha. Passe o dedo por cima dos ícones e solte no que quiser abrir. No editor você escolhe entre a barra parecida com a do Mac ou com a do Windows, e se ela se esconde.

- **Início:** relógio, clima, timer, próximo evento, o que está tocando e desempenho. Você escolhe e organiza os blocos no editor. O bloco "Tocando agora" mostra o YouTube do navegador ou qualquer app de som, com pausa.
- **Controles:** microfone, som, volume, captura de tela (salva na Mesa), Terminal, Downloads, bloquear e acordar o Mac. Acordar acende a tela; se o Mac estiver bloqueado, a senha continua sendo digitada nele, e se ele estiver em repouso total o celular não o alcança. No editor dá para adicionar música (tocar, próxima, anterior), brilho, Mission Control, mostrar a Mesa, Spotlight, apagar a tela e Ajustes, mudar a ordem e tirar os que não usar. Brilho e Spotlight pedem a permissão de Acessibilidade para o Terminal.
- **Agenda:** calendário do mês e, ao lado, os compromissos do dia escolhido e os próximos. Para conectar, toque em Conectar e escolha Google ou Apple: o Mac abre a tela de entrada da conta. Também aceita links .ics.
- **Timer:** rodas de horas, minutos e segundos, como no iPhone, e atalhos com tempos prontos. Quando acaba, o Mac toca um som e o celular mostra um aviso em qualquer aba.
- **IA:** oculta. Se quiser de volta, ligue no editor, em Abas ocultas. Mostra os tokens usados no Codex e no Claude Code. Só números, nomes de modelo e horários são lidos, nunca as conversas.
- **Internet:** atraso, quedas, uso agora, faixa do Wi-Fi e teste de velocidade.
- **Cotação:** um painel de mercado, com a tabela de todas as cotações e o gráfico do dia da que você tocar. Tem dólar, euro, bitcoin, Ibovespa, EWZ (o fundo negociado em Nova York que acompanha ações brasileiras, em dólar) e as principais bolsas do mundo (Nova York, Londres, Frankfurt, Paris, Tóquio, Hong Kong e Xangai), com a variação do dia. No editor, clique no Painel de mercado ou no bloco Cotações para escolher quais aparecem e em que ordem; se escolher mais do que cabem, o bloco troca de página sozinho. Os valores vêm do Yahoo Finance, com a AwesomeAPI de reserva para as moedas, e podem ter alguns minutos de atraso.
- **GitHub:** contribuições do ano. Vem oculta até você conectar um token no editor.
- **Desempenho:** processador em destaque, internet (quanto entra e sai agora) e memória em segundo e, em miniatura, núcleos, disco e bateria. Atualiza a cada segundo. Toque num bloco para abrir a janela dele: quem está usando a memória, o processador, os núcleos, a internet, a energia ou o espaço em disco, com uma frase dizendo o que está acontecendo e um botão para fechar o app.
- **Aplicativos:** os botões que abrem apps e sites. Você pode criar outras abas como esta no editor.
- **Abertos:** os apps abertos no Mac. Toque no nome para trazer à frente, em Minimizar para tirar da tela ou em Fechar (pede confirmação). Minimizar esconde todas as janelas do app, como Command + H. Se houver algo não salvo, o próprio app pergunta no Mac. O Finder e o app que roda o servidor não podem ser fechados por aqui.
- **Trocar de tela:** deslize o dedo para os lados, como na Tela de Início do celular, ou use a barra das abas. Na aba Acesso, deslizar só troca de tela quando a imagem não está ampliada nem com o controle ligado.
- **Acesso:** a tela do Mac ocupa a aba toda. Um toque mostra a barra das abas e a central: trocar de tela, ampliar e controlar. Com dois dedos você amplia. Com o controle ligado, toque para clicar, dois toques para duplo clique e segure para o botão direito.

## Permissões do macOS para a aba Acesso
Em Ajustes > Privacidade e Segurança, ative o **Terminal** em:
- **Gravação de Tela**, para ver a imagem;
- **Acessibilidade**, para clicar pelo celular.

Depois feche o Terminal, abra de novo e ligue o DeckPhone. Essas permissões valem para tudo o que você rodar no Terminal.

## Desligar
O botão **Desligar**, no topo, oferece cinco opções: bloquear o Mac, sair deste celular, desligar só o DeckPhone, finalizar a sessão do Mac ou desligar o Mac. As três últimas pedem um segundo toque.

Na primeira vez que você abrir esse menu, o macOS pergunta se o Terminal pode controlar o System Events. Clique em **Permitir** no Mac. Dá para rever em Ajustes > Privacidade e Segurança > Automação.

Nas duas últimas, o DeckPhone se desliga antes, para o Terminal não perguntar se pode fechar, e o Mac sai direto, sem a janela de confirmação do macOS. Na primeira vez, o Mac pode pedir para o Terminal controlar o loginwindow: clique em **Permitir**. Se outro app tiver algo não salvo, ele ainda pergunta e segura a saída.

Depois de desligar ou finalizar a sessão, só dá para voltar pelo próprio Mac: ligar e entrar na sua conta.

## Fora de casa
1. Instale o Tailscale no Mac e no celular e entre com a mesma conta nos dois.
2. O endereço "Fora de casa" (começa com 100.) aparece no editor.
3. No celular, com o Tailscale ligado, abra esse endereço e use a mesma senha. O Tailscale criptografa a conexão.

O Mac precisa estar ligado, com a sessão aberta, na internet e com o DeckPhone rodando. Com o Mac na tomada, o DeckPhone evita que ele entre em repouso sozinho (a tela apaga e bloqueia normalmente); com a tampa fechada, só se houver monitor externo. Não abra portas no roteador.

## Editor
No Mac, abra http://localhost:4545/editor. Ele pede a senha toda vez que a página é recarregada. Nada muda no celular até você clicar em **Salvar** (ou Command + S).

- **Abas:** crie com Nova aba, arraste para mudar a ordem, clique para trocar nome e ícone, ocultar ou excluir. As abas prontas podem ser ocultadas, mas não excluídas. Cabem 12 abas visíveis; com mais de 6, a barra do celular rola.
- **Blocos:** Início, Desempenho, Agenda, Timer, IA, Internet, GitHub, Cotação, Abertos e Acesso são feitas de blocos. Clique no + ou em Adicionar bloco, arraste para mudar de lugar e clique num bloco para mudar o tamanho (pequeno, médio, alto ou grande) ou tirar. Quando a aba tem poucos blocos, eles esticam e ocupam a tela toda. Qualquer bloco pode ir em qualquer uma dessas abas. Voltar aos blocos originais desfaz tudo numa aba.
- **Números:** nos blocos Atalhos do timer, Timer rápido e Conversão do dólar, clique no bloco para escolher os valores.
- **Cores do deck:** colorido (padrão) ou um tom calmo, grafite com uma cor só: azul gelo, âmbar, verde musgo, vinho ou sem cor.
- **Abas novas:** crie uma de apps ou uma de blocos.
- **Agenda e GitHub:** clique na aba para ligar o Calendário do Mac, colar um link de agenda ou conectar o GitHub.
- **Botões:** clique no + para adicionar um app do Mac ou um site. Arraste para mudar de lugar, trocar de camada ou soltar em cima de outra aba. Cada aba tem até 3 camadas com 4 botões.
- **Ícones:** use o ícone original de qualquer app instalado, um da biblioteca ou uma imagem sua. Os originais podem ficar coloridos ou em preto e branco.

Embaixo ficam a cidade do clima, a senha e a opção de clicar no Mac pelo celular.

## Clima
A cidade vem da sua conexão de internet e pode sair uma vizinha; no editor você escolhe a certa. Os dados vêm do Open-Meteo e a localização do GeoJS (ou ipapi.co), que recebem o IP da sua rede. Atualiza a cada 10 minutos.

## Outras permissões e serviços
Na primeira vez, o macOS pergunta se o Terminal pode ver o Calendário e salvar a captura na Mesa. Clique em **Permitir**. Dá para rever em Ajustes > Privacidade e Segurança, em Calendários e em Arquivos e Pastas.

- **Internet:** com a aba ou o bloco em uso, o Mac faz uma conexão curta com 1.1.1.1 a cada 5 segundos para medir o atraso. O teste de velocidade usa o servidor da Cloudflare e gasta uns 60 MB; só roda quando você toca no botão.
- **Último celular:** `dados/ultimo-celular.json` guarda o modelo do navegador e o horário do último celular que carregou a página, para saber se ele já pegou a versão nova. Não sai deste Mac.
- **Links de agenda e token do GitHub** ficam em `dados/config.json`, que só a sua conta do Mac lê. Eles não vão para o celular.

## Segurança
- Senha de 8 a 64 caracteres, com letras e números. Ela fica guardada só de forma embaralhada (scrypt), então nem o arquivo de configuração a mostra. Depois de 5 erros, espera crescente de 30 s até 15 min. Trocar a senha desconecta todos os celulares.
- Só responde a aparelhos da mesma rede local ou do seu Tailscale. O editor só funciona no próprio Mac.
- O celular nunca envia comandos, só escolhas numeradas. O servidor usa apenas programas do macOS com scripts fixos (arquivos `mac.js`, `servicos.js` e `medidas.js`): `open`, `netstat`, `route`, `ps`, `afplay`, `vm_stat`, `pmset`, `osascript`, `screencapture`, `sips`, `sysctl`, `plutil`, `nscurl`, `top`, `nettop`, `iostat`, `ioreg`, `system_profiler`, `du`, `sysadminctl` (só para ler se a tela pede senha) e `caffeinate`.
- Clicar pelo celular vem desligado e só pode ser ligado no editor.
- **No Wi-Fi, a conexão é HTTP, sem criptografia.** Alguém na mesma rede pode conseguir ver a senha e a imagem da tela. Use só no Wi-Fi de casa.

## Sites que pedem confirmação para fechar
Alguns sites fazem o Chrome perguntar "Sair do site?" quando você fecha a janela pelo celular. A extensão opcional em `extras/extensao-chrome` tira esse aviso só nos sites em que você ligar. Para usar, abra `chrome://extensions`, ative o Modo do desenvolvedor, clique em Carregar sem compactação e escolha a pasta. Cuidado: nesses sites, o que não foi salvo se perde sem aviso.

## Problemas
- **Não abre no celular:** confira se é o mesmo Wi-Fi e se o Mac está acordado.
- **O endereço mudou:** o roteador pode trocar o IP. A janela sempre mostra o atual.
- **Esqueceu a senha:** desligue com Control + C e rode `bash "$HOME/Library/Application Support/DeckPhone/iniciar.command" --nova-senha`. O Terminal mostra uma senha nova.
- **Recomeçar do zero:** desligue e apague a pasta `~/Library/Application Support/DeckPhone/dados`.

Ícones, inspirações e licenças estão em [CREDITOS.md](CREDITOS.md).
