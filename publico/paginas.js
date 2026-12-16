import { el, pedir, avisar, encaixar, animarToque, criarControle, trocarDesenho, BLOCOS, NUMEROS, CONTROLES } from '/comum.js';
import { assinar, buscarJa, mostrar } from '/fontes.js';
import { climaNoTexto, nomeConexao, taxa, anotar, Grafico, COR } from '/widgets.js';

const NS = 'http://www.w3.org/2000/svg';
const svg = (classe, caminhos, caixa = '0 0 24 24') => {
  const s = document.createElementNS(NS, 'svg');
  s.setAttribute('viewBox', caixa); s.setAttribute('aria-hidden', 'true'); if (classe) s.setAttribute('class', classe);
  for (const d of [caminhos].flat()) { const p = document.createElementNS(NS, 'path'); p.setAttribute('d', d); s.append(p); }
  return s;
};
const I = { tocar: 'M7 4.5v15l12.5-7.5z', pausa: 'M6.5 5h4v14h-4zM13.5 5h4v14h-4z', proxima: 'M5 5v14l10-7zM16.5 5H19v14h-2.5z', anterior: 'M19 5v14L9 12zM5 5h2.5v14H5z', nota: 'M9 17.5V5l11-2v12.5a3 3 0 1 1-2-2.8V6.6L11 8v9.5a3 3 0 1 1-2-2.8z' };

const nos = (...l) => l.filter((x) => x != null && x !== false && x !== 0);
const caixa = (classe, ...filhos) => { const d = el('div', classe); d.append(...nos(...filhos)); return d; };
const icone = (nome, classe = '') => svg('gl ' + classe, I[nome]);
const tecla = (rotulo, classe, conteudo, aoTocar) => { const b = el('button', classe); b.type = 'button'; b.setAttribute('aria-label', rotulo); b.append(conteudo); b.onclick = (e) => { e.stopPropagation(); navigator.vibrate?.(10); aoTocar(b); }; return b; };
const num = (v, casas = 0) => v.toLocaleString('pt-BR', { maximumFractionDigits: casas });
const curto = new Intl.NumberFormat('pt-BR', { notation: 'compact', maximumFractionDigits: 1 });
const pct = (v) => `${num(Math.min(1, Math.max(0, v)) * 100)}%`;
const hora = (t) => new Date(t).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
const relogio = (ms) => { const s = Math.ceil(ms / 1000), h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60, p = (n) => String(n).padStart(2, '0'); return h ? `${h}:${p(m)}:${p(s % 60)}` : `${p(m)}:${p(s % 60)}`; };
const meiaNoite = (t = Date.now()) => new Date(t).setHours(0, 0, 0, 0);
const maiuscula = (t) => t[0].toUpperCase() + t.slice(1);
function nomeDoDia(t) {
  const n = Math.round((meiaNoite(t) - meiaNoite()) / 864e5), data = new Date(t).toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' });
  return n === 0 ? `Hoje, ${data}` : n === 1 ? `Amanhã, ${data}` : maiuscula(data);
}
const faltam = (t) => { const m = Math.max(0, Math.round((t - Date.now()) / 6e4)); return m < 60 ? `${m} min` : m < 1440 ? `${Math.floor(m / 60)} h ${m % 60 ? `${m % 60} min` : ''}`.trim() : `${Math.round(m / 1440)} dias`; };
const barra = (v, classe = '') => { const t = el('div', `barra ${classe}`), i = el('i'); i.style.setProperty('--n', Math.min(1, Math.max(0, v))); t.append(i); return t; };
const vazia = (titulo, texto) => caixa('pagina-vazia', el('b', '', titulo), el('p', '', texto));
async function mandar(rota, corpo) {
  const r = await pedir(rota, corpo).catch(() => ({ mensagem: 'Sem conexão com o Mac' }));
  if (!r.ok) avisar(`Erro: ${r.mensagem}`, false);
  return r;
}

/* ---------- tocando agora ---------- */

async function comandoMidia(m, comando) {
  if (comando === 'alternar') mostrar('musica', { ...m, estado: m.estado === 'tocando' ? 'pausado' : 'tocando' });
  const r = await mandar('/api/musica', { comando });
  setTimeout(() => buscarJa('musica'), r.ok ? 500 : 0);
}
const imagemCapa = (m) => {
  if (!m.capa) return caixa('capa sem', icone('nota'));
  const i = el('img', 'capa'); i.alt = ''; i.src = `/api/capa?${m.capa}`; i.onerror = () => i.replaceWith(caixa('capa sem', icone('nota')));
  return i;
};
const botaoTocar = (m) => tecla(m.estado === 'tocando' ? 'Pausar' : 'Tocar', 'redondo', icone(m.estado === 'tocando' ? 'pausa' : 'tocar'), () => comandoMidia(m, 'alternar'));

/* ---------- controles ---------- */

function paginaControles(s, aba) {
  const teclas = aba.botoes.map((id) => {
    const t = criarControle(id);
    animarToque(t);
    t.onclick = async () => {
      if (t.dataset.estado === 'abrindo') return;
      const repete = id === 'menos' || id === 'mais'; // volume aceita toques seguidos
      if (!repete) t.dataset.estado = 'abrindo';
      const r = await pedir('/api/controles', { acao: id }).catch(() => ({ mensagem: 'Sem conexão com o Mac' }));
      delete t.dataset.estado;
      if (r.som) mostrar('controles', r.som);
      avisar(r.ok ? r.mensagem : `Erro: ${r.mensagem}`, !!r.ok);
    };
    return t;
  });
  if (!teclas.length) { s.replaceChildren(vazia('Nenhum controle', 'Escolha os controles no editor, no Mac.')); return () => {}; }
  s.style.setProperty('--n', teclas.length);
  s.style.setProperty('--colunas', teclas.length > 4 ? Math.ceil(teclas.length / 2) : teclas.length);
  s.replaceChildren(...teclas);
  return assinar('controles', (d) => {
    if (!d) return;
    for (const [id, desligado, texto] of [['micro', d.micro === 0, d.micro == null ? '' : d.micro ? 'Ligado' : 'Mudo'], ['mudo', d.mudo, d.mudo ? 'Mudo' : d.volume == null ? '' : `${d.volume}%`]]) {
      const t = teclas.find((x) => x.dataset.controle === id);
      if (!t) continue;
      trocarDesenho(t, CONTROLES[id][desligado ? 2 : 1]);
      t.classList.toggle('desligado', desligado); t.setAttribute('aria-pressed', desligado);
      t.querySelector('small').textContent = texto;
    }
  });
}

