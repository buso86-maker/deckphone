export const el = (tag, classe, texto) => {
  const e = document.createElement(tag);
  if (classe) e.className = classe;
  if (texto != null) e.textContent = texto;
  return e;
};

let chave = ''; // chave do editor: some ao recarregar a página
export async function pedir(rota, corpo) {
  const extra = chave && rota.startsWith('/api/editor') ? { 'X-Editor': chave } : {};
  const r = await fetch(rota, corpo === undefined ? { headers: extra } : {
    method: 'POST', headers: { 'Content-Type': 'application/json', ...extra }, body: JSON.stringify(corpo),
  });
  const dados = await r.json().catch(() => ({ mensagem: 'Resposta inválida do Mac' }));
  if (dados.chave) chave = dados.chave;
  return { status: r.status, ...dados };
}

export const carregarIcones = async () => (await fetch('/icones.json')).json();

const NS = 'http://www.w3.org/2000/svg';
const desenho = (classe, caminhos, par) => {
  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  if (classe) svg.setAttribute('class', classe);
  svg.setAttribute('aria-hidden', 'true');
  for (const d of caminhos) {
    const p = document.createElementNS(NS, 'path');
    p.setAttribute('d', d);
    if (par) p.setAttribute('fill-rule', 'evenodd');
    svg.append(p);
  }
  return svg;
};

