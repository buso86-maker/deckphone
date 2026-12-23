// Janelas da aba Desempenho: tocar num bloco mostra quem está usando aquela parte do Mac e o que está acontecendo.
import { pedir, desenharIcone } from '/comum.js';
import { assinar, buscarJa } from '/fontes.js';
import { iconeAberto } from '/abertos.js';
import { taxa, nomeConexao, COR } from '/widgets.js';
import { el, caixa, nos, svg, num, pct, barra, comGrafico, GB, maiuscula } from '/paginas.js';

const MESMA = { processos: 'cpu', desempenho: 'cpu' }; // blocos de resumo abrem a janela do processador
// Fora da aba Desempenho, os blocos de resumo e de internet continuam abrindo a aba deles.
export const temDetalhe = (tipo, aba, temAba) => !!JANELAS[MESMA[tipo] || tipo] && (aba === 'desempenho' || !temAba || !['rede', 'desempenho', 'processos'].includes(tipo));

const TOM = (f) => `rgb(var(--destaque-rgb) / ${f})`; // tons do mesmo destaque
const bytes = (v) => (v >= GB ? `${num(v / GB, 1)} GB` : v >= 1024 ** 2 ? `${num(v / 1024 ** 2)} MB` : `${num(v / 1024)} KB`);
const emDisco = (v) => (v >= 1e9 ? `${num(v / 1e9, 1)} GB` : `${num(v / 1e6)} MB`); // disco conta de mil em mil, como o Finder
const fato = (nome, valor) => caixa('det-fato', el('small', '', nome), el('b', '', valor));
const duracao = (s) => { const m = Math.floor(s / 60), h = Math.floor(m / 60), d = Math.floor(h / 24); return d ? `${d} ${d > 1 ? 'dias' : 'dia'} e ${h % 24} h` : h ? `${h} h ${m % 60} min` : `${m} min`; };
const quando = (t) => { const d = new Date(t), hoje = new Date().toDateString() === d.toDateString(); return `${hoje ? 'Hoje' : d.toLocaleDateString('pt-BR', { day: 'numeric', month: 'short' }).replace('.', '')}, ${d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}`; };
const juntar = (l) => (l.length > 1 ? `${l.slice(0, -1).join(', ')} e ${l[l.length - 1]}` : l[0] || '');
const vivo = (linhas, piso = 0) => (c) => { const g = caixa('det-grafico'), dentro = el('div'); g.append(dentro); c.append(g); return comGrafico(dentro, g, linhas(), piso, () => {}); };