/* ---------- agenda ---------- */

const proximos = (d) => (d?.eventos || []).filter((e) => e.fim * 1000 > Date.now());
const AVISO_AGENDA = { permissao: 'No Mac, em Ajustes > Privacidade e Segurança > Calendários, ative o Terminal.', mac: 'O Calendário do Mac não respondeu.' };
function linhaEvento(e) {
  const i = el('i', 'cor'); i.style.background = /^#[0-9a-f]{6}$/i.test(e.cor) ? e.cor : '#fff';
  const agora = !e.diaTodo && e.inicio * 1000 <= Date.now();
  return caixa('evento' + (agora ? ' agora' : ''), i, caixa('quando', el('b', '', e.diaTodo ? 'Dia todo' : hora(e.inicio * 1000)), !e.diaTodo && e.fim > e.inicio && el('small', '', hora(e.fim * 1000))),
    caixa('que', el('b', '', e.titulo), el('small', '', [agora && 'Agora', e.local, e.agenda].filter(Boolean).join(', '))));
}
function blocoAgendaToda(s) {
  return assinar('agenda', (d) => {
    if (!d) return s.replaceChildren(vazia('Agenda', 'O Mac não respondeu. Tentando de novo.'));
    if (!d.configurada) return s.replaceChildren(vazia('Escolha a sua agenda', 'No editor, no Mac, clique na aba Agenda e ligue o Calendário do Mac ou cole o link da sua agenda.'));
    const l = proximos(d), dias = new Map();
    for (const e of l) { const k = Math.max(meiaNoite(), meiaNoite(e.inicio * 1000)); dias.set(k, [...(dias.get(k) || []), e]); }
    const avisos = d.avisos.map((a) => el('p', 'nota', AVISO_AGENDA[a] || `Não consegui atualizar ${a}.`));
    s.replaceChildren(...avisos, ...(l.length ? [...dias].sort((a, b) => a[0] - b[0]).flatMap(([k, ev]) => [el('h2', '', nomeDoDia(k)), ...ev.map(linhaEvento)]) : [vazia('Nada marcado', 'Você não tem eventos nos próximos 14 dias.')]));
  });
}

/* ---------- timer ---------- */

const comandoTimer = async (acao, minutos) => { const r = await mandar('/api/timer', { acao, minutos }); if (r.ok) mostrar('timer', r); };
const restante = (d, em) => (d.estado === 'rodando' ? Math.max(0, d.resta - (Date.now() - em)) : d.resta);
function blocoTimerAnel(s) {
  let d = null, em = 0, estado = '';
  const anel = svg('anel-timer', [], '0 0 200 200'), tempo = el('b', 'tempo'), texto = el('small');
  for (const c of ['', 'cheio']) { const k = document.createElementNS(NS, 'circle'); for (const [a, v] of [['cx', 100], ['cy', 100], ['r', 90], ['pathLength', 100], ['class', c]]) k.setAttribute(a, v); anel.append(k); }
  const comandos = caixa('timer-comandos');
  s.replaceChildren(caixa('timer-anel', anel, caixa('timer-centro', tempo, texto)), comandos);
  const andar = () => {
    if (!d) return;
    const r = restante(d, em);
    tempo.textContent = d.estado === 'parado' ? '00:00' : relogio(r);
    tempo.classList.toggle('longo', tempo.textContent.length > 5);
    anel.style.setProperty('--n', d.total ? r / d.total * 100 : 0);
    anel.classList.toggle('zerado', !r);
    if (d.estado === estado) return;
    estado = d.estado;
    texto.textContent = { parado: 'Parado', rodando: 'Rodando', pausado: 'Pausado', acabou: 'Tempo esgotado' }[estado];
    const bt = (t, a) => tecla(t, 'botao', t, () => comandoTimer(a));
    comandos.replaceChildren(...nos(estado === 'rodando' && bt('Pausar', 'pausar'), estado === 'pausado' && bt('Continuar', 'continuar'), ['rodando', 'pausado'].includes(estado) && bt('+1 min', 'somar'), estado !== 'parado' && bt('Zerar', 'parar')));
  };
  const largar = assinar('timer', (x, t) => { if (x) { d = x; em = t; andar(); } }), t = setInterval(andar, 250);
  return () => { clearInterval(t); largar(); };
}
const numeros = (b) => b.numeros || NUMEROS[b.tipo][1];
function blocoMinutos(s, bloco, b) {
  const l = numeros(b);
  s.style.setProperty('--colunas', b.tam === 'M' ? l.length : Math.min(l.length, l.length > 6 ? 4 : b.tam === 'G' ? 3 : 2));
  s.replaceChildren(el('h3', '', 'Minutos'), caixa('timer-grade', ...l.map((m) => tecla(`${m} minutos`, 'minutos', el('b', '', String(m)), () => comandoTimer('iniciar', m)))));
  return () => {};
}
// Fica ligado em qualquer aba: mostra o tempo na barra e a tela cheia quando acaba.
export function vigiarTimer() {
  const tela = document.getElementById('fim-timer');
  let d = null, em = 0, visto = Number(sessionStorage.getItem('timer-visto')) || 0;
  const andar = () => { const s = document.querySelector('[role=tab][data-tipo-aba=timer] span'); if (s) s.textContent = d && ['rodando', 'pausado'].includes(d.estado) ? relogio(restante(d, em)) : s.dataset.nome; };
  assinar('timer', (x, t) => {
    if (!x) return;
    d = x; em = t;
    if (x.estado === 'acabou' && x.tocou !== visto && !tela.open) { visto = x.tocou; try { sessionStorage.setItem('timer-visto', visto); } catch { /* sem armazenamento */ } tela.showModal(); tela.focus(); navigator.vibrate?.([300, 150, 300, 150, 500]); }
    if (x.estado !== 'acabou' && tela.open) tela.close();
    andar();
  });
  setInterval(andar, 500);
  document.getElementById('fim-timer-ok').onclick = () => { tela.close(); comandoTimer('parar'); };
  document.getElementById('fim-timer-mais').onclick = () => { tela.close(); comandoTimer('iniciar', 5); };
}