// Ícones das abas, em linha.
export const ICONES_ABA = {
  pulso: ['Gráfico', 'M3 13h4l3-8 4 14 3-6h4'], grade: ['Grade', 'M5 4h4v4H5zM15 4h4v4h-4zM5 16h4v4H5zM15 16h4v4h-4z'], janelas: ['Janelas', 'M8 8h13v12H8zM3 15V4h13'],
  laptop: ['Computador', 'M4 5h16v11H4zM2 20h20'], estrela: ['Estrela', 'M12 3l2.7 5.8 6.3.8-4.6 4.3 1.2 6.2L12 17l-5.6 3.1 1.2-6.2L3 9.6l6.3-.8z'], casa: ['Casa', 'M4 11l8-7 8 7v9h-5v-6H9v6H4z'],
  trabalho: ['Trabalho', 'M3 8h18v12H3zM8 8V4h8v4M3 13h18'], loja: ['Vendas', 'M3 4h3l2.5 11h10L21 7H7M9 20h.01M18 20h.01'], estudo: ['Estudos', 'M12 6C9 4 6 4 3 5v14c3-1 6-1 9 1 3-2 6-2 9-1V5c-3-1-6-1-9 1zM12 6v14'],
  musica: ['Música', 'M9 18V5l11-2v13M9 18a3 3 0 1 1-6 0 3 3 0 0 1 6 0zM20 16a3 3 0 1 1-6 0 3 3 0 0 1 6 0z'], video: ['Vídeo', 'M3 6h12v12H3zM15 10.5l6-3.5v10l-6-3.5'], jogo: ['Jogos', 'M7 7h10a5 5 0 0 1 0 10c-2 0-3-2-5-2s-3 2-5 2A5 5 0 0 1 7 7zM8 10v4M6 12h4M16 12h.01'],
  mundo: ['Internet', 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18'], codigo: ['Código', 'M8 7l-5 5 5 5M16 7l5 5-5 5M14 4l-4 16'], pasta: ['Pasta', 'M3 6h6l2 3h10v10H3z'],  agenda: ['Agenda', 'M4 6h16v14H4zM4 10h16M8 3v5M16 3v5'], relogio: ['Relógio', 'M12 4a8.5 8.5 0 1 0 0 17 8.5 8.5 0 0 0 0-17zM12 8v5l3 2M9 2h6'], ia: ['IA', 'M11 4l1.8 5.2L18 11l-5.2 1.8L11 18l-1.8-5.2L4 11l5.2-1.8zM18.5 15v6M15.5 18h6'], quadrados: ['Quadrados', 'M4 4h4v4H4zM10 4h4v4h-4zM16 4h4v4h-4zM4 10h4v4H4zM10 10h4v4h-4zM16 10h4v4h-4zM4 16h4v4H4zM10 16h4v4h-4z'],
  dolar: ['Dinheiro', 'M12 3v18M16.5 8c-.8-1.5-2.4-2.3-4.5-2.3-2.6 0-4.5 1.2-4.5 3.1 0 4.5 9 1.9 9 6.4 0 1.9-1.9 3.1-4.5 3.1-2.1 0-3.8-.8-4.6-2.4'], ajustes: ['Controles', 'M5 4v6M5 14v6M3 10h4M12 4v2M12 10v10M10 10h4M19 4v9M19 17v3M17 13h4'], mensagem: ['Conversa', 'M4 5h16v11H11l-5 4v-4H4z'],
};
// Cor de cada ícone na barra das abas.
export const COR_ABA = { casa: '#64a8ff', pulso: '#30d158', grade: '#0a84ff', janelas: '#7d7aff', laptop: '#bf5af2', estrela: '#ffd60a', trabalho: '#ac8e68', loja: '#ff9f0a', estudo: '#ff9f0a', musica: '#ff375f', video: '#bf5af2', jogo: '#30d158', mundo: '#64d2ff', codigo: '#30d158', pasta: '#0a84ff', agenda: '#ff453a', relogio: '#ff9f0a', ia: '#bf5af2', quadrados: '#30d158', dolar: '#ffa62b', ajustes: '#d1d1d6', mensagem: '#30d158' };
export const iconeAba = (id) => desenho('', [(ICONES_ABA[id] || ICONES_ABA.grade)[1]]);

// Blocos: nome, tamanhos aceitos (o primeiro é o sugerido), grupo no editor e ícone no editor.
export const BLOCOS = {
  relogio: ['Relógio', 'MPAG', 'Geral', 'relogio'], clima: ['Clima', 'PMAG', 'Geral', 'estrela'], musica: ['Tocando agora', 'MPAG', 'Geral', 'musica'], som: ['Volume', 'MPAG', 'Geral', 'musica'],
  desempenho: ['Resumo do Mac', 'MPAG', 'Mac', 'pulso'], cpu: ['Processador', 'GPMA', 'Mac', 'pulso'], memoria: ['Memória', 'PMAG', 'Mac', 'pulso'], nucleos: ['Núcleos', 'PMAG', 'Mac', 'quadrados'], disco: ['Disco', 'PMAG', 'Mac', 'pasta'], bateria: ['Bateria', 'PMAG', 'Mac', 'estrela'], processos: ['Apps que mais usam', 'MPAG', 'Mac', 'janelas'], ligado: ['Tempo ligado', 'PMAG', 'Mac', 'laptop'],
  rede: ['Velocidade em uso', 'GPMA', 'Internet', 'mundo'], internet: ['Atraso agora', 'PMAG', 'Internet', 'mundo'], conexao: ['Conexão', 'MPAG', 'Internet', 'mundo'], atraso: ['Gráfico do atraso', 'GPMA', 'Internet', 'pulso'], velocidade: ['Teste de velocidade', 'APMG', 'Internet', 'mundo'],
  calendario: ['Calendário', 'GPMA', 'Agenda e timer', 'agenda'], agenda: ['Próximo evento', 'MPAG', 'Agenda e timer', 'agenda'], agendatoda: ['Compromissos', 'GPMA', 'Agenda e timer', 'agenda'], timer: ['Timer rápido', 'PMAG', 'Agenda e timer', 'relogio'], timeranel: ['Timer', 'GPMA', 'Agenda e timer', 'relogio'], minutos: ['Atalhos do timer', 'GPMA', 'Agenda e timer', 'quadrados'],
  mercado: ['Painel de mercado', 'GPMA', 'Cotação', 'dolar'], cotacoes: ['Cotações', 'MPAG', 'Cotação', 'dolar'], dolar: ['Dólar', 'MPAG', 'Cotação', 'dolar'], dolardia: ['Máxima e mínima', 'MPAG', 'Cotação', 'dolar'], dolarmes: ['Gráfico do dólar', 'GPMA', 'Cotação', 'pulso'], dolarcontas: ['Conversão do dólar', 'GPMA', 'Cotação', 'dolar'],
  abertos: ['Apps abertos', 'GPMA', 'Apps e tela', 'janelas'], tela: ['Tela do Mac', 'GPMA', 'Apps e tela', 'laptop'],
  github: ['Contribuições', 'MPAG', 'GitHub', 'quadrados'], gitano: ['Ano no GitHub', 'MPAG', 'GitHub', 'quadrados'], gitfatos: ['Números do GitHub', 'GPMA', 'GitHub', 'quadrados'], gitrepos: ['Repositórios', 'GPMA', 'GitHub', 'codigo'],
  ia: ['Uso de IA', 'MPAG', 'IA', 'ia'], iahoje: ['IA hoje', 'MPAG', 'IA', 'ia'], ialimites: ['Limites da IA', 'MPAG', 'IA', 'ia'], iasemana: ['Semana da IA', 'GPMA', 'IA', 'pulso'], iamodelos: ['Modelos de IA', 'GPMA', 'IA', 'ia'],
};
// Blocos com números que a pessoa escolhe: rótulo, valores de fábrica, quantos cabem e o maior valor.
// Cotações que dá para escolher, na ordem de fábrica, e quantas cabem em cada tamanho de bloco.
export const COTACOES = { usd: 'Dólar', eur: 'Euro', btc: 'Bitcoin', ibov: 'Ibovespa', ewz: 'EWZ (Brasil em dólar)', sp500: 'S&P 500', nasdaq: 'Nasdaq', dow: 'Dow Jones', ftse: 'FTSE 100 (Londres)', dax: 'DAX (Frankfurt)', cac: 'CAC 40 (Paris)', stoxx: 'Euro Stoxx 50', nikkei: 'Nikkei 225 (Tóquio)', hangseng: 'Hang Seng (Hong Kong)', xangai: 'Xangai (China)' };
export const COTACOES_FABRICA = ['usd', 'eur', 'btc', 'ibov', 'ewz', 'sp500', 'nasdaq', 'dow', 'ftse', 'dax', 'cac', 'stoxx', 'nikkei', 'hangseng', 'xangai'];
export const SIGLAS = { usd: 'USD', eur: 'EUR', btc: 'BTC', ibov: 'IBOV', ewz: 'EWZ', sp500: 'SPX', nasdaq: 'IXIC', dow: 'DJI', ftse: 'FTSE', dax: 'DAX', cac: 'CAC', stoxx: 'SX5E', nikkei: 'N225', hangseng: 'HSI', xangai: 'SSE' };
export const CABEM = { P: 1, M: 2, A: 2, G: 6 };
export const NUMEROS = { timer: ['Minutos do botão', [25], 1, 600], minutos: ['Minutos', [1, 5, 10, 15, 25, 45], 8, 600], dolarcontas: ['Valores em dólar', [10, 50, 100, 500], 6, 1e6] };
export const TAMANHOS = { P: 'Pequeno', M: 'Médio', A: 'Alto', G: 'Grande' };
export const CELULAS = { P: 1, M: 2, A: 2, G: 4 };
const DEITADO = { P: [1, 1], M: [2, 1], A: [1, 2], G: [2, 2] }, EM_PE = DEITADO;
// Aba Controles: nome e desenho (os de micro e mudo têm um segundo, para quando estão desligados).
export const CONTROLES = {
  micro: ['Microfone', 'M11.9998 1C14.7612 1 16.9998 3.23858 16.9998 6V10C16.9998 12.7614 14.7612 15 11.9998 15C9.23833 15 6.99976 12.7614 6.99976 10V6C6.99976 3.23858 9.23833 1 11.9998 1ZM3.05469 11H5.07065C5.55588 14.3923 8.47329 17 11.9998 17C15.5262 17 18.4436 14.3923 18.9289 11H20.9448C20.4837 15.1716 17.1714 18.4839 12.9998 18.9451V23H10.9998V18.9451C6.82814 18.4839 3.51584 15.1716 3.05469 11Z', 'M16.4249 17.839C15.3929 18.4228 14.2341 18.8087 13.0002 18.9451V23H11.0002V18.9451C6.82854 18.4839 3.51623 15.1716 3.05509 11H5.07105C5.55627 14.3923 8.47368 17 12.0002 17C13.0503 17 14.0464 16.7688 14.9404 16.3544L13.3902 14.8042C12.9489 14.9317 12.4825 15 12.0002 15C9.23873 15 7.00016 12.7614 7.00016 10V8.41421L1.39355 2.80761L2.80777 1.3934L22.6068 21.1924L21.1925 22.6066L16.4249 17.839ZM19.3747 15.1604L17.9323 13.7179C18.4407 12.9084 18.788 11.9874 18.9293 11H20.9452C20.7754 12.5366 20.2187 13.9565 19.3747 15.1604ZM16.4658 12.2514L7.68575 3.47139C8.55427 1.99268 10.1613 1 12.0002 1C14.7616 1 17.0002 3.23858 17.0002 6V10C17.0002 10.8099 16.8076 11.5748 16.4658 12.2514Z'],
  mudo: ['Som', 'M2 16.0001H5.88889L11.1834 20.3319C11.2727 20.405 11.3846 20.4449 11.5 20.4449C11.7761 20.4449 12 20.2211 12 19.9449V4.05519C12 3.93977 11.9601 3.8279 11.887 3.73857C11.7121 3.52485 11.3971 3.49335 11.1834 3.66821L5.88889 8.00007H2C1.44772 8.00007 1 8.44778 1 9.00007V15.0001C1 15.5524 1.44772 16.0001 2 16.0001ZM23 12C23 15.292 21.5539 18.2463 19.2622 20.2622L17.8445 18.8444C19.7758 17.1937 21 14.7398 21 12C21 9.26016 19.7758 6.80629 17.8445 5.15557L19.2622 3.73779C21.5539 5.75368 23 8.70795 23 12ZM18 12C18 10.0883 17.106 8.38548 15.7133 7.28673L14.2842 8.71584C15.3213 9.43855 16 10.64 16 12C16 13.36 15.3213 14.5614 14.2842 15.2841L15.7133 16.7132C17.106 15.6145 18 13.9116 18 12Z', 'M5.88889 16.0001H2C1.44772 16.0001 1 15.5524 1 15.0001V9.00007C1 8.44778 1.44772 8.00007 2 8.00007H5.88889L11.1834 3.66821C11.3971 3.49335 11.7121 3.52485 11.887 3.73857C11.9601 3.8279 12 3.93977 12 4.05519V19.9449C12 20.2211 11.7761 20.4449 11.5 20.4449C11.3846 20.4449 11.2727 20.405 11.1834 20.3319L5.88889 16.0001ZM20.4142 12.0001L23.9497 15.5356L22.5355 16.9498L19 13.4143L15.4645 16.9498L14.0503 15.5356L17.5858 12.0001L14.0503 8.46454L15.4645 7.05032L19 10.5859L22.5355 7.05032L23.9497 8.46454L20.4142 12.0001Z'],
  menos: ['Volume −', 'M8.88889 16.0001H5C4.44772 16.0001 4 15.5524 4 15.0001V9.00007C4 8.44778 4.44772 8.00007 5 8.00007H8.88889L14.1834 3.66821C14.3971 3.49335 14.7121 3.52485 14.887 3.73857C14.9601 3.8279 15 3.93977 15 4.05519V19.9449C15 20.2211 14.7761 20.4449 14.5 20.4449C14.3846 20.4449 14.2727 20.405 14.1834 20.3319L8.88889 16.0001ZM18.8631 16.5911L17.4411 15.1691C18.3892 14.4376 19 13.2902 19 12.0001C19 10.5697 18.2493 9.31476 17.1203 8.60766L18.5589 7.16906C20.0396 8.26166 21 10.0187 21 12.0001C21 13.8422 20.1698 15.4905 18.8631 16.5911Z'],
  mais: ['Volume +', 'M2 16.0001H5.88889L11.1834 20.3319C11.2727 20.405 11.3846 20.4449 11.5 20.4449C11.7761 20.4449 12 20.2211 12 19.9449V4.05519C12 3.93977 11.9601 3.8279 11.887 3.73857C11.7121 3.52485 11.3971 3.49335 11.1834 3.66821L5.88889 8.00007H2C1.44772 8.00007 1 8.44778 1 9.00007V15.0001C1 15.5524 1.44772 16.0001 2 16.0001ZM23 12C23 15.292 21.5539 18.2463 19.2622 20.2622L17.8445 18.8444C19.7758 17.1937 21 14.7398 21 12C21 9.26016 19.7758 6.80629 17.8445 5.15557L19.2622 3.73779C21.5539 5.75368 23 8.70795 23 12ZM18 12C18 10.0883 17.106 8.38548 15.7133 7.28673L14.2842 8.71584C15.3213 9.43855 16 10.64 16 12C16 13.36 15.3213 14.5614 14.2842 15.2841L15.7133 16.7132C17.106 15.6145 18 13.9116 18 12Z'],
  captura: ['Captura', 'M3 3H5V5H3V3ZM7 3H9V5H7V3ZM11 3H13V5H11V3ZM15 3H17V5H15V3ZM19 3H21V5H19V3ZM19 7H21V9H19V7ZM3 19H5V21H3V19ZM3 15H5V17H3V15ZM3 11H5V13H3V11ZM3 7H5V9H3V7ZM10.6667 11L11.7031 9.4453C11.8886 9.1671 12.2008 9 12.5352 9H15.4648C15.7992 9 16.1114 9.1671 16.2969 9.4453L17.3333 11H20C20.5523 11 21 11.4477 21 12V20C21 20.5523 20.5523 21 20 21H8C7.44772 21 7 20.5523 7 20V12C7 11.4477 7.44772 11 8 11H10.6667ZM9 19H19V13H16.263L14.9296 11H13.0704L11.737 13H9V19ZM14 18C12.8954 18 12 17.1046 12 16C12 14.8954 12.8954 14 14 14C15.1046 14 16 14.8954 16 16C16 17.1046 15.1046 18 14 18Z'],
  terminal: ['Terminal', 'M3 3H21C21.5523 3 22 3.44772 22 4V20C22 20.5523 21.5523 21 21 21H3C2.44772 21 2 20.5523 2 20V4C2 3.44772 2.44772 3 3 3ZM12 15V17H18V15H12ZM8.41421 12L5.58579 14.8284L7 16.2426L11.2426 12L7 7.75736L5.58579 9.17157L8.41421 12Z'],
  downloads: ['Downloads', 'M12.4142 5H21C21.5523 5 22 5.44772 22 6V20C22 20.5523 21.5523 21 21 21H3C2.44772 21 2 20.5523 2 20V4C2 3.44772 2.44772 3 3 3H10.4142L12.4142 5ZM13 13V9H11V13H8L12 17L16 13H13Z'],
  bloquear: ['Bloquear', 'M19 10H20C20.5523 10 21 10.4477 21 11V21C21 21.5523 20.5523 22 20 22H4C3.44772 22 3 21.5523 3 21V11C3 10.4477 3.44772 10 4 10H5V9C5 5.13401 8.13401 2 12 2C15.866 2 19 5.13401 19 9V10ZM17 10V9C17 6.23858 14.7614 4 12 4C9.23858 4 7 6.23858 7 9V10H17ZM11 14V18H13V14H11Z'],
  tocar: ['Tocar ou pausar', 'M3 5v14l9-7zM14 5h3v14h-3zM19.5 5h3v14h-3z'],
  anterior: ['Anterior', 'M19 5v14L9 12zM5 5h2.5v14H5z'],
  proxima: ['Próxima', 'M5 5v14l10-7zM16.5 5H19v14h-2.5z'],
  brilhomenos: ['Brilho −', 'M12 8a4 4 0 1 1 0 8 4 4 0 0 1 0-8zM11 3h2v2.5h-2zM11 18.5h2V21h-2zM3 11h2.5v2H3zM18.5 11H21v2h-2.5z'],
  brilhomais: ['Brilho +', 'M12 7a5 5 0 1 1 0 10 5 5 0 0 1 0-10zM11 1h2v3h-2zM11 20h2v3h-2zM1 11h3v2H1zM20 11h3v2h-3zM4.2 5.6l1.4-1.4 2.1 2.1-1.4 1.4zM16.3 17.7l1.4-1.4 2.1 2.1-1.4 1.4zM16.3 6.3l2.1-2.1 1.4 1.4-2.1 2.1zM4.2 18.4l2.1-2.1 1.4 1.4-2.1 2.1z'],
  missao: ['Mission Control', 'M2 4h9v7H2zM13 4h9v7h-9zM2 13h9v7H2zM13 13h9v7h-9z'],
  mesa: ['Mostrar a Mesa', 'M2 4h20v13H2zM4 6v9h16V6zM8 19h8v2H8z'],
  spotlight: ['Spotlight', 'M10 3a7 7 0 1 1 0 14 7 7 0 1 1 0-14zM10 5a5 5 0 1 0 0 10 5 5 0 1 0 0-10zM14.6 16l1.4-1.4 5.7 5.7-1.4 1.4z'],
  acordar: ['Acordar o Mac', 'M12 7a5 5 0 1 1 0 10 5 5 0 0 1 0-10zM11 1h2v3.5h-2zM11 19.5h2V23h-2zM1 11h3.5v2H1zM19.5 11H23v2h-3.5zM3.5 4.9l1.4-1.4 2.5 2.5L6 7.4zM16.6 18l1.4-1.4 2.5 2.5-1.4 1.4zM16.6 6l2.5-2.5 1.4 1.4L18 7.4zM3.5 19.1L6 16.6 7.4 18l-2.5 2.5z'],
  apagar: ['Apagar a tela', 'M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5z'],
  ajustes: ['Ajustes', 'M5 3h2v6h2v2H3V9h2zM5 13h2v8H5zM11 3h2v12h2v2H9v-2h2zM11 19h2v2h-2zM17 3h2v4h2v2h-6V7h2zM17 11h2v10h-2z'],
};
// Cor de cada controle, no tom do deck.
export const COR_CONTROLE = { micro: '#ff9f0a', mudo: '#ff375f', menos: '#64d2ff', mais: '#0a84ff', captura: '#bf5af2', terminal: '#30d158', downloads: '#0a84ff', bloquear: '#ff453a', tocar: '#ff375f', anterior: '#ff6482', proxima: '#ff6482', brilhomenos: '#ffd60a', brilhomais: '#ffd60a', missao: '#5e5ce6', mesa: '#64d2ff', spotlight: '#0a84ff', apagar: '#5e5ce6', acordar: '#ffd60a', ajustes: '#98989d' };
export function criarControle(id) {
  const t = el('button', 'tecla controle colorida'), vidro = el('span', 'vidro'), azulejo = el('span', 'azulejo');
  t.type = 'button'; t.dataset.controle = id; t.style.setProperty('--tom', COR_CONTROLE[id] || '#0a84ff');
  azulejo.append(desenho('icone', [CONTROLES[id][1]]));
  vidro.append(el('span', 'onda'), azulejo, el('span', 'nome', CONTROLES[id][0]), el('small'));
  t.append(el('span', 'luz'), vidro);
  return t;
}
export const trocarDesenho = (t, d) => t.querySelector('.icone path').setAttribute('d', d);
// Encaixa os blocos numa grade, na ordem, sempre no primeiro espaço livre. Devolve null se algum não couber.
export function encaixar(blocos, colunas = 4) {
  const MEDIDA = colunas === 2 ? EM_PE : DEITADO, linhas = colunas === 2 ? 24 : 3, cheio = Array.from({ length: linhas }, () => Array(colunas).fill(false)), r = [];
  for (const b of blocos) {
    const [l, a] = MEDIDA[b.tam];
    let achou = null;
    for (let y = 0; y + a <= linhas && !achou; y++) for (let x = 0; x + l <= colunas && !achou; x++) {
      let livre = true;
      for (let j = y; j < y + a; j++) for (let i = x; i < x + l; i++) if (cheio[j][i]) livre = false;
      if (livre) achou = [x, y];
    }
    if (!achou) return null;
    for (let j = achou[1]; j < achou[1] + a; j++) for (let i = achou[0]; i < achou[0] + l; i++) cheio[j][i] = true;
    r.push({ x: achou[0], y: achou[1], l, a });
  }
  return r;
}

export const letra = (nome) => el('i', 'letra', (nome || '?').trim()[0]?.toUpperCase() || '?');
// estilo: "branco" (silhueta), "cor" (original) ou "cinza" (preto e branco)
export function desenharIcone(id, biblioteca, estilo = 'branco', nome = '') {
  if (!/^(arquivo|app):/.test(id)) return desenho('icone', biblioteca[id]?.d || [], biblioteca[id]?.par);
  const doApp = id.startsWith('app:');
  const img = el('img', `icone ${estilo}${doApp ? ' do-app' : ''}`);
  img.src = doApp ? `/icones-app/${id.slice(4)}.png` : `/icones/${id.slice(8)}`;
  img.alt = '';
  img.draggable = false;
  img.onerror = () => img.replaceWith(letra(nome));
  return img;
}

// Cor de cada ícone da biblioteca (a do app, quando ele tem uma); o resto ganha uma cor pelo nome.
const COR_ICONE = { claude: '#e8825f', chatgpt: '#10a37f', gemini: '#8e75ff', googlechrome: '#4285f4', opera: '#ff1b2d', operagx: '#fa1e4e', 'ri-terminal-box-fill': '#30d158', 'ri-calculator-fill': '#ff9f0a', notas: '#ffd60a', finder: '#3a9bff', cursor: '#c7c7cc', obsidian: '#9b6cff', capcut: '#c7c7cc', spotify: '#1ed760', whatsapp: '#25d366', youtube: '#ff3040', netflix: '#e50914', discord: '#7983f5', telegram: '#29a9eb', instagram: '#e4405f', notion: '#c7c7cc', figma: '#f24e1e', github: '#c7c7cc', gmail: '#ea4335', zoom: '#2d8cff', 'ri-global-line': '#64d2ff', 'ri-folder-3-fill': '#3a9bff', 'ri-code-s-slash-line': '#bf5af2', 'ri-calendar-2-fill': '#ff453a', 'ri-mail-fill': '#3a9bff', 'ri-music-2-fill': '#ff375f', 'ri-film-fill': '#bf5af2', 'ri-image-fill': '#ffd60a', 'ri-gamepad-fill': '#30d158', 'ri-file-text-fill': '#3a9bff', 'ri-file-excel-2-fill': '#30d158', 'ri-slideshow-3-fill': '#ff9f0a', 'ri-settings-3-fill': '#98989d', 'ri-book-open-fill': '#ff9f0a' };
const PALETA = ['#0a84ff', '#30d158', '#ff9f0a', '#bf5af2', '#ff375f', '#64d2ff', '#5e5ce6', '#ffd60a'];
const corPeloNome = (t) => PALETA[[...(t || '?')].reduce((n, c) => (n * 31 + c.codePointAt(0)) >>> 0, 7) % PALETA.length];
// Cor média de uma imagem de app, para a luz da tecla combinar com o ícone.
function corDaImagem(img, aoAchar) {
  const medir = () => {
    try {
      const c = document.createElement('canvas'); c.width = c.height = 24;
      const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(img, 0, 0, 24, 24);
      const d = x.getImageData(0, 0, 24, 24).data; let r = 0, g = 0, b = 0, n = 0;
      for (let i = 0; i < d.length; i += 4) {
        const a = d[i + 3], mx = Math.max(d[i], d[i + 1], d[i + 2]), mn = Math.min(d[i], d[i + 1], d[i + 2]);
        if (a < 200 || mx - mn < 40 || mx < 60) continue; // ignora transparente, cinza e preto
        r += d[i]; g += d[i + 1]; b += d[i + 2]; n++;
      }
      if (n > 8) aoAchar(`rgb(${Math.round(r / n)} ${Math.round(g / n)} ${Math.round(b / n)})`);
    } catch { /* fica a cor pelo nome */ }
  };
  if (img.complete && img.naturalWidth) medir(); else img.addEventListener('load', medir, { once: true });
}
export function criarTecla(b, biblioteca) {
  const t = el('button', 'tecla colorida');
  t.type = 'button';
  const vidro = el('span', 'vidro'), icone = desenharIcone(b.icone, biblioteca, b.estilo, b.nome), doApp = /^(arquivo|app):/.test(b.icone);
  t.style.setProperty('--tom', COR_ICONE[b.icone] || corPeloNome(b.nome));
  if (doApp && icone.tagName === 'IMG') corDaImagem(icone, (cor) => t.style.setProperty('--tom', cor));
  // Ícones desenhados ficam num azulejo escuro, como os apps no modo escuro do Mac; os dos apps já têm o deles.
  const lugar = doApp ? icone : el('span', 'azulejo');
  if (!doApp) lugar.append(icone);
  vidro.append(el('span', 'onda'), lugar, el('span', 'nome', b.nome));
  t.append(el('span', 'luz'), vidro);
  return t;
}

// Brilho, onda e vibração ao tocar numa tecla de vidro.
export function animarToque(t) {
  const soltar = () => t.classList.remove('tocada');
  t.addEventListener('pointerdown', (e) => {
    const c = t.getBoundingClientRect();
    t.style.setProperty('--x', `${e.clientX - c.left}px`);
    t.style.setProperty('--y', `${e.clientY - c.top}px`);
    t.classList.remove('onda-ativa'); void t.offsetWidth;
    t.classList.add('tocada', 'onda-ativa');
    navigator.vibrate?.(12);
  });
  for (const ev of ['pointerup', 'pointercancel', 'pointerleave']) t.addEventListener(ev, soltar);
}

// Camadas de vidro de uma aba de aplicativos.
export function montarCamadas(camadas, biblioteca, preparar) {
  return camadas.map((c, i) => {
    const s = el('section', c.nome ? 'camada' : 'camada sem-nome');
    const teclas = el('div', 'teclas');
    teclas.style.setProperty('--colunas', Math.max(1, c.botoes.length));
    teclas.append(...c.botoes.map((b) => {
      const t = criarTecla(b, biblioteca);
      preparar(t, b, i);
      return t;
    }));
    if (c.nome) { s.setAttribute('aria-label', c.nome); s.append(el('h2', '', c.nome)); }
    s.append(teclas);
    return s;
  });
}

export function alternarVisao(botao, campo) {
  botao.onclick = () => {
    const ver = campo.type === 'password';
    campo.type = ver ? 'text' : 'password';
    botao.textContent = ver ? 'Esconder' : 'Mostrar';
    botao.setAttribute('aria-pressed', ver);
    campo.focus();
  };
}

// Tela de senha, usada no celular e no editor. Chama aoEntrar() quando a senha está certa.
export function ligarSenha(aoEntrar) {
  const $ = (id) => document.getElementById(id);
  const campo = $('senha'), texto = $('aviso-senha'), entrar = $('entrar');
  let relogio;
  alternarVisao($('ver-senha'), campo);
  const falhar = (msg) => {
    texto.textContent = msg;
    campo.classList.remove('negado'); void campo.offsetWidth; campo.classList.add('negado');
  };
  const travar = (s) => {
    entrar.disabled = true;
    clearInterval(relogio);
    const passo = () => {
      if (s <= 0) { clearInterval(relogio); entrar.disabled = false; texto.textContent = 'Pode tentar de novo.'; return; }
      texto.textContent = `Muitas tentativas. Espere ${s} s.`; s--;
    };
    passo(); relogio = setInterval(passo, 1000);
  };
  $('entrada').onsubmit = async (e) => {
    e.preventDefault();
    if (entrar.disabled) return;
    entrar.disabled = true;
    const r = await pedir('/api/entrar', { senha: campo.value }).catch(() => ({ status: 0, mensagem: 'Sem conexão com o Mac' }));
    entrar.disabled = false;
    if (r.ok) { texto.textContent = ''; campo.value = ''; campo.blur(); aoEntrar(); return; }
    falhar(r.mensagem);
    if (r.espera) travar(r.espera); else campo.select();
  };
}

const CHECK = 'M5 12.5l4.5 4.5L19 7.5', XIS = 'M6 6l12 12M18 6L6 18';
let sumir;
export function avisar(texto, ok = true) {
  const a = document.getElementById('aviso');
  const svg = document.createElementNS(NS, 'svg'), p = document.createElementNS(NS, 'path');
  svg.setAttribute('viewBox', '0 0 24 24'); svg.setAttribute('aria-hidden', 'true');
  p.setAttribute('d', ok ? CHECK : XIS); svg.append(p);
  a.replaceChildren(svg, el('span', '', texto));
  a.className = 'aviso visivel' + (ok ? '' : ' erro');
  clearTimeout(sumir);
  sumir = setTimeout(() => a.classList.remove('visivel'), ok ? 1700 : 3200);
}