// Cada janela: título, cor, o que vai no número grande, a frase, os fatos, o desenho e a lista.
const JANELAS = {
  memoria: {
    titulo: 'Memória', lista: 'Quem está usando a memória', valor: (a) => bytes(a.valor),
    numero: (s) => s.memoria && [pct(s.memoria.usado / s.memoria.total), `${num(s.memoria.usado / GB, 1)} de ${num(s.memoria.total / GB)} GB em uso`],
    frase: (s, d) => {
      const maior = d?.lista.find((a) => a.pid), dica = maior ? ` Fechar ${maior.nome} liberaria perto de ${bytes(maior.valor)}.` : '';
      return s.pressao >= 4 ? ['ruim', `Memória no limite. O Mac fica lento até você fechar alguma coisa.${dica}`] : s.pressao >= 2 ? ['atencao', `Está ficando apertado: o Mac está comprimindo dados para caber tudo.${dica}`] : ['boa', 'Está tudo bem. A memória dá conta do que está aberto.'];
    },
    fatos: (s, d) => [['Memória total', `${num(s.memoria?.total / GB)} GB`], ['Emprestada do disco', d ? (d.troca > 1e6 ? bytes(d.troca) : 'Nada') : '–']],
    desenho: (c) => { // de que a memória está cheia
      const b = caixa('det-fatias'), l = caixa('det-legenda'); c.append(b, l);
      const P = [['apps', 'Apps', TOM(1)], ['sistema', 'Sistema', TOM(.62)], ['comprimida', 'Comprimida', TOM(.36)], ['cache', 'Arquivos em cache', '#6d707a'], ['livre', 'Livre', '#303237']];
      return (s, d) => {
        if (!d) return;
        const total = Object.values(d.partes).reduce((x, y) => x + y, 0) || 1;
        if (!b.childElementCount) for (const [, nome, cor] of P) { const i = el('i'), r = el('span'); i.style.background = cor; const m = el('i'); m.style.background = cor; r.append(m, el('span', '', nome), el('b')); b.append(i); l.append(r); }
        P.forEach(([k], i) => { b.children[i].style.flexGrow = d.partes[k] / total; l.children[i].lastChild.textContent = bytes(d.partes[k]); });
      };
    },
  },
  cpu: {
    titulo: 'Processador', lista: 'Quem está usando o processador', valor: (a) => `${num(a.valor * 100, a.valor < .1 ? 1 : 0)}%`,
    numero: (s) => [pct(s.cpu), `Apps ${pct(s.cpu - s.sistema)}, macOS ${pct(s.sistema)}`],
    frase: (s, d) => {
      const a = d?.lista[0];
      if (d?.limite < 100) return ['ruim', `O Mac esquentou e está limitando a velocidade a ${d.limite}%.`];
      if (s.cpu > .8) return ['ruim', `Trabalhando no máximo.${a ? ` Quem mais pesa é ${a.nome}.` : ''}`];
      if (s.cpu > .45) return ['atencao', `Bastante trabalho agora.${a ? ` Quem mais pesa é ${a.nome}.` : ''}`];
      return ['boa', 'Tranquilo. Sobra bastante processador.'];
    },
    fatos: (s, d) => [['Chip', d?.chip || '–'], ['Processos abertos', d ? num(d.total) : '–'], ['Fila de trabalho', d ? `${num(d.carga[0], 1)} para ${s.nucleos.length} núcleos` : '–'], ['Limite por calor', d ? (d.limite < 100 ? `${d.limite}%` : 'Nenhum') : '–']],
    desenho: vivo(() => [['cpu', COR.azul], ['sistema', COR.neutro]]),
  },
  nucleos: {
    titulo: 'Núcleos', lista: 'Quantos núcleos cada app ocupa', valor: (a) => num(a.valor, a.valor < 1 ? 2 : 1),
    numero: (s) => { const n = s.nucleos.filter((v) => v > .5).length; return [String(s.nucleos.length), n ? `${n} ${n > 1 ? 'ocupados' : 'ocupado'} agora` : 'Todos folgados agora']; },
    frase: (s) => { const cheios = s.nucleos.filter((v) => v > .85).length; return cheios === s.nucleos.length ? ['ruim', 'Todos os núcleos estão no máximo.'] : cheios ? ['atencao', `${cheios} ${cheios > 1 ? 'núcleos estão' : 'núcleo está'} no máximo. Um app pode travar num núcleo só, mesmo com os outros livres.`] : ['boa', 'O trabalho está bem dividido entre os núcleos.']; },
    fatos: (s, d) => [['Chip', d?.chip || '–'], ...(d?.tipos ? [['Tipos de núcleo', d.tipos]] : [])],
    desenho: (c) => { const g = caixa('det-nucleos'); c.append(g); return (s) => { if (g.childElementCount !== s.nucleos.length) g.replaceChildren(...s.nucleos.map((_, i) => caixa('det-nucleo', el('b'), caixa('det-coluna', el('i')), el('small', '', String(i + 1))))); s.nucleos.forEach((v, i) => { const n = g.children[i]; n.firstChild.textContent = pct(v); n.children[1].firstChild.style.setProperty('--n', v); n.classList.toggle('cheio', v > .85); }); }; },
  },
  disco: {
    titulo: 'Disco', lista: 'Apps que mais ocupam espaço', valor: (a) => emDisco(a.valor), medindo: 'Medindo os apps. A primeira vez pode levar um minuto.',
    numero: (s) => s.disco && [pct(1 - s.disco.livre / s.disco.total), `${num(s.disco.livre / 1e9)} GB livres de ${num(s.disco.total / 1e9)} GB`],
    frase: (s, d) => { const l = s.disco ? s.disco.livre / s.disco.total : 1, m = d?.movimento, t = m ? (m.taxa > 50e6 ? ' Tem bastante coisa sendo lida ou gravada agora.' : m.taxa > 2e6 ? ' Tem algo sendo lido ou gravado agora.' : ' Quase parado agora.') : ''; return l < .08 ? ['ruim', `Quase cheio. O Mac precisa de espaço livre para funcionar bem.${t}`] : l < .18 ? ['atencao', `O espaço está acabando.${t}`] : ['boa', `Tem espaço de sobra.${t}`]; },
    fatos: (s, d) => [['Lendo e gravando', d?.movimento ? `${num(d.movimento.taxa / 1e6, 1)} MB/s` : 'Medindo…'], ['Operações', d?.movimento ? `${num(d.movimento.operacoes)} por segundo` : 'Medindo…']],
    desenho: (c) => {
      const b = caixa('det-fatias'), l = caixa('det-legenda'); c.append(b, l);
      return (s, d) => {
        if (!s.disco) return;
        const usado = s.disco.total - s.disco.livre, apps = d?.apps || 0, cache = d?.cache || 0;
        const P = [['Apps instalados', TOM(1), apps, d?.apps == null], ['Cache dos apps', TOM(.62), cache, d?.cache == null], ['Arquivos e sistema', TOM(.36), Math.max(0, usado - apps - cache)], ['Livre', '#303237', s.disco.livre]];
        if (!b.childElementCount) for (const [nome, cor] of P) { const i = el('i'), r = el('span'), m = el('i'); i.style.background = m.style.background = cor; r.append(m, el('span', '', nome), el('b')); b.append(i); l.append(r); }
        P.forEach(([, , v, medindo], i) => { b.children[i].style.flexGrow = v / s.disco.total; l.children[i].lastChild.textContent = medindo ? '…' : emDisco(v); });
      };
    },
  },
  bateria: {
    titulo: 'Bateria', lista: 'Quem está gastando energia', valor: (a) => num(a.valor, 1), medindo: 'Medindo o gasto de cada app…',
    numero: (s) => (s.bateria ? [pct(s.bateria.nivel), s.bateria.tomada ? 'Na tomada' : s.bateria.minutos ? `Dura mais ${duracao(s.bateria.minutos * 60)}` : 'Na bateria'] : ['–', 'Este Mac não tem bateria']),
    frase: (s, d) => {
      const b = s.bateria, a = d?.lista?.[0];
      if (!b) return ['boa', 'Este Mac funciona só na tomada.'];
      if (b.tomada) return ['boa', d?.carregando ? `Carregando${b.minutos ? `. Fica cheia em ${duracao(b.minutos * 60)}` : ''}.` : d?.cheia || b.nivel > .98 ? 'Cheia e na tomada.' : 'Na tomada, sem carregar agora. O macOS faz isso para poupar a bateria.'];
      return b.nivel <= .2 ? ['ruim', `Bateria baixa. Ligue na tomada.${a ? ` Quem mais gasta é ${a.nome}.` : ''}`] : [b.nivel <= .4 ? 'atencao' : 'boa', `Usando a bateria.${a ? ` Quem mais gasta é ${a.nome}.` : ''}`];
    },
    fatos: (s, d) => (s.bateria ? [['Saúde', d?.saude ? (d.saude.capacidade ? `${d.saude.capacidade}% da original` : '–') : 'Medindo…'], ['Ciclos de carga', d?.saude ? (d.saude.ciclos ? num(d.saude.ciclos) : '–') : 'Medindo…'], ...(d?.temperatura ? [['Temperatura', `${num(d.temperatura, 1)} °C`]] : []), [d?.watts > .05 ? 'Entrando na bateria' : 'Saindo da bateria', d?.watts != null ? `${num(Math.abs(d.watts), 1)} W` : '–'], ...(d?.saude?.carregador && s.bateria.tomada ? [['Carregador', `${d.saude.carregador} W`]] : [])] : []),
    desenho: (c) => { const b = caixa('det-bateria', el('i')); c.append(b); return (s) => { b.hidden = !s.bateria; if (!s.bateria) return; const v = s.bateria.nivel; b.firstChild.style.setProperty('--n', v); b.className = `det-bateria ${!s.bateria.tomada && v <= .2 ? 'ruim' : ''}`; }; },
  },
  rede: {
    titulo: 'Internet', lista: 'Quem está usando a internet', valor: (a) => { const r = caixa('det-duplo', el('span', 'desce', `↓ ${taxa(a.desce)}`), el('span', 'sobe', `↑ ${taxa(a.sobe)}`)); return r; }, medindo: 'Medindo o tráfego de cada app…', vazio: 'Nenhum app usando a internet agora.',
    numero: (s) => [taxa(s.rede.desce), `Enviando ${taxa(s.rede.sobe)}`],
    frase: (s, d) => {
      const i = d?.internet, a = d?.lista?.[0];
      if (i && i.provas.length && !i.online) return ['ruim', 'Sem internet agora.'];
      if (i?.provas.length && i.perda > .05) return ['atencao', `Conexão instável: ${pct(i.perda)} das respostas se perderam.`];
      return a && a.valor > 125e3 ? ['boa', `${a.nome} é quem mais usa a internet agora.`] : ['boa', 'Pouco movimento agora.'];
    },
    fatos: (s, d) => { const w = s.rede.conexao, i = d?.internet; return [['Conexão', nomeConexao(w) || '–'], ...(w?.taxa ? [['Velocidade do Wi-Fi', `${num(w.taxa)} Mb/s`]] : []), ...(i?.atraso != null ? [['Atraso', `${num(i.atraso)} ms`]] : []), ['Endereço do Mac', d?.ip || '–']]; },
    desenho: vivo(() => [['desce', COR.ciano], ['sobe', COR.neutro]], 125e3),
  },
  ligado: {
    titulo: 'Tempo ligado',
    numero: (s) => [duracao(s.ligado), 'Sem reiniciar'],
    frase: (s, d) => (s.ligado > 14 * 86400 ? ['atencao', 'Faz mais de duas semanas. Reiniciar costuma resolver lentidão e liberar memória.'] : ['boa', d?.segurando.length ? `${juntar(d.segurando)} ${d.segurando.length > 1 ? 'estão' : 'está'} mantendo o Mac acordado.` : 'Nada está impedindo o Mac de dormir.']),
    fatos: (s, d) => [['Ligou em', d ? quando(d.desde) : '–'], ...(d?.acordou ? [['Acordou em', quando(d.acordou)]] : []), ['Processos abertos', d ? num(d.total) : '–'], ['Mantêm acordado', d ? juntar(d.segurando) || 'Ninguém' : '–']],
  },
};