/* ---------- IA ---------- */

const NOMES_IA = { codex: 'Codex', claude: 'Claude Code' };
const iaRecente = (d) => Object.keys(NOMES_IA).filter((k) => d?.[k]).sort((a, b) => d[b].ultimo - d[a].ultimo);
const limiteIa = (l) => caixa('limite', caixa('limite-topo', el('span', '', l.nome), el('b', '', pct(l.uso))), barra(l.uso, l.uso > .9 ? 'ruim' : l.uso > .7 ? 'atencao' : 'boa'), el('small', '', `Renova em ${faltam(l.volta)}`));
let iaEscolhida = null, iaDados;
const pintoresIa = new Set(); // os blocos de IA mostram sempre o mesmo programa
const blocoIa = (pintar) => (c, bloco, b) => {
  const f = () => {
    const opcoes = iaRecente(iaDados);
    if (!opcoes.length) return c.replaceChildren(el('h3', '', BLOCOS[b.tipo][0]), el('b', '', 'Nenhum uso ainda'));
    if (!opcoes.includes(iaEscolhida)) iaEscolhida = opcoes[0];
    pintar(c, iaDados[iaEscolhida], b.tam);
  };
  pintoresIa.add(f);
  const largar = assinar('ia', (d) => { iaDados = d || {}; f(); });
  return () => { pintoresIa.delete(f); largar(); };
};
const IA = {
  iahoje: (c, d) => {
    const opcoes = Object.keys(NOMES_IA).filter((k) => iaDados[k]);
    const troca = opcoes.length > 1 ? caixa('troca', ...opcoes.map((k) => { const x = tecla(NOMES_IA[k], '', NOMES_IA[k], () => { iaEscolhida = k; for (const f of pintoresIa) f(); }); x.setAttribute('aria-pressed', k === iaEscolhida); return x; })) : el('h3', '', NOMES_IA[iaEscolhida]);
    c.replaceChildren(caixa('', troca, el('b', 'numero', curto.format(d.hoje)), el('small', '', 'tokens hoje')), caixa('ia-fatos', ...[['Última hora', curto.format(d.hora)], ['Respostas', num(d.respostas)]].map(([a, b]) => caixa('', el('small', '', a), el('b', '', b)))));
  },
  ialimites: (c, d) => c.replaceChildren(...(d.limites.length ? d.limites.map(limiteIa) : [el('h3', '', 'Limites do plano'), el('p', 'nota', iaEscolhida === 'claude' ? 'O Claude Code não grava os limites no Mac.' : 'Aparecem na próxima resposta do Codex.')])),
  iasemana: (c, d) => {
    const pico = Math.max(...d.dias.map((x) => x.total), 1);
    c.replaceChildren(el('h3', '', 'Últimos 7 dias'), caixa('barras', ...d.dias.map((x, i) => { const k = caixa('coluna', el('small', '', x.total ? curto.format(x.total) : ''), el('i'), el('span', '', i === 6 ? 'Hoje' : maiuscula(new Date(x.dia).toLocaleDateString('pt-BR', { weekday: 'short' }).slice(0, 3)))); k.style.setProperty('--n', x.total / pico); return k; })));
  },
  iamodelos: (c, d, t) => { const topo = d.modelos[0]?.total || 1; c.replaceChildren(el('h3', '', 'Modelos hoje'), ...(d.modelos.length ? d.modelos.slice(0, t === 'M' ? 2 : 4).map((m) => caixa('modelo', caixa('limite-topo', el('span', '', m.nome), el('b', '', curto.format(m.total))), barra(m.total / topo, 'roxa'))) : [el('p', 'nota', 'Nenhum uso hoje.')])); },
};

/* ---------- internet ---------- */

