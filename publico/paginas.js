import { el, pedir, avisar, encaixar, animarToque, criarControle, trocarDesenho, BLOCOS, NUMEROS, CONTROLES, COTACOES_FABRICA, SIGLAS, CABEM } from '/comum.js';
import { assinar, buscarJa, mostrar } from '/fontes.js';
import { iconeAberto } from '/abertos.js';
import { abrirDetalhe, temDetalhe } from '/detalhes.js';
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
// Dia escolhido no calendário; os compromissos acompanham.
let diaEscolhido = meiaNoite();
const seguidores = new Set();
const escolherDia = (t) => { diaEscolhido = meiaNoite(t); for (const f of seguidores) f(); };
const doDia = (l, dia) => l.filter((e) => e.inicio * 1000 < dia + 864e5 && (e.fim * 1000 > dia || (e.fim === e.inicio && e.inicio * 1000 >= dia)));
const corEvento = (e) => (/^#[0-9a-f]{6}$/i.test(e.cor) ? e.cor : '#ff453a');
const dataCurta = (t) => new Date(t).toLocaleDateString('pt-BR', { weekday: 'short', day: 'numeric', month: 'short' }).replace(/\./g, '');
// Sem agenda ligada: mostra como conectar Google ou Apple.
function semAgenda(c, d, t) {
  const b = tecla('Conectar agenda', 'botao principal', 'Conectar', () => abrirLogin());
  if (!d) return c.replaceChildren(el('h3', '', 'Agenda'), el('small', '', 'O Mac não respondeu'));
  if (d.avisos.includes('permissao')) return c.replaceChildren(el('h3', '', 'Agenda'), el('p', 'nota', t === 'P' ? 'Libere o Calendário no Mac' : AVISO_AGENDA.permissao));
  c.replaceChildren(caixa('sem-agenda', ...nos(t === 'G' && svg('gl icone-agenda', 'M4 6h16v14H4zM4 10h16M8 3v5M16 3v5'), el('h3', '', t === 'G' ? 'Conecte a sua agenda' : 'Agenda'), t !== 'P' && el('p', 'nota', 'Google Agenda ou Calendário do iCloud.'), b)));
}
let login;
function abrirLogin() {
  if (!login) {
    login = el('dialog', 'menu login-agenda'); login.tabIndex = -1; login.setAttribute('aria-label', 'Conectar agenda');
    const nota = el('p', 'nota', 'Escolha a conta. O Mac abre a tela de entrada da conta; entre nela e ligue Calendários.');
    const conta = (id, titulo, texto) => { const b = el('button', `opcao-menu conta-${id}`); b.append(el('b', '', titulo), el('small', '', texto)); b.onclick = async () => { b.disabled = true; const r = await mandar('/api/agenda/conectar', { conta: id }); b.disabled = false; if (r.ok) { nota.textContent = r.mensagem; buscarJa('agenda'); } }; return b; };
    const fechar = el('button', 'botao', 'Fechar'); fechar.onclick = () => login.close();
    login.append(el('h2', '', 'Conectar agenda'), conta('google', 'Entrar com Google', 'Google Agenda, pela conta Google no Mac'), conta('apple', 'Entrar com Apple', 'Calendário do iCloud, pela conta Apple no Mac'), nota, fechar);
    login.onclick = (e) => { if (e.target === login) login.close(); };
    document.body.append(login);
  }
  login.showModal(); login.focus();
}
function blocoCalendario(c, bloco, b) {
  let d = null, mes = new Date(new Date().getFullYear(), new Date().getMonth(), 1);
  const pintar = () => {
    if (!d || !d.configurada) return semAgenda(c, d, b.tam);
    const hoje = meiaNoite(), l = d.eventos || [];
    const marcas = (dia) => { const k = caixa('marcas', ...[...new Set(doDia(l, dia).map(corEvento))].slice(0, 3).map((cor) => { const i = el('i'); i.style.background = cor; return i; })); return k; };
    const botaoDia = (dia, fora) => {
      const x = tecla(new Date(dia).toLocaleDateString('pt-BR', { day: 'numeric', month: 'long' }), `dia${dia === hoje ? ' hoje' : ''}${dia === diaEscolhido ? ' escolhido' : ''}${fora ? ' outro-mes' : ''}`, el('b', '', String(new Date(dia).getDate())), () => { escolherDia(dia); pintar(); });
      x.append(marcas(dia)); return x;
    };
    if (b.tam === 'P') { // como o widget de data do iPhone
      const n = doDia(l, hoje).length, prox = proximos(d)[0];
      return c.replaceChildren(el('small', 'dia-semana', new Date().toLocaleDateString('pt-BR', { weekday: 'long' })), el('b', 'numero dia-grande', String(new Date().getDate())), el('small', '', n ? `${n} ${n > 1 ? 'compromissos' : 'compromisso'} hoje` : prox ? `${prox.titulo}` : 'Nada marcado'));
    }
    if (b.tam === 'M') { // a semana
      const ini = hoje - new Date(hoje).getDay() * 864e5, dias = Array.from({ length: 7 }, (_, i) => new Date(ini).setDate(new Date(ini).getDate() + i));
      return c.replaceChildren(caixa('cal-topo', el('h3', '', maiuscula(new Date().toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' })))), caixa('semana', ...dias.map((dia) => { const x = botaoDia(dia); x.prepend(el('small', '', maiuscula(new Date(dia).toLocaleDateString('pt-BR', { weekday: 'short' }).slice(0, 3)))); return x; })));
    }
    const ini = new Date(mes); ini.setDate(1 - ini.getDay());
    const dias = Array.from({ length: 42 }, (_, i) => new Date(ini.getFullYear(), ini.getMonth(), ini.getDate() + i).getTime());
    const semanas = dias[35] >= new Date(mes.getFullYear(), mes.getMonth() + 1, 1).getTime() ? 5 : 6;
    const ir = (n) => { mes = new Date(mes.getFullYear(), mes.getMonth() + n, 1); pintar(); };
    const atual = mes.getMonth() === new Date().getMonth() && mes.getFullYear() === new Date().getFullYear();
    const topo = caixa('cal-topo', el('h3', '', maiuscula(mes.toLocaleDateString('pt-BR', { month: 'long', ...(b.tam === 'G' ? { year: 'numeric' } : {}) }))), caixa('cal-setas', ...nos(!atual && tecla('Voltar para hoje', 'redondo pequeno hoje-bt', el('span', '', 'Hoje'), () => { mes = new Date(new Date().getFullYear(), new Date().getMonth(), 1); escolherDia(Date.now()); pintar(); }), tecla('Mês anterior', 'redondo pequeno', svg('gl', 'M15 5l-7 7 7 7'), () => ir(-1)), tecla('Próximo mês', 'redondo pequeno', svg('gl', 'M9 5l7 7-7 7'), () => ir(1)))));
    const grade = caixa('mes', ...['D', 'S', 'T', 'Q', 'Q', 'S', 'S'].map((x) => el('small', 'letra-dia', x)), ...dias.slice(0, semanas * 7).map((dia) => botaoDia(dia, new Date(dia).getMonth() !== mes.getMonth())));
    grade.style.setProperty('--semanas', semanas);
    c.replaceChildren(topo, grade);
  };
  seguidores.add(pintar);
  const largar = assinar('agenda', (x) => { d = x; pintar(); });
  const t = setInterval(() => { if (meiaNoite() !== meiaNoite(Date.now() - 6e4)) pintar(); }, 6e4);
  return () => { seguidores.delete(pintar); largar(); clearInterval(t); };
}
function blocoAgendaToda(c, bloco, b) {
  let d = null;
  const pintar = () => {
    if (!d || !d.configurada) return semAgenda(c, d, b.tam);
    const l = d.eventos || [], hoje = meiaNoite(), dia = diaEscolhido, doDiaL = doDia(l, dia).filter((e) => dia !== hoje || e.fim * 1000 > Date.now() || e.diaTodo);
    const titulo = dia === hoje ? 'Hoje' : dia === hoje + 864e5 ? 'Amanhã' : maiuscula(dataCurta(dia));
    const avisos = d.avisos.filter((a) => a !== 'permissao' || !l.length).map((a) => el('p', 'nota', AVISO_AGENDA[a] || `Não consegui atualizar ${a}.`));
    if (b.tam === 'P') {
      const e = doDiaL[0];
      return c.replaceChildren(el('h3', '', titulo), el('b', 'numero', String(doDiaL.length)), el('small', '', e ? `${e.diaTodo ? 'Dia todo' : hora(e.inicio * 1000)} ${e.titulo}` : 'Nada marcado'));
    }
    const depois = l.filter((e) => e.inicio * 1000 >= dia + 864e5).slice(0, 12);
    const linhas = doDiaL.length ? doDiaL.map(linhaEvento) : [el('p', 'nota vazio-dia', dia === hoje ? 'Nada mais hoje.' : 'Nada marcado neste dia.')];
    const lista = caixa('lista-agenda', ...avisos, caixa('cab-agenda', el('h3', '', titulo), el('small', '', `${doDiaL.length || 'Nenhum'} ${doDiaL.length === 1 ? 'compromisso' : 'compromissos'}`)), ...linhas,
      ...nos(b.tam !== 'M' && depois.length && el('h3', 'proximos-titulo', 'Próximos')), ...(b.tam !== 'M' ? depois.map((e) => { const x = linhaEvento(e); x.querySelector('.quando b').textContent = maiuscula(dataCurta(e.inicio * 1000)).split(' ').slice(0, 2).join(' '); x.querySelector('.quando small')?.replaceWith(el('small', '', e.diaTodo ? 'Dia todo' : hora(e.inicio * 1000))); return x; }) : []));
    c.replaceChildren(lista);
  };
  seguidores.add(pintar);
  const largar = assinar('agenda', (x) => { d = x; pintar(); });
  return () => { seguidores.delete(pintar); largar(); };
}

/* ---------- timer ---------- */

const comandoTimer = async (acao, minutos, segundos) => { const r = await mandar('/api/timer', { acao, minutos, segundos }); if (r.ok) mostrar('timer', r); };
const restante = (d, em) => (d.estado === 'rodando' ? Math.max(0, d.resta - (Date.now() - em)) : d.resta);
// Rodas de horas, minutos e segundos, como no Timer do iPhone. O último tempo escolhido fica guardado.
const lerRodas = () => { try { const v = JSON.parse(localStorage.getItem('timer-rodas')); if (Array.isArray(v) && v.length === 3) return v; } catch { /* sem armazenamento */ } return [0, 5, 0]; };
const guardarRodas = (v) => { try { localStorage.setItem('timer-rodas', JSON.stringify(v)); } catch { /* sem armazenamento */ } };
function criarRodas(aoMudar) {
  const valor = lerRodas();
  const rodas = [[24, 'h'], [60, 'min'], [60, 's']].map(([n, rotulo], k) => {
    const r = el('div', 'roda'), lista = el('div', 'roda-lista');
    lista.append(...Array.from({ length: n }, (_, i) => el('span', '', String(i))));
    r.append(lista, el('i', 'roda-rotulo', rotulo));
    let espera, ajustando = 0;
    const ler = () => { const alt = lista.firstChild.offsetHeight || 1, i = Math.max(0, Math.min(n - 1, Math.round(lista.scrollTop / alt))); for (const [j, x] of [...lista.children].entries()) x.classList.toggle('certo', j === i); return i; };
    lista.addEventListener('scroll', () => { ler(); clearTimeout(espera); if (Date.now() < ajustando) return; espera = setTimeout(() => { const i = ler(); if (valor[k] !== i) { valor[k] = i; guardarRodas(valor); navigator.vibrate?.(5); aoMudar(valor); } }, 140); }, { passive: true });
    r.pronto = () => { ajustando = Date.now() + 300; const alt = lista.firstChild.offsetHeight || 0, pad = `${Math.max(0, (lista.clientHeight - alt) / 2)}px`; lista.style.paddingTop = lista.style.paddingBottom = pad; lista.scrollTop = valor[k] * alt; ler(); };
    new ResizeObserver(() => r.pronto()).observe(lista);
    return r;
  });
  const caixaRodas = caixa('rodas', ...rodas);
  caixaRodas.valor = valor; caixaRodas.pronto = () => rodas.forEach((r) => r.pronto());
  return caixaRodas;
}
const segundosDas = ([h, m, s]) => h * 3600 + m * 60 + s;
function blocoTimerAnel(s, bloco, b) {
  let d = null, em = 0, estado = '', rodas = null;
  const anel = svg('anel-timer', [], '0 0 200 200'), tempo = el('b', 'tempo'), texto = el('small');
  for (const c of ['', 'cheio']) { const k = document.createElementNS(NS, 'circle'); for (const [a, v] of [['cx', 100], ['cy', 100], ['r', 90], ['pathLength', 100], ['class', c]]) k.setAttribute(a, v); anel.append(k); }
  const comandos = caixa('timer-comandos');
  const andar = () => {
    if (!d) return;
    const ativo = ['rodando', 'pausado'].includes(d.estado);
    if (ativo) {
      const r = restante(d, em);
      tempo.textContent = relogio(r);
      tempo.classList.toggle('longo', tempo.textContent.length > 5);
      anel.style.setProperty('--n', d.total ? r / d.total * 100 : 0);
      anel.classList.toggle('zerado', !r);
    }
    bloco.classList.toggle('rodando', d.estado === 'rodando');
    if (d.estado === estado) return;
    estado = d.estado;
    const bt = (t, a, classe = 'botao') => tecla(t, classe, t, () => comandoTimer(a));
    if (ativo) {
      texto.textContent = estado === 'pausado' ? 'Pausado' : 'Rodando';
      comandos.replaceChildren(bt('Cancelar', 'parar', 'botao timer-cancelar'), ...nos(b.tam !== 'P' && bt('+1 min', 'somar')), estado === 'rodando' ? bt('Pausar', 'pausar', 'botao timer-pausar') : bt('Continuar', 'continuar', 'botao timer-iniciar'));
      s.replaceChildren(caixa('timer-anel', anel, caixa('timer-centro', tempo, texto)), comandos);
      rodas = null;
    } else {
      const iniciar = tecla('Iniciar', 'botao timer-iniciar', 'Iniciar', () => { const n = segundosDas(rodas.valor); if (!n) return avisar('Escolha um tempo', false); comandoTimer('iniciar', undefined, n); });
      if (b.tam === 'P') { // pequeno demais para as rodas: mostra o último tempo e um botão
        const v = lerRodas(), n = segundosDas(v) || 300;
        rodas = { valor: v };
        s.replaceChildren(caixa('timer-pequeno', caixa('', el('h3', '', 'Timer'), el('b', 'numero', relogio(n * 1000))), tecla('Iniciar', 'redondo timer-play', icone('tocar'), () => comandoTimer('iniciar', undefined, n))));
        return;
      }
      rodas = criarRodas(() => {});
      s.replaceChildren(rodas, caixa('timer-comandos', iniciar));
      requestAnimationFrame(() => rodas.pronto());
    }
  };
  const largar = assinar('timer', (x, t) => { if (x) { d = x; em = t; andar(); } }), t = setInterval(andar, 250);
  return () => { clearInterval(t); largar(); };
}
const numeros = (b) => b.numeros || NUMEROS[b.tipo][1];
function blocoMinutos(s, bloco, b) {
  const l = numeros(b);
  const vez = b.tam === 'P' ? l.slice(0, 4) : l, nome = (m) => (m >= 60 && m % 60 === 0 ? [String(m / 60), 'h'] : [String(m), 'min']);
  s.style.setProperty('--colunas', b.tam === 'M' ? vez.length : b.tam === 'G' ? Math.min(vez.length, vez.length > 6 ? 4 : 3) : 2);
  s.replaceChildren(el('h3', '', 'Atalhos'), caixa('timer-grade', ...vez.map((m) => { const [n, u] = nome(m), x = el('b', '', n); x.append(el('small', '', u)); return tecla(`${m} minutos`, 'minutos', x, () => comandoTimer('iniciar', m)); })));
  return () => {};
}
// Fica ligado em qualquer aba: mostra o tempo na barra e a tela cheia quando acaba.
export function vigiarTimer() {
  const tela = document.getElementById('fim-timer');
  let d = null, em = 0, visto = Number(sessionStorage.getItem('timer-visto')) || 0;
  const andar = () => { const s = document.querySelector('[role=tab][data-tipo-aba=timer]'); if (!s) return; if (d && ['rodando', 'pausado'].includes(d.estado)) s.dataset.tempo = relogio(restante(d, em)); else delete s.dataset.tempo; }; // aparece como selo no ícone da barra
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
  iahoje: (c, d, t) => {
    const opcoes = Object.keys(NOMES_IA).filter((k) => iaDados[k]);
    const troca = opcoes.length > 1 && (t === 'M' || t === 'G') ? caixa('troca', ...opcoes.map((k) => { const x = tecla(NOMES_IA[k], '', NOMES_IA[k], () => { iaEscolhida = k; for (const f of pintoresIa) f(); }); x.setAttribute('aria-pressed', k === iaEscolhida); return x; })) : el('h3', '', NOMES_IA[iaEscolhida]);
    c.replaceChildren(caixa('', troca, el('b', 'numero', curto.format(d.hoje)), el('small', '', 'tokens hoje')), caixa('ia-fatos', ...[['Última hora', curto.format(d.hora)], ['Respostas', num(d.respostas)]].map(([a, b]) => caixa('', el('small', '', a), el('b', '', b)))));
  },
  ialimites: (c, d) => c.replaceChildren(...(d.limites.length ? d.limites.map(limiteIa) : [el('h3', '', 'Limites do plano'), el('p', 'nota', iaEscolhida === 'claude' ? 'O Claude Code não grava os limites no Mac.' : 'Aparecem na próxima resposta do Codex.')])),
  iasemana: (c, d, t) => {
    const pico = Math.max(...d.dias.map((x) => x.total), 1);
    const curta = (x, i) => { const n = i === 6 ? 'Hoje' : maiuscula(new Date(x.dia).toLocaleDateString('pt-BR', { weekday: 'short' }).slice(0, 3)); return t === 'M' || t === 'G' ? n : n[0]; };
    c.replaceChildren(el('h3', '', t === 'P' ? '7 dias' : 'Últimos 7 dias'), caixa('barras', ...d.dias.map((x, i) => { const k = caixa('coluna', el('small', '', x.total && (t === 'M' || t === 'G') ? curto.format(x.total) : ''), el('i'), el('span', '', curta(x, i))); k.style.setProperty('--n', x.total / pico); return k; })));
  },
  iamodelos: (c, d, t) => { const topo = d.modelos[0]?.total || 1; c.replaceChildren(el('h3', '', 'Modelos hoje'), ...(d.modelos.length ? d.modelos.slice(0, t === 'M' ? 2 : 4).map((m) => caixa('modelo', caixa('limite-topo', el('span', '', m.nome), el('b', '', curto.format(m.total))), barra(m.total / topo, 'roxa'))) : [el('p', 'nota', 'Nenhum uso hoje.')])); },
};

/* ---------- internet ---------- */

const mega = (v) => `${num(v / 1e6, v < 1e7 ? 1 : 0)} Mb/s`;
const situacao = (d) => el('h3', d?.online === false ? 'fora' : 'on', !d || d.online === null ? 'Medindo…' : d.online ? 'Conectado' : 'Sem internet');
const ms = (v) => (v == null ? '–' : `${num(v)} ms`);
const fato = (a, b) => caixa('fato', el('small', '', a), el('b', '', b));
const INTERNET = {
  conexao: (c, d, t) => c.replaceChildren(caixa('fato', situacao(d), el('small', '', d?.conexao ? nomeConexao(d.conexao) : '')), fato('Atraso', ms(d?.atraso)), ...nos(t !== 'P' && fato('Perda', d ? pct(d.perda) : '–'), (t === 'G' || t === 'A') && fato('Variação', ms(d?.variacao)))),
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
  gitfatos: doGithub((c, d, t) => c.replaceChildren(...[['Hoje', d.hoje], ['Dias seguidos', d.atual], ['Recorde', d.maior], ...d.tipos.slice(0, 3)].slice(0, { P: 2, M: 3, A: 4, G: 6 }[t]).map(([a, b]) => fato(a, num(b))))),
  gitrepos: doGithub((c, d, t) => { const topo = Math.max(1, ...d.repos.map((r) => r.total)); c.replaceChildren(el('h3', '', 'Onde você mais trabalhou'), ...(d.repos.length ? d.repos.slice(0, { P: 1, M: 2, A: 4, G: 5 }[t]).map((r) => caixa('modelo', caixa('limite-topo', el('span', '', r.nome), el('b', '', num(r.total))), barra(r.total / topo, 'boa'))) : [el('p', 'nota', 'Nenhum commit neste ano.')])); }),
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
  dolardia: (c, d, t) => (d ? c.replaceChildren(...nos(t === 'G' && el('h3', 'titulo-cheio', 'Dólar hoje'), fato(t === 'P' ? 'Máxima' : 'Máxima do dia', d.maxima ? reais(d.maxima, 3) : '–'), fato(t === 'P' ? 'Mínima' : 'Mínima do dia', d.minima ? reais(d.minima, 3) : '–'), t !== 'P' && fato('Atualizado', quandoDolar(d.em)))) : semDolar(c)),
  dolarmes: (c, d) => {
    if (!d) return semDolar(c);
    const l = d.dias.map((x) => x.valor);
    c.replaceChildren(caixa('limite-topo', el('h3', '', 'Dólar no último mês'), ...nos(l.length && el('small', '', `De ${reais(Math.min(...l))} a ${reais(Math.max(...l))}`))), graficoDolar(d) || el('p', 'nota', 'O Banco Central não respondeu. O gráfico volta depois.'));
  },
  dolarcontas: (c, d, t, b) => (d ? c.replaceChildren(el('h3', '', 'Em reais'), ...numeros(b).map((n) => caixa('limite-topo', el('span', '', `US$ ${num(n)}`), el('b', '', reais(n * d.valor))))) : semDolar(c)),
};

/* ---------- cotações ---------- */

const fixo = (v, casas) => v.toLocaleString('pt-BR', { minimumFractionDigits: casas, maximumFractionDigits: casas });
const pontos = (v) => v.toLocaleString('pt-BR', { maximumFractionDigits: v < 1000 ? 2 : 0 });
const valorCotacao = (x) => (x.tipo === 'dolar' ? `US$ ${fixo(x.valor, 2)}` : x.tipo === 'bolsa' ? pontos(x.valor) : reais(x.valor, x.valor >= 1000 ? 0 : x.valor < 10 ? 3 : 2));
function linhaMini(serie, sobe) {
  if (serie.length < 3) return null;
  const a = Math.min(...serie), b = Math.max(...serie), p = serie.map((v, i) => `${(i / (serie.length - 1) * 100).toFixed(1)} ${(28 - (v - a) / (b - a || 1) * 26).toFixed(1)}`).join('L');
  const g = svg(`linha-mini ${sobe ? 'subiu' : 'desceu'}`, `M${p}`, '0 0 100 30'); g.setAttribute('preserveAspectRatio', 'none');
  return g;
}
function cartaoCotacao(x) {
  const v = el('small', x.variacao < 0 ? 'desceu' : 'subiu', `${x.variacao < 0 ? '▼' : '▲'} ${num(Math.abs(x.variacao), 2)}%`);
  return caixa(`cotacao${x.variacao < 0 ? ' cai' : ''}`, caixa('cot-topo', el('span', '', x.nome), ...nos(x.aberto === false && el('i', 'fechado', 'Fechado'))), el('b', '', valorCotacao(x)), caixa('cot-baixo', v, ...nos(linhaMini(x.serie, x.variacao >= 0))));
}
// Mostra as cotações escolhidas; se forem mais do que cabem, troca de página a cada 6 segundos.
function blocoCotacoes(c, bloco, b) {
  const lista = b.itens || COTACOES_FABRICA, cabem = Math.min(CABEM[b.tam], lista.length), paginas = Math.ceil(lista.length / cabem);
  let d = null, pagina = 0;
  bloco.style.setProperty('--n', cabem);
  const pintar = () => {
    if (!d) return c.replaceChildren(el('h3', '', 'Cotações'), el('small', '', 'Carregando…'));
    const vez = lista.slice(pagina * cabem, pagina * cabem + cabem).map((id) => d.itens[id]).filter(Boolean);
    if (!vez.length) return c.replaceChildren(el('h3', '', 'Cotações'), el('small', '', 'Indisponível agora'));
    const g = caixa('grade-cotacoes', ...vez.map(cartaoCotacao));
    c.replaceChildren(g, ...nos(paginas > 1 && caixa('pontinhos', ...Array.from({ length: paginas }, (_, i) => el('i', i === pagina ? 'ativo' : '')))));
  };
  const largar = assinar('cotacoes', (x) => { if (x) { d = x; pintar(); } }), t = paginas > 1 && setInterval(() => { pagina = (pagina + 1) % paginas; pintar(); }, 6000);
  pintar();
  return () => { largar(); clearInterval(t); };
}

// Painel de mercado, no jeito dos terminais de bolsa: tabela densa e, no tamanho grande, o gráfico do ativo tocado.
let ativoMercado = null;
const CASAS = { moeda: 4, cripto: 0, dolar: 2, bolsa: 2 };
const sinal = (v, casas) => `${v < 0 ? '−' : '+'}${fixo(Math.abs(v), casas)}`;
function graficoMercado(x) {
  if (x.serie.length < 3) return el('p', 'nota', 'Sem gráfico para hoje ainda.');
  const vs = x.anterior ? [...x.serie, x.anterior] : x.serie, a = Math.min(...vs), b = Math.max(...vs), y = (v) => (96 - (v - a) / (b - a || 1) * 92).toFixed(2);
  const linha = `M${x.serie.map((v, i) => `${(i / (x.serie.length - 1) * 100).toFixed(2)} ${y(v)}`).join('L')}`;
  const g = svg('', [`${linha}L100 100L0 100Z`, linha, ...(x.anterior ? [`M0 ${y(x.anterior)}H100`] : [])], '0 0 100 100');
  g.setAttribute('preserveAspectRatio', 'none');
  ['area', 'traco', 'ontem'].forEach((k, i) => g.children[i]?.setAttribute('class', k));
  return caixa('mer-grafico', g, el('span', 'alto', fixo(b, CASAS[x.tipo])), el('span', 'baixo', fixo(a, CASAS[x.tipo])));
}
function blocoMercado(c, bloco, b) {
  const grande = b.tam === 'G', todas = b.itens || COTACOES_FABRICA, lista = grande ? todas : todas.slice(0, { P: 3, M: 3, A: 8 }[b.tam]), antes = {};
  const tabela = caixa('mer-tabela'), ficha = caixa('mer-ficha'), situacao = el('span');
  let d = null;
  const pintar = () => {
    const vez = lista.filter((id) => d?.itens[id]);
    if (!vez.length) return c.replaceChildren(el('h3', '', 'Mercado'), el('small', '', d ? 'Indisponível agora' : 'Carregando…'));
    if (!vez.includes(ativoMercado)) ativoMercado = vez.includes('ibov') ? 'ibov' : vez[0];
    const rolagem = tabela.scrollTop;
    tabela.replaceChildren(...vez.map((id) => {
      const x = d.itens[id], cor = x.variacao < 0 ? 'desceu' : 'subiu', l = el(grande ? 'button' : 'div', `mer-linha${grande && id === ativoMercado ? ' ativa' : ''}${x.aberto === false ? ' fechada' : ''}`);
      const valor = el('span', 'mer-valor', fixo(x.valor, CASAS[x.tipo]));
      if (antes[id] && antes[id] !== x.valor) valor.classList.add('mudou'); // pisca quando o preço muda
      antes[id] = x.valor;
      l.append(...nos(el('b', '', SIGLAS[id]), grande && el('span', 'mer-nome', x.nome), b.tam !== 'P' && valor, el('span', `mer-var ${cor}`, `${sinal(x.variacao, 2)}%`)));
      if (grande) { l.type = 'button'; l.setAttribute('aria-label', `${x.nome}, ${valorCotacao(x)}, ${sinal(x.variacao, 2)}%`); l.setAttribute('aria-pressed', id === ativoMercado); l.onclick = () => { ativoMercado = id; navigator.vibrate?.(8); pintar(); }; }
      return l;
    }));
    if (!grande) return c.replaceChildren(tabela);
    const x = d.itens[ativoMercado], cor = x.variacao < 0 ? 'desceu' : 'subiu', casas = CASAS[x.tipo], v = (n) => (n ? fixo(n, casas) : '–');
    const dado = (nome, valor) => caixa('mer-dado', el('span', '', nome), el('b', '', valor));
    ficha.className = `mer-ficha ${cor}`;
    ficha.replaceChildren(
      caixa('mer-titulo', el('b', '', x.nome), el('span', '', x.aberto === false ? `${x.onde}, fechado` : x.onde)),
      caixa('mer-preco', el('b', '', valorCotacao(x)), el('span', cor, `${x.anterior ? `${sinal(x.valor - x.anterior, casas)}  ` : ''}${sinal(x.variacao, 2)}%`)),
      graficoMercado(x),
      caixa('mer-dados', dado('Máxima', v(x.maxima)), dado('Mínima', v(x.minima)), dado('Anterior', v(x.anterior)), dado('Atualizado', new Date(x.em).toLocaleString('pt-BR', meiaNoite(x.em) === meiaNoite() ? { hour: '2-digit', minute: '2-digit' } : { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }).replace(',', ''))));
    const sobem = vez.filter((id) => d.itens[id].variacao >= 0).length;
    situacao.textContent = `${sobem} em alta, ${vez.length - sobem} em baixa`;
    if (!tabela.isConnected) c.replaceChildren(caixa('mer-topo', el('h3', '', 'Mercado'), situacao), caixa('mer-corpo', tabela, ficha));
    tabela.scrollTop = rolagem;
  };
  pintar();
  const medir = new ResizeObserver(() => bloco.classList.toggle('compacto', grande && c.clientWidth < 480 && c.clientHeight < 420)); // dividindo a aba com outros blocos
  medir.observe(c);
  const largar = assinar('cotacoes', (x) => { if (x) { d = x; pintar(); } });
  return () => { largar(); medir.disconnect(); };
}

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
  c.replaceChildren(caixa('topo-grafico', caixa('', el('h3', '', 'Processador'), caixa('legenda', el('i', 'azul'), u, el('i', 'roxo'), s)), n));
  return comGrafico(c, bloco, [['cpu', COR.azul], ['sistema', COR.neutro]], 0, (d) => { n.textContent = pct(d.cpu); u.textContent = `Usuário ${pct(d.cpu - d.sistema)}`; s.textContent = `Sistema ${pct(d.sistema)}`; });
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
  return comGrafico(c, bloco, [['desce', COR.ciano], ['sobe', COR.neutro]], 125e3, (d) => { a.textContent = taxa(d.rede.desce); b.textContent = taxa(d.rede.sobe); w.textContent = nomeConexao(d.rede.conexao); });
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
  c.replaceChildren(el('h3', '', t === 'P' ? 'Mais usa' : 'Apps que mais usam'), ...d.lista.slice(0, { P: 1, M: 2, A: 4, G: 5 }[t]).map((p) => caixa('modelo', caixa('limite-topo', el('span', '', p.nome), el('b', '', t === 'G' ? `${pct(p.cpu)}, ${p.memoria > 1e9 ? `${num(p.memoria / GB, 1)} GB` : `${num(p.memoria / 1024 ** 2)} MB`}` : pct(p.cpu))), barra(p.cpu / topo, 'azul-b'))));
};
function blocoSom(c) {
  const n = el('b', 'numero'), mudo = el('button', 'redondo'), b = barra(0);
  const agir = async (acao) => { const r = await mandar('/api/controles', { acao }); if (r.som) mostrar('controles', r.som); };
  const bt = (rotulo, id, acao) => tecla(rotulo, 'redondo', svg('gl', CONTROLES[id][1]), () => agir(acao));
  mudo.type = 'button'; mudo.onclick = () => agir('mudo');
  c.replaceChildren(caixa('som-tudo', caixa('som-topo', el('h3', '', 'Volume'), n, b), caixa('som-botoes', bt('Diminuir volume', 'menos', 'menos'), bt('Aumentar volume', 'mais', 'mais'), mudo)));
  return assinar('controles', (d) => { if (!d) return; n.textContent = d.mudo ? 'Mudo' : d.volume == null ? '–' : `${d.volume}%`; b.firstChild.style.setProperty('--n', d.mudo ? 0 : (d.volume || 0) / 100); mudo.replaceChildren(svg('gl', CONTROLES.mudo[2])); mudo.setAttribute('aria-label', d.mudo ? 'Ligar o som' : 'Silenciar'); mudo.classList.toggle('mudo', d.mudo); });
}
// A lista de apps e a tela do Mac existem uma vez só: o bloco pega emprestado e devolve ao sair.
const emprestar = (id, modulo) => (c, bloco, b, { modulos }) => {
  if (id === 'abertos' && b.tam !== 'G') return resumoAbertos(c, b);
  const no = document.getElementById(id);
  c.replaceChildren(no); no.hidden = false; modulos[modulo].ligar();
  return () => { modulos[modulo].parar(); no.hidden = true; document.getElementById('guardados').append(no); };
};

function resumoAbertos(c, b) {
  return assinar('abertos', (d) => {
    const l = d?.apps || [];
    if (!d) return c.replaceChildren(el('h3', '', 'Apps abertos'), el('small', '', 'Procurando…'));
    const usando = l.find((a) => a.ativo);
    c.replaceChildren(caixa('abertos-topo', caixa('', el('h3', '', 'Apps abertos'), el('b', 'numero', String(l.length)), ...nos(b.tam !== 'P' && usando && el('small', '', `Em uso: ${usando.nome}`))), ...nos(b.tam === 'P' && caixa('abertos-icones', ...l.slice(0, 3).map((a) => iconeAberto(a, ajudaBiblioteca))))),
      ...nos(b.tam !== 'P' && caixa('abertos-icones', ...l.slice(0, b.tam === 'A' ? 12 : 9).map((a) => iconeAberto(a, ajudaBiblioteca)))));
  });
}
let ajudaBiblioteca = {};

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
  clima: ['clima', null, (c, d, t, x, n, b) => { if (!d) return c.replaceChildren(el('h3', '', 'Clima'), el('small', '', 'Indisponível agora')); const [texto, ic] = climaNoTexto(d, b); n.style.setProperty('--tom', ic.classList.contains('sol') ? '#ffd60a' : ic.classList.contains('lua') ? '#5e5ce6' : ic.classList.contains('chuva') ? '#64d2ff' : '#0a84ff'); c.replaceChildren(caixa('b-linha', caixa('', el('h3', '', d.cidade), el('b', 'numero', `${Math.round(d.temperatura)}°`), el('small', '', `${t !== 'P' ? `${texto}, ` : ''}${Math.round(d.minima)}° a ${Math.round(d.maxima)}°`)), ic)); }],
  agenda: ['agenda', 'agenda', (c, d, t, b, bloco) => {
    const l = proximos(d), n = t === 'M' ? Math.max(1, Math.min(4, Math.floor((c.clientHeight - 60) / 68))) : { P: 1, A: 3, G: 4 }[t];
    if (!d || !d.configurada) return semAgenda(c, d, t);
    if (!l.length) return c.replaceChildren(el('h3', '', 'Agenda'), el('b', '', 'Nada marcado'));
    bloco.style.setProperty('--tom', /^#[0-9a-f]{6}$/i.test(l[0].cor) ? l[0].cor : '#ff453a');
    const e = l[0], quando = e.diaTodo ? nomeDoDia(e.inicio * 1000).split(',')[0] : e.inicio * 1000 <= Date.now() ? 'Agora' : meiaNoite(e.inicio * 1000) === meiaNoite() ? `Em ${faltam(e.inicio * 1000)}` : nomeDoDia(e.inicio * 1000).split(',')[0];
    c.replaceChildren(el('h3', '', quando === 'Agora' ? (t === 'P' ? 'Agora' : 'Acontecendo agora') : t === 'P' ? quando : `A seguir, ${quando.toLowerCase()}`), ...l.slice(0, n).map(linhaEvento));
  }],
  musica: ['musica', null, (c, d, t, b, bloco) => {
    bloco.querySelector('.fundo-capa')?.remove();
    if (!d?.titulo) return c.replaceChildren(caixa('b-linha', caixa('', el('h3', '', 'Tocando agora'), el('b', '', 'Nada tocando')), icone('nota', 'apagado')));
    const texto = caixa('b-texto', el('b', '', d.titulo), caixa('b-som', d.estado === 'tocando' && caixa('ondas', el('i'), el('i'), el('i')), el('small', '', d.artista || d.app)));
    if (d.capa) { const f = el('img', 'fundo-capa'); f.alt = ''; f.src = `/api/capa?${d.capa}`; f.onerror = () => f.remove(); bloco.prepend(f); } // a capa, desfocada, dá a cor do bloco
    if (t === 'P') return c.replaceChildren(caixa('b-linha', imagemCapa(d), botaoTocar(d)), texto); // o texto só aparece quando o bloco é grande
    c.replaceChildren(t === 'G' || t === 'A' ? caixa('b-musica', imagemCapa(d), texto, caixa('controles', tecla('Anterior', 'redondo', icone('anterior'), () => comandoMidia(d, 'anterior')), botaoTocar(d), tecla('Próxima', 'redondo', icone('proxima'), () => comandoMidia(d, 'proxima')))) : caixa('b-linha', imagemCapa(d), texto, botaoTocar(d)));
  }],
  desempenho: ['status', 'desempenho', (c, d, t) => {
    if (!d) return;
    const P = t === 'P', l = nos([P ? 'CPU' : 'Processador', d.cpu, 'azul-b'], d.memoria && [P ? 'RAM' : 'Memória', d.memoria.usado / d.memoria.total, d.pressao >= 4 ? 'ruim' : d.pressao >= 2 ? 'atencao' : 'boa'], d.disco && [P ? 'SSD' : 'Disco', 1 - d.disco.livre / d.disco.total, 'roxa'], d.bateria && [P ? 'BAT' : 'Bateria', d.bateria.nivel, d.bateria.nivel <= .2 && !d.bateria.tomada ? 'ruim' : 'boa']);
    if (t === 'M') l.splice(2, l.length - 3); // no tamanho médio: processador, memória e bateria (ou disco)
    if (c.childElementCount !== l.length) c.replaceChildren(...l.map(([n, , k]) => caixa('medida', el('small', '', n), el('b'), barra(0, k))));
    l.forEach(([, v, k], i) => { const m = c.children[i]; m.className = `medida ${k}`; m.children[1].textContent = pct(v); m.children[2].className = `barra ${k}`; m.children[2].firstChild.style.setProperty('--n', v); });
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
const medidor = new ResizeObserver((l) => { for (const { target: t, contentRect: r } of l) { t.style.setProperty('--w', `${r.width}px`); t.style.setProperty('--h', `${r.height}px`); t.classList.toggle('baixo', r.height < 46); t.classList.toggle('folga', r.height > 190 && r.width > 200 && !t.parentNode.matches('.t-A, .t-G')); t.classList.toggle('folgarelogio', r.width > 460 && r.height > 280); } });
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
    const pequeno = bloco.classList.contains('t-P');
    dia.textContent = maiuscula(a.toLocaleDateString('pt-BR', { weekday: pequeno ? 'short' : 'long' }).replace('.', '')) + (bloco.classList.contains('t-M') ? '' : ', ');
    mes.textContent = a.toLocaleDateString('pt-BR', { day: 'numeric', month: pequeno ? 'short' : 'long' }).replace('.', '');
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
const VIVOS = { calendario: blocoCalendario, cotacoes: blocoCotacoes, mercado: blocoMercado, relogio: blocoRelogio, timer: blocoTimer, timeranel: blocoTimerAnel, minutos: blocoMinutos, agendatoda: blocoAgendaToda, cpu: blocoCpu, memoria: blocoMemoria, rede: blocoRede, som: blocoSom, abertos: emprestar('abertos', 'abertos'), tela: emprestar('acesso', 'tela'), ...Object.fromEntries(Object.entries(IA).map(([k, f]) => [k, blocoIa(f)])) };
const DESTINO = { abertos: 'abertos', tela: 'acesso', calendario: 'agenda', agendatoda: 'agenda', cotacoes: 'dolar', mercado: 'dolar', timer: 'timer', cpu: 'desempenho', memoria: 'desempenho', rede: 'internet', ialimites: 'ia', iasemana: 'ia', iamodelos: 'ia' };
const COM_TOQUE = ['timeranel', 'minutos', 'agendatoda', 'calendario', 'abertos', 'tela', 'som', 'velocidade', 'iahoje', 'mercado'];
const tocaSozinho = (b) => COM_TOQUE.includes(b.tipo) && !(['abertos', 'tela', 'mercado'].includes(b.tipo) && b.tam !== 'G'); // abertos e tela pequenos só abrem a aba deles // o toque é do conteúdo, não abre outra aba
function paginaBlocos(s, aba, ajuda) {
  const desfazer = [];
  ajudaBiblioteca = ajuda.biblioteca;
  if (!aba.blocos.length) { s.replaceChildren(vazia('Aba vazia', 'Adicione blocos no editor, no Mac.')); return () => {}; }
  s.replaceChildren(...aba.blocos.map((b, i) => {
    const c = el('div', 'b-corpo'), toca = tocaSozinho(b) || (['abertos', 'tela'].includes(b.tipo) && !ajuda.existe(DESTINO[b.tipo])) || DESTINO[b.tipo] === aba.tipo && ['abertos', 'tela'].includes(b.tipo), n = caixa(`b-inicio vidro-base tom tom-${b.tipo} b-${b.tipo} t-${b.tam}${toca ? ' com-toque' : ''}`), destino = DESTINO[b.tipo] || PINTAR[b.tipo]?.[1];
    if (!toca && temDetalhe(b.tipo, aba.tipo, ajuda.existe(destino))) n.append(tecla(`Ver detalhes: ${BLOCOS[b.tipo][0]}`, 'ir', '', () => abrirDetalhe(b.tipo, n, ajuda.biblioteca)));
    else if (!toca && destino && destino !== aba.tipo && ajuda.existe(destino)) n.append(tecla(`Abrir ${BLOCOS[b.tipo][0]}`, 'ir', '', () => ajuda.irPara(destino)));
    n.append(c); n.style.setProperty('--i', i); medidor.observe(c); desfazer.push(() => medidor.unobserve(c));
    c.montar = () => {
      if (VIVOS[b.tipo]) return desfazer.push(VIVOS[b.tipo](c, n, b, ajuda));
      const [fonte, , pintar] = PINTAR[b.tipo]; let antes; // só redesenha quando algo muda, para as animações não recomeçarem
      desfazer.push(assinar(fonte, (d) => { const k = JSON.stringify(d) + (b.tipo === 'agenda' ? Math.floor(Date.now() / 6e4) : ''); if (k === antes) return; antes = k; pintar(c, d, b.tam, b, n, ajuda.biblioteca); }));
    };
    return n;
  }));
  // Os lugares para deitado e em pé ficam prontos; o CSS escolhe conforme a posição do celular.
  const emPe = aba.blocos;
  for (const [sufixo, lugar] of [['d', encaixar(aba.blocos, 4)], ['p', encaixar(emPe, 2)]]) {
    s.style.setProperty(`--linhas-${sufixo}`, Math.max(1, ...(lugar || []).map((p) => p.y + p.a)));
    s.style.setProperty(`--colunas-${sufixo}`, Math.max(1, ...(lugar || []).map((p) => p.x + p.l))); // poucos blocos esticam e ocupam a aba toda
    [...s.children].forEach((n, i) => { const p = lugar?.[i]; n.style.setProperty(`--lugar-${sufixo}`, p ? `${p.y + 1} / ${p.x + 1} / span ${p.a} / span ${p.l}` : 'auto'); });
  }
  for (const n of s.children) n.lastElementChild.montar?.(); // só depois de estarem na tela, com tamanho
  return () => { for (const f of desfazer) f(); };
}

export { el, caixa, nos, svg, num, pct, barra, comGrafico, GB, maiuscula };

/* ---------- ligar e desligar ---------- */

const PAGINAS = { blocos: paginaBlocos, controles: paginaControles };
export function criarPaginas(ajuda) {
  return Object.fromEntries(Object.entries(PAGINAS).map(([tipo, montar]) => {
    const montadas = new Map(); // ao folhear, duas abas ficam na tela ao mesmo tempo
    const parar = (secao) => { for (const s of secao ? [secao] : [...montadas.keys()]) { const f = montadas.get(s); montadas.delete(s); f?.(); } };
    return [tipo, { ligar(aba, secao) { parar(secao); montadas.set(secao, montar(secao, aba, ajuda)); }, parar }];
  }));
}