export function abrirDetalhe(tipo, bloco, biblioteca) {
  const nome = MESMA[tipo] || tipo, J = JANELAS[nome], janela = el('dialog', `menu detalhe tom-${nome}`), largar = [];
  let s = null, d = null, certeza = null, volta; // certeza = app esperando o segundo toque
  janela.tabIndex = -1; janela.setAttribute('aria-label', J.titulo);
  const numero = el('b', 'det-numero'), sub = el('small', 'det-sub'), frase = el('p', 'det-frase'), desenho = caixa('det-desenho'), fatos = caixa('det-fatos'), lista = caixa('det-lista'), nota = el('p', 'det-nota');
  const fechar = el('button', 'redondo det-fechar'); fechar.type = 'button'; fechar.setAttribute('aria-label', 'Fechar janela'); fechar.append(svg('', 'M6 6l12 12M18 6 6 18')); fechar.onclick = () => janela.close();
  nota.setAttribute('role', 'status');
  janela.append(caixa('det-topo', el('h2', '', J.titulo), fechar), caixa(`det-corpo${J.lista ? '' : ' so-um'}`, caixa('det-esquerda', caixa('det-cabeca', numero, sub), frase, desenho, fatos), ...nos(J.lista && caixa('det-direita', el('h3', '', J.lista), lista, nota))));

  let pintarDesenho = null;
  async function encerrar(a) {
    if (certeza !== a.pid) { // dois toques, para não fechar nada sem querer
      certeza = a.pid; clearTimeout(volta); volta = setTimeout(() => { certeza = null; pintarLista(); }, 3500);
      return pintarLista();
    }
    certeza = null; clearTimeout(volta); nota.textContent = `Fechando ${a.nome}…`; pintarLista();
    const r = await pedir('/api/abertos', { acao: 'fechar', pid: a.pid }).catch(() => ({ mensagem: 'Sem conexão com o Mac' }));
    nota.textContent = r.mensagem || ''; setTimeout(() => { nota.textContent = ''; }, 5000);
    buscarJa(`detalhe/${nome}`);
  }
  function linha(a, maior) {
    const v = J.valor(a), valor = el('b', 'det-valor'); valor.append(v);
    const l = caixa('det-app', a.icone ? desenharIcone(a.icone, biblioteca, 'cor', a.nome) : iconeAberto({ id: a.id, nome: a.nome }, biblioteca), caixa('det-meio', caixa('det-nome', el('span', '', a.nome), valor), barra(a.valor / maior)));
    if (a.pid) { const b = el('button', `botao${certeza === a.pid ? ' confirmar' : ''}`, certeza === a.pid ? 'Confirmar' : 'Fechar'); b.type = 'button'; b.setAttribute('aria-label', `${b.textContent} ${a.nome}`); b.onclick = () => { navigator.vibrate?.(8); encerrar(a); }; l.append(b); }
    return l;
  }
  function pintarLista() {
    if (!J.lista) return;
    if (!d?.lista) return lista.replaceChildren(el('p', 'nota', d === null ? 'Medindo…' : J.medindo || 'Medindo…'));
    if (!d.lista.length) return lista.replaceChildren(el('p', 'nota', J.vazio || 'Nada para mostrar agora.'));
    const y = lista.scrollTop, maior = d.lista[0].valor || 1;
    lista.replaceChildren(...d.lista.map((a) => linha(a, maior))); lista.scrollTop = y;
  }
  function pintar() {
    if (!s) { numero.textContent = '…'; return; }
    const n = J.numero(s) || ['–', '']; numero.textContent = n[0]; sub.textContent = n[1];
    const [tomFrase, texto] = J.frase(s, d); frase.className = `det-frase ${tomFrase}`; frase.textContent = maiuscula(texto);
    fatos.replaceChildren(...J.fatos(s, d).map((f) => fato(...f)));
    pintarDesenho?.(s, d);
  }
  // Nasce do bloco tocado.
  const r = bloco.getBoundingClientRect(); janela.style.setProperty('--ox', `${(r.left + r.width / 2) / innerWidth * 100}%`); janela.style.setProperty('--oy', `${(r.top + r.height / 2) / innerHeight * 100}%`);
  document.body.append(janela);
  janela.onclick = (e) => { if (e.target === janela) janela.close(); };
  janela.onclose = () => { clearTimeout(volta); for (const f of largar) f(); janela.remove(); };
  pintar(); pintarLista();
  janela.showModal(); janela.focus();
  if (J.desenho) { const x = J.desenho(desenho); if (J.desenho.length === 1 && ['cpu', 'rede'].includes(nome)) largar.push(x); else pintarDesenho = x; } else desenho.remove();
  largar.push(assinar('status', (v) => { if (v) { s = v; pintar(); } }), assinar(`detalhe/${nome}`, (v) => { if (v) { d = v; pintar(); pintarLista(); } }));
}