const mega = (v) => `${num(v / 1e6, v < 1e7 ? 1 : 0)} Mb/s`;
const situacao = (d) => el('h3', d?.online === false ? 'fora' : 'on', !d || d.online === null ? 'Medindo…' : d.online ? 'Conectado' : 'Sem internet');
const ms = (v) => (v == null ? '–' : `${num(v)} ms`);
const fato = (a, b) => caixa('fato', el('small', '', a), el('b', '', b));
const INTERNET = {
  conexao: (c, d, t) => c.replaceChildren(caixa('fato', situacao(d), el('small', '', d?.conexao ? nomeConexao(d.conexao) : '')), fato('Atraso', ms(d?.atraso)), ...nos(t === 'L' && fato('Variação', ms(d?.variacao)), fato('Perda', d ? pct(d.perda) : '–'))),
  atraso: (c, d) => {
    if (!d) return;
    const teto = Math.max(60, ...d.provas) * 1.15, n = d.provas.length, x = (i) => 600 - (n - 1 - i) * 600 / 59, pontos = d.provas.map((v, i) => (v < 0 ? null : [x(i), 100 - v / teto * 92]));
    let linha = '', solto = true;
    for (const p of pontos) { if (!p) { solto = true; continue; } linha += `${solto ? 'M' : 'L'}${p[0].toFixed(1)} ${p[1].toFixed(1)}`; solto = false; }
    const graf = svg('grafico-rede', linha || 'M0 0', '0 0 600 100'); graf.setAttribute('preserveAspectRatio', 'none');
    c.replaceChildren(caixa('limite-topo', el('h3', '', 'Atraso em 5 minutos'), el('small', '', ms(d.atraso))), graf, el('small', '', d.queda ? `Última queda às ${hora(d.queda.em)}${d.queda.durou ? `, durou ${faltam(Date.now() + d.queda.durou)}` : ''}` : 'Nenhuma queda desde que o deck ligou'));
  },
  velocidade: (c, d) => {
    if (!d) return;
    const t = d.teste, bt = tecla('Testar velocidade', 'botao', t.rodando ? 'Testando…' : 'Testar', async () => { if ((await mandar('/api/internet', {})).ok) buscarJa('internet'); }); bt.disabled = t.rodando;
    c.replaceChildren(...nos(el('h3', '', 'Velocidade'), fato('Download', t.desce ? mega(t.desce) : '–'), fato('Upload', t.sobe ? mega(t.sobe) : '–'), bt, (t.erro || t.em) && el('small', '', t.erro || `Testado às ${hora(t.em)}`)));
  },
};

/* ---------- GitHub ---------- */

const quadros = (semanas) => {
  const s = document.createElementNS(NS, 'svg'); s.setAttribute('class', 'quadros'); s.setAttribute('viewBox', `0 0 ${semanas.length * 12 - 2} 82`); s.setAttribute('aria-hidden', 'true');
  semanas.forEach((w, i) => w.forEach(([nivel, , data]) => { const r = document.createElementNS(NS, 'rect'); for (const [a, v] of [['x', i * 12], ['y', new Date(`${data}T12:00`).getDay() * 12], ['width', 10], ['height', 10], ['rx', 2.5], ['class', `n${nivel}`]]) r.setAttribute(a, v); s.append(r); }));
  return s;
};
const doGithub = (pintar) => (c, d, t) => {
  if (!d?.semanas) return c.replaceChildren(el('h3', '', 'GitHub'), el('b', '', d?.erro || 'Conecte no editor'));
  pintar(c, d, t);
};
const GITHUB = {
  gitano: doGithub((c, d) => c.replaceChildren(caixa('limite-topo', el('h3', '', d.login), el('small', '', `${num(d.total)} contribuições em um ano`)), quadros(d.semanas))),
  gitfatos: doGithub((c, d, t) => c.replaceChildren(...[['Hoje', d.hoje], ['Dias seguidos', d.atual], ['Recorde', d.maior], ...d.tipos.slice(0, 3)].slice(0, t === 'M' ? 3 : 6).map(([a, b]) => fato(a, num(b))))),
  gitrepos: doGithub((c, d, t) => { const topo = Math.max(1, ...d.repos.map((r) => r.total)); c.replaceChildren(el('h3', '', 'Onde você mais trabalhou'), ...(d.repos.length ? d.repos.slice(0, t === 'M' ? 2 : 5).map((r) => caixa('modelo', caixa('limite-topo', el('span', '', r.nome), el('b', '', num(r.total))), barra(r.total / topo, 'boa'))) : [el('p', 'nota', 'Nenhum commit neste ano.')])); }),
};

/* ---------- dólar ---------- */

const reais = (v, casas = 2) => v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', minimumFractionDigits: casas, maximumFractionDigits: casas });
const variacaoDolar = (d) => el('small', d.variacao < 0 ? 'desceu' : 'subiu', `${d.variacao < 0 ? '▼' : '▲'} ${num(Math.abs(d.variacao), 2)}%`);
const quandoDolar = (t) => (meiaNoite(t) === meiaNoite() ? `às ${hora(t)}` : `em ${new Date(t).toLocaleDateString('pt-BR', { day: 'numeric', month: 'short' })}`);
function graficoDolar(d) {
  const v = [...d.dias.map((x) => x.valor), d.valor];
  if (v.length < 3) return null;
  const a = Math.min(...v), b = Math.max(...v), p = v.map((x, i) => `${(i / (v.length - 1) * 300).toFixed(1)} ${(94 - (x - a) / (b - a || 1) * 88).toFixed(1)}`).join('L');
  const g = svg('grafico-dolar', [`M${p}L300 100L0 100Z`, `M${p}`], '0 0 300 100');
  g.setAttribute('preserveAspectRatio', 'none'); g.lastChild.setAttribute('pathLength', 1);
  return g;
}
const semDolar = (c) => c.replaceChildren(el('h3', '', 'Dólar'), el('small', '', 'Indisponível agora'));
const DOLAR = {
  dolardia: (c, d) => (d ? c.replaceChildren(fato('Máxima do dia', d.maxima ? reais(d.maxima, 3) : '–'), fato('Mínima do dia', d.minima ? reais(d.minima, 3) : '–'), fato('Atualizado', quandoDolar(d.em))) : semDolar(c)),
  dolarmes: (c, d) => {
    if (!d) return semDolar(c);
    const l = d.dias.map((x) => x.valor);
    c.replaceChildren(caixa('limite-topo', el('h3', '', 'Dólar no último mês'), ...nos(l.length && el('small', '', `De ${reais(Math.min(...l))} a ${reais(Math.max(...l))}`))), graficoDolar(d) || el('p', 'nota', 'O Banco Central não respondeu. O gráfico volta depois.'));
  },
  dolarcontas: (c, d, t, b) => (d ? c.replaceChildren(el('h3', '', 'Em reais'), ...numeros(b).map((n) => caixa('limite-topo', el('span', '', `US$ ${num(n)}`), el('b', '', reais(n * d.valor))))) : semDolar(c)),
};

/* ---------- Mac ---------- */

const GB = 1024 ** 3;
// Gráfico atrás do texto, ocupando o bloco.
function comGrafico(c, bloco, linhas, piso, pintar) {
  const tela = el('canvas', 'fundo-grafico'), g = new Grafico(tela, linhas, piso);
  bloco.insertBefore(tela, c); g.ligar();
  const largar = assinar('status', (d, em) => { if (!d) return; anotar(d, em); pintar(d, g); });
  return () => { largar(); g.parar(); tela.remove(); };
}
function blocoCpu(c, bloco) {
  const n = el('b', 'numero'), u = el('span'), s = el('span');
  c.replaceChildren(caixa('topo-grafico', caixa('', el('h3', '', 'Processador'), caixa('legenda', el('i', 'azul'), u, el('i', 'vermelho'), s)), n));
  return comGrafico(c, bloco, [['cpu', COR.azul], ['sistema', COR.vermelho]], 0, (d) => { n.textContent = pct(d.cpu); u.textContent = `Usuário ${pct(d.cpu - d.sistema)}`; s.textContent = `Sistema ${pct(d.sistema)}`; });
}
function blocoMemoria(c, bloco) {
  const n = el('b', 'numero'), t = el('small');
  c.replaceChildren(caixa('topo-grafico', caixa('', el('h3', '', 'Memória'), n, t)));
  return comGrafico(c, bloco, [['memoria', COR.verde]], 0, (d, g) => {
    if (!d.memoria) return;
    n.textContent = pct(d.memoria.usado / d.memoria.total); t.textContent = `${num(d.memoria.usado / GB, 1)} de ${num(d.memoria.total / GB)} GB`;
    g.linhas[0][1] = d.pressao >= 4 ? COR.vermelho : d.pressao >= 2 ? COR.amarelo : COR.verde; // pressão de memória
  });
}
function blocoRede(c, bloco) {
  const a = el('b'), b = el('b'), w = el('small'), rotulo = (cor, t) => { const s = el('small'); s.append(el('i', cor), t); return s; };
  c.replaceChildren(caixa('topo-rede', el('h3', '', 'Internet'), w), caixa('rede-valores', caixa('', rotulo('ciano', 'Baixando'), a), caixa('', rotulo('roxo', 'Enviando'), b)));
  return comGrafico(c, bloco, [['desce', COR.ciano], ['sobe', COR.roxo]], 125e3, (d) => { a.textContent = taxa(d.rede.desce); b.textContent = taxa(d.rede.sobe); w.textContent = nomeConexao(d.rede.conexao); });
}
// Blocos que atualizam as mesmas peças em vez de redesenhar, para as animações continuarem.
const peca = (c, criar) => (c.pecas ||= criar());
const MAC = {
  nucleos: (c, d) => {
    if (!d) return;
    const p = peca(c, () => { const t = el('small'), n = caixa('nucleos', ...d.nucleos.map(() => el('i'))); c.replaceChildren(caixa('b-linha', caixa('', el('h3', '', 'Núcleos'), el('b', 'numero', String(d.nucleos.length)), t), n)); return { t, n }; });
    p.t.textContent = `Pico ${pct(Math.max(...d.nucleos))}`;
    d.nucleos.forEach((v, i) => p.n.children[i]?.style.setProperty('--n', v));
  },
  disco: (c, d) => {
    if (!d?.disco) return;
    const v = 1 - d.disco.livre / d.disco.total, p = peca(c, () => {
      const b = el('b', 'numero'), t = el('small'), a = svg('anel', [], '0 0 100 100');
      for (let i = 0; i < 2; i++) { const o = document.createElementNS(NS, 'circle'); for (const [k, x] of [['cx', 50], ['cy', 50], ['r', 42], ['pathLength', 100]]) o.setAttribute(k, x); a.append(o); }
      c.replaceChildren(caixa('b-linha', caixa('', el('h3', '', 'Disco'), b, t), a)); return { b, t, a };
    });
    p.b.textContent = pct(v); p.t.textContent = `${num(d.disco.livre / 1e9)} GB livres`; p.a.lastChild.style.setProperty('--n', v * 100); p.a.lastChild.setAttribute('class', v > .9 ? 'cheio' : '');
  },
  bateria: (c, d, t, b, bloco) => {
    if (!d) return;
    if (!d.bateria) return c.replaceChildren(el('h3', '', 'Bateria'), el('b', '', 'Este Mac não tem'));
    const p = peca(c, () => { const n = el('b', 'numero'), x = el('small'), l = caixa('liquido', svg('', 'M0 10q25-10 50 0t50 0t50 0t50 0V20H0z', '0 0 200 20')); l.firstChild.setAttribute('preserveAspectRatio', 'none'); c.replaceChildren(caixa('b-linha', caixa('', el('h3', '', 'Bateria'), n, x), caixa('pilha', l))); return { n, x, l }; });
    const { nivel, tomada, minutos: m } = d.bateria;
    p.n.textContent = pct(nivel); p.l.style.setProperty('--n', nivel); p.x.textContent = tomada ? 'Na tomada' : m ? (m < 60 ? `${m} min` : `${Math.floor(m / 60)} h ${m % 60} min`) : 'Na bateria';
    const baixa = !tomada && nivel <= .2; bloco.classList.toggle('alerta', baixa); bloco.style.setProperty('--tom', baixa ? '#ff453a' : '#30d158');
  },
  ligado: (c, d) => { if (!d) return; const m = Math.floor(d.ligado / 60), h = Math.floor(m / 60), dias = Math.floor(h / 24); c.replaceChildren(el('h3', '', 'Ligado há'), el('b', 'numero', dias ? `${dias} d ${h % 24} h` : h ? `${h} h ${m % 60} min` : `${m} min`), el('small', '', 'Sem reiniciar')); },
};
const pintarProcessos = (c, d, t) => {
  if (!d?.lista?.length) return c.replaceChildren(el('h3', '', 'Apps que mais usam'), el('small', '', 'Medindo…'));
  const topo = Math.max(.1, d.lista[0].cpu);
  c.replaceChildren(el('h3', '', 'Apps que mais usam'), ...d.lista.slice(0, { M: 2, A: 4, G: 5 }[t]).map((p) => caixa('modelo', caixa('limite-topo', el('span', '', p.nome), el('b', '', t === 'G' ? `${pct(p.cpu)}, ${p.memoria > 1e9 ? `${num(p.memoria / GB, 1)} GB` : `${num(p.memoria / 1024 ** 2)} MB`}` : pct(p.cpu))), barra(p.cpu / topo, 'azul-b'))));
};
function blocoSom(c) {
  const n = el('b', 'numero'), mudo = el('button', 'redondo'), b = barra(0);
  const agir = async (acao) => { const r = await mandar('/api/controles', { acao }); if (r.som) mostrar('controles', r.som); };
  const bt = (rotulo, id, acao) => tecla(rotulo, 'redondo', svg('gl', CONTROLES[id][1]), () => agir(acao));
  mudo.type = 'button'; mudo.onclick = () => agir('mudo');
  c.replaceChildren(caixa('b-linha', caixa('', el('h3', '', 'Volume'), n, b), bt('Diminuir volume', 'menos', 'menos'), bt('Aumentar volume', 'mais', 'mais'), mudo));
  return assinar('controles', (d) => { if (!d) return; n.textContent = d.mudo ? 'Mudo' : d.volume == null ? '–' : `${d.volume}%`; b.firstChild.style.setProperty('--n', d.mudo ? 0 : (d.volume || 0) / 100); mudo.replaceChildren(svg('gl', CONTROLES.mudo[2])); mudo.setAttribute('aria-label', d.mudo ? 'Ligar o som' : 'Silenciar'); mudo.classList.toggle('mudo', d.mudo); });
}
// A lista de apps e a tela do Mac existem uma vez só: o bloco pega emprestado e devolve ao sair.
const emprestar = (id, modulo) => (c, bloco, b, { modulos }) => {
  const no = document.getElementById(id);
  c.replaceChildren(no); no.hidden = false; modulos[modulo].ligar();
  return () => { modulos[modulo].parar(); no.hidden = true; document.getElementById('guardados').append(no); };
};

/* ---------- blocos ---------- */

// Cada bloco: [fonte de dados, aba que abre ao tocar, como pintar]
const PINTAR = {
  ...Object.fromEntries(Object.entries(INTERNET).map(([k, f]) => [k, ['internet', 'internet', f]])), ...Object.fromEntries(Object.entries(GITHUB).map(([k, f]) => [k, ['github', 'github', f]])),
  ...Object.fromEntries(Object.entries(DOLAR).map(([k, f]) => [k, ['dolar', 'dolar', f]])), ...Object.fromEntries(Object.entries(MAC).map(([k, f]) => [k, ['status', 'desempenho', f]])),
  processos: ['processos', 'desempenho', pintarProcessos],
  dolar: ['dolar', 'dolar', (c, d, t) => {
    if (!d) return c.replaceChildren(el('h3', '', 'Dólar'), el('small', '', 'Indisponível agora'));
    const lado = caixa('b-dolar-texto', el('h3', '', 'Dólar'), el('b', 'numero', reais(d.valor)), variacaoDolar(d)), g = t !== 'P' && graficoDolar(d);
    c.replaceChildren(...nos(lado, g));
  }],
  clima: ['clima', null, (c, d, t, x, n, b) => { if (!d) return c.replaceChildren(el('h3', '', 'Clima'), el('small', '', 'Indisponível agora')); const [texto, ic] = climaNoTexto(d, b); n.style.setProperty('--tom', ic.classList.contains('sol') ? '#ffd60a' : ic.classList.contains('lua') ? '#5e5ce6' : ic.classList.contains('chuva') ? '#64d2ff' : '#0a84ff'); c.replaceChildren(caixa('b-linha', caixa('', el('h3', '', d.cidade), el('b', 'numero', `${Math.round(d.temperatura)}°`), el('small', '', `${t === 'M' ? `${texto}, ` : ''}${Math.round(d.minima)}° a ${Math.round(d.maxima)}°`)), ic)); }],
  agenda: ['agenda', 'agenda', (c, d, t, b, bloco) => {
    const l = proximos(d), n = t === 'G' ? 4 : 1;
    if (!d || !d.configurada || !l.length) return c.replaceChildren(el('h3', '', 'Agenda'), el('b', '', d?.configurada ? 'Nada marcado' : 'Escolha a agenda no editor'));
    bloco.style.setProperty('--tom', /^#[0-9a-f]{6}$/i.test(l[0].cor) ? l[0].cor : '#ff453a');
    const e = l[0], quando = e.diaTodo ? nomeDoDia(e.inicio * 1000).split(',')[0] : e.inicio * 1000 <= Date.now() ? 'Agora' : meiaNoite(e.inicio * 1000) === meiaNoite() ? `Em ${faltam(e.inicio * 1000)}` : nomeDoDia(e.inicio * 1000).split(',')[0];
    c.replaceChildren(el('h3', '', quando === 'Agora' ? 'Acontecendo agora' : `A seguir, ${quando.toLowerCase()}`), ...l.slice(0, n).map(linhaEvento));
  }],
  musica: ['musica', null, (c, d, t, b, bloco) => {
    bloco.querySelector('.fundo-capa')?.remove();
    if (!d?.titulo) return c.replaceChildren(caixa('b-linha', caixa('', el('h3', '', 'Tocando agora'), el('b', '', 'Nada tocando')), icone('nota', 'apagado')));
    const texto = caixa('b-texto', el('b', '', d.titulo), caixa('b-som', d.estado === 'tocando' && caixa('ondas', el('i'), el('i'), el('i')), el('small', '', d.artista || d.app)));
    if (d.capa) { const f = el('img', 'fundo-capa'); f.alt = ''; f.src = `/api/capa?${d.capa}`; f.onerror = () => f.remove(); bloco.prepend(f); } // a capa, desfocada, dá a cor do bloco
    c.replaceChildren(t === 'G' ? caixa('b-musica', imagemCapa(d), texto, caixa('controles', tecla('Anterior', 'redondo', icone('anterior'), () => comandoMidia(d, 'anterior')), botaoTocar(d), tecla('Próxima', 'redondo', icone('proxima'), () => comandoMidia(d, 'proxima')))) : caixa('b-linha', imagemCapa(d), texto, botaoTocar(d)));
  }],
  desempenho: ['status', 'desempenho', (c, d, t) => {
    if (!d) return;
    const l = nos(['Processador', d.cpu, 'azul-b'], d.memoria && ['Memória', d.memoria.usado / d.memoria.total, d.pressao >= 4 ? 'ruim' : d.pressao >= 2 ? 'atencao' : 'boa'], d.disco && ['Disco', 1 - d.disco.livre / d.disco.total, 'roxa'], d.bateria && ['Bateria', d.bateria.nivel, d.bateria.nivel <= .2 && !d.bateria.tomada ? 'ruim' : 'boa']);
    if (t === 'M') l.splice(2, l.length - 3); // no tamanho médio: processador, memória e bateria (ou disco)
    if (c.childElementCount !== l.length) c.replaceChildren(...l.map(([n, , k]) => caixa('medida', el('small', '', n), el('b'), barra(0, k))));
    l.forEach(([, v, k], i) => { const m = c.children[i]; m.children[1].textContent = pct(v); m.children[2].className = `barra ${k}`; m.children[2].firstChild.style.setProperty('--n', v); });
  }],
  ia: ['ia', 'ia', (c, d, t) => {
    const k = iaRecente(d)[0], x = k && d[k];
    if (!x) return c.replaceChildren(el('h3', '', 'Uso de IA'), el('b', '', 'Nenhum uso ainda'));
    c.replaceChildren(caixa('b-ia', caixa('', el('h3', '', NOMES_IA[k]), el('b', 'numero', curto.format(x.hoje)), el('small', '', 'tokens hoje')), ...(x.limites.length ? [caixa('b-limites', ...x.limites.slice(0, 2).map((l) => (t === 'G' ? limiteIa(l) : caixa('limite', caixa('limite-topo', el('span', '', l.nome), el('b', '', pct(l.uso))), barra(l.uso, l.uso > .9 ? 'ruim' : l.uso > .7 ? 'atencao' : 'boa')))))] : [])));
  }],
  internet: ['internet', 'internet', (c, d, t) => c.replaceChildren(...nos(el('h3', d?.online === false ? 'fora' : 'on', d?.online === false ? 'Sem internet' : 'Internet'), el('b', 'numero', d?.atraso == null ? '–' : `${num(d.atraso)} ms`), d && t === 'M' && el('small', '', `Baixando ${taxa(d.vazao.desce)}, enviando ${taxa(d.vazao.sobe)}`)))],
  github: ['github', 'github', (c, d, t) => c.replaceChildren(...(d?.semanas ? [caixa('limite-topo', el('h3', '', 'GitHub'), el('small', '', `${num(d.hoje)} hoje`)), quadros(d.semanas.slice(t === 'G' ? -26 : -34))] : [el('h3', '', 'GitHub'), el('b', '', d?.erro || 'Conecte no editor')]))],
};
// Mede os blocos. Feito aqui, e não no CSS, para funcionar também em navegadores de celulares antigos.
const medidor = new ResizeObserver((l) => { for (const { target: t, contentRect: r } of l) { t.style.setProperty('--w', `${r.width}px`); t.style.setProperty('--h', `${r.height}px`); t.classList.toggle('baixo', r.height < 46); } });
// Cor do relógio conforme a hora: amanhecer, dia, entardecer e noite.
const corDaHora = (h) => (h >= 5 && h < 8 ? ['#ff9f0a', '#ff6482'] : h >= 8 && h < 17 ? ['#0a84ff', '#64d2ff'] : h >= 17 && h < 19 ? ['#ff6b3d', '#bf5af2'] : ['#5e5ce6', '#0a84ff']);
function blocoRelogio(c, bloco) {
  const h = el('span'), m = el('span'), d = el('small', 'data'), dia = el('span'), mes = el('span'), seg = el('i', 'segundos');
  const horas = el('b', 'horas'); horas.append(h, el('i', 'pontos', ':'), m);
  d.append(dia, mes); c.replaceChildren(horas, d); bloco.append(seg);
  const andar = () => {
    const a = new Date(), [hh, mm] = hora(a).split(':');
    if (m.textContent !== mm) { if (m.textContent) { m.classList.remove('virar'); void m.offsetWidth; m.classList.add('virar'); } m.textContent = mm; }
    h.textContent = hh;
    dia.textContent = maiuscula(a.toLocaleDateString('pt-BR', { weekday: 'long' })) + (bloco.classList.contains('t-M') ? '' : ', ');
    mes.textContent = a.toLocaleDateString('pt-BR', { day: 'numeric', month: 'long' });
    seg.classList.toggle('volta', a.getSeconds() === 0); seg.style.setProperty('--n', a.getSeconds() / 59);
    const [x, y] = corDaHora(a.getHours()); bloco.style.setProperty('--tom', x); bloco.style.setProperty('--tom2', y);
  };
  andar();
  const t = setInterval(andar, 1000);
  return () => clearInterval(t);
}
function blocoTimer(c, bloco, b) {
  const [minutos] = numeros(b);
  let d = null, em = 0, estado;
  const tempo = el('b', 'numero'), texto = el('small'), anel = svg('anel-mini', [], '0 0 100 100'), lugar = caixa('botao-anel', anel);
  for (const k of ['', 'cheio']) { const o = document.createElementNS(NS, 'circle'); for (const [a, v] of [['cx', 50], ['cy', 50], ['r', 46], ['pathLength', 100], ['class', k]]) o.setAttribute(a, v); anel.append(o); }
  c.replaceChildren(caixa('b-linha', caixa('', el('h3', '', 'Timer'), tempo, texto), lugar));
  const andar = () => {
    if (!d) return;
    const ativo = ['rodando', 'pausado'].includes(d.estado), r = ativo ? restante(d, em) : 0;
    tempo.textContent = ativo ? relogio(r) : relogio(minutos * 6e4);
    tempo.classList.toggle('longo', tempo.textContent.length > 5);
    anel.style.setProperty('--n', ativo && d.total ? r / d.total * 100 : 0);
    anel.classList.toggle('zerado', !r);
    bloco.classList.toggle('rodando', d.estado === 'rodando'); bloco.classList.toggle('acabando', d.estado === 'rodando' && r < 6e4);
    if (d.estado === estado) return;
    estado = d.estado;
    texto.textContent = { pausado: 'Pausado', rodando: 'Rodando' }[estado] || 'Pronto';
    lugar.querySelector('button')?.remove();
    lugar.append(tecla(estado === 'rodando' ? 'Pausar timer' : 'Iniciar timer', 'redondo', icone(estado === 'rodando' ? 'pausa' : 'tocar'), () => (estado === 'rodando' ? comandoTimer('pausar') : estado === 'pausado' ? comandoTimer('continuar') : comandoTimer('iniciar', minutos))));
  };
  const largar = assinar('timer', (x, t) => { if (x) { d = x; em = t; andar(); } }), t = setInterval(andar, 500);
  return () => { clearInterval(t); largar(); };
}
// Blocos com vida própria; os outros só redesenham quando o dado muda (PINTAR).
const VIVOS = { relogio: blocoRelogio, timer: blocoTimer, timeranel: blocoTimerAnel, minutos: blocoMinutos, agendatoda: blocoAgendaToda, cpu: blocoCpu, memoria: blocoMemoria, rede: blocoRede, som: blocoSom, abertos: emprestar('abertos', 'abertos'), tela: emprestar('acesso', 'tela'), ...Object.fromEntries(Object.entries(IA).map(([k, f]) => [k, blocoIa(f)])) };
const DESTINO = { timer: 'timer', cpu: 'desempenho', memoria: 'desempenho', rede: 'internet', ialimites: 'ia', iasemana: 'ia', iamodelos: 'ia' };
const COM_TOQUE = ['timeranel', 'minutos', 'agendatoda', 'abertos', 'tela', 'som', 'velocidade', 'iahoje']; // o toque é do conteúdo, não abre outra aba
function paginaBlocos(s, aba, ajuda) {
  const desfazer = [];
  if (!aba.blocos.length) { s.replaceChildren(vazia('Aba vazia', 'Adicione blocos no editor, no Mac.')); return () => {}; }
  s.replaceChildren(...aba.blocos.map((b, i) => {
    const c = el('div', 'b-corpo'), toca = COM_TOQUE.includes(b.tipo), n = caixa(`b-inicio vidro-base tom tom-${b.tipo} b-${b.tipo} t-${b.tam}${toca ? ' com-toque' : ''}`), destino = DESTINO[b.tipo] || PINTAR[b.tipo]?.[1];
    if (!toca && destino && destino !== aba.tipo && ajuda.existe(destino)) n.append(tecla(`Abrir ${BLOCOS[b.tipo][0]}`, 'ir', '', () => ajuda.irPara(destino)));
    n.append(c); n.style.setProperty('--i', i); medidor.observe(c); desfazer.push(() => medidor.unobserve(c));
    c.montar = () => {
      if (VIVOS[b.tipo]) return desfazer.push(VIVOS[b.tipo](c, n, b, ajuda));
      const [fonte, , pintar] = PINTAR[b.tipo]; let antes; // só redesenha quando algo muda, para as animações não recomeçarem
      desfazer.push(assinar(fonte, (d) => { const k = JSON.stringify(d) + (b.tipo === 'agenda' ? Math.floor(Date.now() / 6e4) : ''); if (k === antes) return; antes = k; pintar(c, d, b.tam, b, n, ajuda.biblioteca); }));
    };
    return n;
  }));
  // Os lugares para deitado e em pé ficam prontos; o CSS escolhe conforme a posição do celular.
  const emPe = aba.blocos.map((b) => (b.tipo === 'relogio' && b.tam === 'G' ? { ...b, tam: 'M' } : b));
  for (const [sufixo, lugar] of [['d', encaixar(aba.blocos, 4)], ['p', encaixar(emPe, 2)]]) {
    s.style.setProperty(`--linhas-${sufixo}`, Math.max(1, ...(lugar || []).map((p) => p.y + p.a)));
    [...s.children].forEach((n, i) => { const p = lugar?.[i]; n.style.setProperty(`--lugar-${sufixo}`, p ? `${p.y + 1} / ${p.x + 1} / span ${p.a} / span ${p.l}` : 'auto'); });
  }
  for (const n of s.children) n.lastElementChild.montar?.(); // só depois de estarem na tela, com tamanho
  return () => { for (const f of desfazer) f(); };
}

/* ---------- ligar e desligar ---------- */

const PAGINAS = { blocos: paginaBlocos, controles: paginaControles };
export function criarPaginas(ajuda) {
  return Object.fromEntries(Object.entries(PAGINAS).map(([tipo, montar]) => {
    let desmontar = null;
    const parar = () => { desmontar?.(); desmontar = null; };
    return [tipo, { ligar(aba, secao) { parar(); desmontar = montar(secao, aba, ajuda); }, parar }];
  }));
}
