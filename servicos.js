'use strict';
// Dados do que está tocando e das abas Agenda, Timer, IA, Internet e GitHub.
// A leitura do uso de IA segue a lógica do projeto Desk Hub (MIT, © 2026 Desk Hub contributors):
// https://github.com/zacharyinserra/deskhub
const fs = require('node:fs');
const os = require('node:os');
const net = require('node:net');
const path = require('node:path');
const crypto = require('node:crypto');
const mac = require('./mac.js');

const DIA = 864e5;
async function baixar(url, opcoes = {}, espera = 12000) {
  const r = await fetch(url, { ...opcoes, signal: AbortSignal.timeout(espera) });
  if (!r.ok) throw Object.assign(new Error(`${new URL(url).host} respondeu ${r.status}`), { codigo: r.status });
  return r;
}
// Guarda a última resposta por um tempo e junta pedidos simultâneos.
function comMemoria(ms, buscar) {
  let valor, em = 0, indo = null;
  const ler = async () => {
    if (valor !== undefined && Date.now() - em < ms) return valor;
    indo ||= buscar().then((v) => { valor = v; em = Date.now(); return v; }).finally(() => { indo = null; });
    return indo;
  };
  ler.esquecer = () => { em = 0; };
  return ler;
}

/* ---------- tocando agora ---------- */

// O mesmo "Reproduzindo agora" da Central de Controle: vale para YouTube no navegador e para qualquer app de som.
const MIDIA = `ObjC.import('Foundation');$.NSBundle.bundleWithPath('/System/Library/PrivateFrameworks/MediaRemote.framework').load;const C=$.NSClassFromString('MRNowPlayingRequest');`;
const S_MIDIA = `${MIDIA}
function run(a){const vazio='{"titulo":""}';if(!C||(C.isNil&&C.isNil()))return vazio;const item=C.localNowPlayingItem;if(!item||item.isNil())return vazio;const d=item.nowPlayingInfo;if(!d||d.isNil())return vazio;
const v=k=>{try{const x=ObjC.unwrap(d.valueForKey('kMRMediaRemoteNowPlayingInfo'+k));return x===undefined||x===null?'':x}catch(e){return ''}};
let app='';try{app=ObjC.unwrap(C.localNowPlayingPlayerPath.client.displayName)||''}catch(e){}
let tocando=Number(v('PlaybackRate'))>0;try{tocando=!!C.localIsPlaying}catch(e){}
const r={titulo:String(v('Title')),artista:String(v('Artist')),app:String(app),tocando:tocando,capa:false};
if(r.titulo&&r.titulo+'|'+r.artista!==a[1])try{const c=d.valueForKey('kMRMediaRemoteNowPlayingInfoArtworkData');if(!c.isNil())r.capa=!!c.writeToFileAtomically($(a[0]),true)}catch(e){}
return JSON.stringify(r)}`;
const S_MIDIA_CMD = `${MIDIA}
function run(a){ObjC.bindFunction('MRMediaRemoteSendCommand',['bool',['int','id']]);const ok=$.MRMediaRemoteSendCommand(Number(a[0]),$());
$.NSRunLoop.currentRunLoop.runUntilDate($.NSDate.dateWithTimeIntervalSinceNow(0.2));return JSON.stringify(!!ok)}`;
const COMANDOS_MIDIA = { alternar: 2, proxima: 4, anterior: 5 };

let capa = { chave: '', desde: 0, id: null, dados: null, tipo: '' };
const tipoDe = (b) => (b[0] === 0xff && b[1] === 0xd8 ? 'image/jpeg' : b.subarray(0, 4).toString('latin1') === '\x89PNG' ? 'image/png' : b.subarray(8, 12).toString('latin1') === 'WEBP' ? 'image/webp' : null);
const lerMidia = comMemoria(900, async () => {
  const arq = path.join(os.tmpdir(), `deckphone-capa-${process.pid}`);
  const r = await mac.jxa('Tocando agora', S_MIDIA, [arq, capa.dados && Date.now() - capa.desde > 6e3 ? capa.chave : '']); // a imagem certa pode chegar segundos depois do título
  if (!r) return { estado: 'erro' };
  if (!r.titulo) return { estado: 'parado' };
  const chave = `${r.titulo}|${r.artista}`;
  if (capa.chave !== chave) capa = { chave, desde: Date.now(), id: null, dados: null, tipo: '' };
  if (r.capa) {
    try { const b = fs.readFileSync(arq); if (b.length < 8e6 && tipoDe(b)) Object.assign(capa, { dados: b, tipo: tipoDe(b), id: crypto.createHash('sha256').update(b).digest('hex').slice(0, 16) }); } catch { /* fica sem capa */ }
    fs.rmSync(arq, { force: true });
  }
  return { estado: r.tocando ? 'tocando' : 'pausado', titulo: r.titulo.slice(0, 200), artista: r.artista.slice(0, 200), app: r.app, capa: capa.id };
});
async function comandarMidia(comando) {
  const ok = await mac.jxa('Tocando agora', S_MIDIA_CMD, [COMANDOS_MIDIA[comando]]);
  lerMidia.esquecer();
  return ok === true;
}

/* ---------- agenda ---------- */

const S_AGENDA = `ObjC.import('EventKit');
function run(a){const s=$.EKEventStore.alloc.init;let st=Number($.EKEventStore.authorizationStatusForEntityType(0));
if(st===0||st===4){try{const f=()=>{};if(s.respondsToSelector('requestFullAccessToEventsWithCompletion:'))s.requestFullAccessToEventsWithCompletion(f);else s.requestAccessToEntityTypeCompletion(0,f)}catch(e){}
for(let i=0;i<60;i++){$.NSRunLoop.currentRunLoop.runUntilDate($.NSDate.dateWithTimeIntervalSinceNow(0.5));st=Number($.EKEventStore.authorizationStatusForEntityType(0));if(st!==0&&st!==4)break}}
if(st!==3)return JSON.stringify({negado:true});
const l=$.EKEventStore.alloc.init,p=l.predicateForEventsWithStartDateEndDateCalendars($.NSDate.dateWithTimeIntervalSince1970(Number(a[0])),$.NSDate.dateWithTimeIntervalSince1970(Number(a[1])),$());
const t=x=>{const v=ObjC.unwrap(x);return v===undefined||v===null?'':String(v)};
const cor=c=>{try{const n=c.color.colorUsingColorSpace($.NSColorSpace.sRGBColorSpace),h=v=>Math.round(Number(v)*255).toString(16).padStart(2,'0');return '#'+h(n.redComponent)+h(n.greenComponent)+h(n.blueComponent)}catch(e){return ''}};
return JSON.stringify({eventos:l.eventsMatchingPredicate(p).js.slice(0,500).map(e=>({titulo:t(e.title),local:t(e.location),agenda:t(e.calendar.title),cor:cor(e.calendar),inicio:Number(e.startDate.timeIntervalSince1970),fim:Number(e.endDate.timeIntervalSince1970),diaTodo:!!e.allDay}))})}`;

// Hora local de um fuso -> instante, sem bibliotecas.
function instante(a, m, d, h, mi, s, fuso) {
  if (!fuso) return new Date(a, m - 1, d, h, mi, s).getTime();
  const alvo = Date.UTC(a, m - 1, d, h, mi, s);
  const ler = (t) => {
    const p = Object.fromEntries(new Intl.DateTimeFormat('en-US', { timeZone: fuso, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', second: 'numeric' }).formatToParts(t).map((x) => [x.type, Number(x.value)]));
    return Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second);
  };
  let t = alvo;
  for (let i = 0; i < 2; i++) t += alvo - ler(t);
  return t;
}
const fusoValido = (f) => { try { new Intl.DateTimeFormat('en', { timeZone: f }); return f; } catch { return undefined; } };
function lerIcs(texto, de, ate) {
  const linhas = texto.replace(/\r?\n[ \t]/g, '').split(/\r?\n/);
  const itens = [];
  let atual = null, fundo = 0;
  for (const l of linhas) {
    if (l === 'BEGIN:VEVENT') { atual = { EXDATE: [] }; fundo = 0; continue; }
    if (!atual) continue;
    if (l === 'END:VEVENT') { itens.push(atual); atual = null; continue; }
    if (l.startsWith('BEGIN:')) { fundo++; continue; }
    if (l.startsWith('END:')) { fundo--; continue; }
    if (fundo) continue;
    const m = /^([A-Z-]+)((?:;(?:[^":;]|"[^"]*")+)*):(.*)$/.exec(l);
    if (!m) continue;
    const campo = { valor: m[3], par: Object.fromEntries([...m[2].matchAll(/;([A-Z-]+)=("[^"]*"|[^;]*)/g)].map((x) => [x[1], x[2].replace(/"/g, '')])) };
    if (m[1] === 'EXDATE') atual.EXDATE.push(campo); else atual[m[1]] ||= campo;
  }
  const data = (c, valor = c?.valor) => {
    const m = /^(\d{4})(\d\d)(\d\d)(?:T(\d\d)(\d\d)(\d\d)(Z?))?$/.exec(valor || '');
    if (!m) return null;
    const n = m.slice(1, 7).map((x) => Number(x || 0)), fuso = m[7] ? 'UTC' : m[4] ? fusoValido(c.par.TZID || undefined) : undefined;
    return { n, fuso, dia: !m[4], t: instante(...n, fuso) };
  };
  const limpo = (c) => (c?.valor || '').replace(/\\n/gi, ' ').replace(/\\([,;\\])/g, '$1').trim();
  const trocados = new Set(itens.filter((e) => e['RECURRENCE-ID']).map((e) => `${e.UID?.valor}|${data(e['RECURRENCE-ID'])?.t}`));
  const saida = [];
  for (const e of itens) {
    const ini = data(e.DTSTART);
    if (!ini || e.STATUS?.valor === 'CANCELLED') continue;
    const fim = data(e.DTEND);
    let dura = fim ? fim.t - ini.t : ini.dia ? DIA : 0;
    const du = /^P(?:(\d+)W)?(?:(\d+)D)?(?:T(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?)?$/.exec(e.DURATION?.valor || '');
    if (!fim && du) dura = ((du[1] || 0) * 7 + Number(du[2] || 0)) * DIA + (du[3] || 0) * 36e5 + (du[4] || 0) * 6e4 + (du[5] || 0) * 1e3;
    const fora = new Set(e.EXDATE.flatMap((x) => x.valor.split(',').map((v) => data(x, v)?.t)));
    const por = (t) => { if (t + Math.max(dura, 1) > de && t < ate && !fora.has(t)) saida.push({ titulo: limpo(e.SUMMARY) || 'Sem título', local: limpo(e.LOCATION), inicio: t / 1000, fim: (t + dura) / 1000, diaTodo: ini.dia }); };
    if (!e.RRULE || e['RECURRENCE-ID']) { por(ini.t); continue; }
    for (const t of repetir(ini, e.RRULE.valor, ate)) if (!trocados.has(`${e.UID?.valor}|${t}`)) por(t);
  }
  return saida;
}
const SEMANA = ['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA'];
function* repetir(ini, regra, ate) {
  const r = Object.fromEntries(regra.split(';').map((x) => x.split('=')));
  const passo = Math.max(1, Number(r.INTERVAL) || 1), vezes = Number(r.COUNT) || Infinity;
  const u = /^(\d{4})(\d\d)(\d\d)(?:T(\d\d)(\d\d)(\d\d)(Z?))?$/.exec(r.UNTIL || '');
  const limite = Math.min(ate, u ? (u[4] ? instante(...u.slice(1, 7).map(Number), u[7] ? 'UTC' : ini.fuso) : instante(+u[1], +u[2], +u[3], 23, 59, 59, ini.fuso)) : Infinity);
  const [a, m, d, h, mi, s] = ini.n, dias = (r.BYDAY || '').split(',').filter(Boolean).map((x) => { const k = /^([+-]?\d+)?([A-Z]{2})$/.exec(x); return k && { n: Number(k[1]) || 0, d: SEMANA.indexOf(k[2]) }; }).filter((x) => x && x.d >= 0);
  const quando = (x) => instante(x.getUTCFullYear(), x.getUTCMonth() + 1, x.getUTCDate(), h, mi, s, ini.fuso); // o relógio da pessoa não muda com o horário de verão
  const dia = (A, M, D) => new Date(Date.UTC(A, M, D));
  const doMes = (A, M) => { // dias de um mês que batem com a regra
    const fim = dia(A, M + 1, 0).getUTCDate();
    let l = [];
    if (dias.length) for (const x of dias) {
      const c = []; for (let k = 1; k <= fim; k++) if (dia(A, M, k).getUTCDay() === x.d) c.push(k);
      if (!x.n) l.push(...c); else l.push(x.n > 0 ? c[x.n - 1] : c[c.length + x.n]);
    } else l = (r.BYMONTHDAY || String(d)).split(',').map(Number).map((k) => (k < 0 ? fim + 1 + k : k));
    l = [...new Set(l)].filter((k) => k >= 1 && k <= fim).sort((x, y) => x - y);
    if (r.BYSETPOS) l = r.BYSETPOS.split(',').map(Number).map((k) => (k > 0 ? l[k - 1] : l[l.length + k])).filter(Boolean);
    return l.map((k) => dia(A, M, k));
  };
  let feitos = 0;
  for (let i = 0; i < 20000; i++) {
    let lote;
    if (r.FREQ === 'DAILY') { const x = dia(a, m - 1, d + i * passo); lote = !dias.length || dias.some((y) => y.d === x.getUTCDay()) ? [x] : []; if (quando(x) > limite) return; }
    else if (r.FREQ === 'WEEKLY') {
      const com = Math.max(0, SEMANA.indexOf(r.WKST || 'MO')), base = dia(a, m - 1, d), volta = (base.getUTCDay() - com + 7) % 7;
      const semana = dia(a, m - 1, d - volta + i * 7 * passo);
      if (semana.getTime() - DIA > limite) return;
      lote = (dias.length ? dias.map((x) => (x.d - com + 7) % 7) : [volta]).sort((x, y) => x - y).map((k) => new Date(semana.getTime() + k * DIA));
    } else if (r.FREQ === 'MONTHLY') { if (dia(a, m - 1 + i * passo, 1).getTime() - DIA > limite) return; const x = dia(a, m - 1 + i * passo, 1); lote = doMes(x.getUTCFullYear(), x.getUTCMonth()); }
    else if (r.FREQ === 'YEARLY') { const A = a + i * passo; if (dia(A, 0, 1).getTime() - DIA > limite) return; lote = (r.BYMONTH || String(m)).split(',').flatMap((M) => doMes(A, Number(M) - 1)); }
    else { yield ini.t; return; }
    for (const x of lote) {
      const t = quando(x);
      if (t < ini.t) continue;
      if (t > limite || ++feitos > vezes) return;
      yield t;
    }
  }
}
const CORES = ['#0a84ff', '#30d158', '#ff9f0a', '#bf5af2', '#ff453a', '#64d2ff'];
function criarAgenda(config) {
  const ler = comMemoria(5 * 60e3, async () => {
    const hoje = new Date(); hoje.setHours(0, 0, 0, 0);
    const comeco = new Date(hoje.getFullYear(), hoje.getMonth(), 1); comeco.setDate(1 - comeco.getDay()); // o calendário mostra o mês inteiro
    const de = comeco.getTime(), ate = Math.max(de + 42 * DIA, hoje.getTime() + 62 * DIA), avisos = [];
    let eventos = [];
    if (config.agenda.mac) {
      const r = await mac.jxa('Agenda', S_AGENDA, [de / 1000, ate / 1000], 45000);
      if (r?.eventos) eventos.push(...r.eventos);
      else avisos.push(r?.negado ? 'permissao' : 'mac');
    }
    await Promise.all(config.agenda.links.map(async (l, i) => {
      try {
        const t = await (await baixar(l.url, {}, 20000)).text();
        if (!/BEGIN:VCALENDAR/.test(t)) throw new Error('não é um calendário');
        eventos.push(...lerIcs(t, de, ate).map((e) => ({ ...e, agenda: l.nome, cor: CORES[i % CORES.length] })));
      } catch { avisos.push(l.nome); }
    }));
    const vistos = new Set();
    eventos = eventos.filter((e) => { const k = `${e.titulo}|${e.inicio}|${e.fim}`; return !vistos.has(k) && vistos.add(k); }).sort((x, y) => x.inicio - y.inicio || x.fim - y.fim);
    return { eventos: eventos.slice(0, 400), avisos, configurada: config.agenda.mac || config.agenda.links.length > 0 };
  });
  return ler;
}
async function testarLink(url) {
  const t = await (await baixar(url, {}, 20000)).text();
  if (!/BEGIN:VCALENDAR/.test(t)) throw new Error('Esse link não é de um calendário.');
  return (/^X-WR-CALNAME[^:]*:(.+)$/m.exec(t)?.[1] || '').trim().slice(0, 40);
}

/* ---------- timer ---------- */

const timer = { fim: 0, resta: 0, total: 0, tocou: 0 };
let alarme = null;
function lerTimer() {
  const resta = timer.fim ? Math.max(0, timer.fim - Date.now()) : timer.resta;
  return { estado: timer.fim ? 'rodando' : timer.resta ? 'pausado' : timer.tocou ? 'acabou' : 'parado', resta, total: timer.total, tocou: timer.tocou };
}
function armar() {
  clearTimeout(alarme);
  if (!timer.fim) return;
  alarme = setTimeout(() => {
    Object.assign(timer, { fim: 0, resta: 0, tocou: Date.now() });
    mac.avisarNoMac('Tempo esgotado', 'O timer do DeckPhone terminou.');
  }, timer.fim - Date.now());
}
function comandarTimer(acao, minutos) {
  if (acao === 'iniciar') Object.assign(timer, { total: Math.round(minutos * 6e4), fim: Date.now() + Math.round(minutos * 6e4), resta: 0, tocou: 0 });
  else if (acao === 'pausar' && timer.fim) Object.assign(timer, { resta: Math.max(1, timer.fim - Date.now()), fim: 0 });
  else if (acao === 'continuar' && timer.resta) Object.assign(timer, { fim: Date.now() + timer.resta, resta: 0 });
  else if (acao === 'somar' && (timer.fim || timer.resta)) { timer.total += 6e4; if (timer.fim) timer.fim += 6e4; else timer.resta += 6e4; }
  else if (acao === 'parar') Object.assign(timer, { fim: 0, resta: 0, total: 0, tocou: 0 });
  armar();
  return lerTimer();
}

/* ---------- uso de IA ---------- */

const LEITORES = {
  claude: {
    pastas: () => [path.join(os.homedir(), '.claude/projects')],
    ler(linha, arq) {
      if (!linha.includes('"usage"')) return;
      const d = JSON.parse(linha), u = d.message?.usage;
      if (d.type !== 'assistant' || !u) return;
      const chave = `${d.message.id}:${d.requestId}`, t = Date.parse(d.timestamp); // a mesma resposta pode ser gravada mais de uma vez
      if (!t) return;
      const familia = /(fable|mythos|opus|sonnet|haiku)/i.exec(d.message.model || '')?.[1] || 'Outro';
      const saida = u.output_tokens || 0;
      arq.itens.set(chave, { t, modelo: familia[0].toUpperCase() + familia.slice(1).toLowerCase(), total: (u.input_tokens || 0) + saida + (u.cache_creation_input_tokens || 0) + (u.cache_read_input_tokens || 0), saida });
    },
  },
  codex: {
    pastas: () => ['sessions', 'archived_sessions'].map((p) => path.join(process.env.CODEX_HOME || path.join(os.homedir(), '.codex'), p)),
    ler(linha, arq) {
      const contexto = linha.includes('"turn_context"');
      if (!contexto && !linha.includes('"token_count"')) return;
      const d = JSON.parse(linha), p = d.payload;
      if (contexto && d.type === 'turn_context') { if (typeof p?.model === 'string') arq.modelo = p.model; return; }
      if (d.type !== 'event_msg' || p?.type !== 'token_count') return;
      const t = Date.parse(d.timestamp);
      if (!t) return;
      if (p.rate_limits && t >= (arq.limites?.t || 0)) arq.limites = { t, ...p.rate_limits };
      const u = p.info?.last_token_usage;
      if (u) arq.itens.set(d.timestamp, { t, modelo: (arq.modelo || 'Codex').replace(/^gpt/i, 'GPT').slice(0, 18), total: u.total_tokens ?? (u.input_tokens || 0) + (u.output_tokens || 0), saida: u.output_tokens || 0 });
    },
  },
};
const lidos = { claude: new Map(), codex: new Map() }; // arquivo -> o que já foi lido, para ler só o que entrou depois
async function varrer(qual) {
  const { pastas, ler } = LEITORES[qual], corte = Date.now() - 8 * DIA, memoria = lidos[qual];
  let existe = false;
  for (const pasta of pastas()) {
    let nomes;
    try { nomes = await fs.promises.readdir(pasta, { recursive: true }); existe = true; } catch { continue; }
    for (const n of nomes) {
      if (!n.endsWith('.jsonl')) continue;
      const c = path.join(pasta, n);
      let st;
      try { st = await fs.promises.stat(c); } catch { continue; }
      if (st.mtimeMs < corte) { memoria.delete(c); continue; }
      let arq = memoria.get(c);
      if (!arq || st.size < arq.lido) memoria.set(c, arq = { lido: 0, itens: new Map() });
      if (st.size === arq.lido) continue;
      // Lê em pedaços e só consome linhas completas; a última, se ainda estiver sendo escrita, fica para a próxima vez.
      let sobra = Buffer.alloc(0);
      for await (const pedaco of fs.createReadStream(c, { start: arq.lido, end: st.size - 1, highWaterMark: 1 << 20 })) {
        const b = sobra.length ? Buffer.concat([sobra, pedaco]) : pedaco, fim = b.lastIndexOf(10) + 1;
        for (const l of b.toString('utf8', 0, fim).split('\n')) { try { ler(l, arq); } catch { /* linha estranha */ } }
        arq.lido += fim;
        sobra = Buffer.from(b.subarray(fim));
      }
    }
  }
  return existe;
}
function resumir(qual) {
  const hoje = new Date(); hoje.setHours(0, 0, 0, 0);
  const inicio = (n) => { const d = new Date(hoje); d.setDate(d.getDate() - n); return d.getTime(); };
  const bordas = [6, 5, 4, 3, 2, 1, 0].map(inicio), dias = bordas.map((t) => ({ dia: t, total: 0 })), modelos = {}, vistos = new Set();
  const r = { hoje: 0, saida: 0, respostas: 0, hora: 0, ultimo: 0 };
  let limites = null;
  for (const a of lidos[qual].values()) {
    if (a.limites && a.limites.t > (limites?.t || 0)) limites = a.limites;
    for (const [k, i] of a.itens) {
      if (i.t < bordas[0] || (qual === 'claude' && vistos.has(k))) continue;
      vistos.add(k);
      dias[bordas.findLastIndex((b) => i.t >= b)].total += i.total;
      if (i.t >= bordas[6]) { r.hoje += i.total; r.saida += i.saida; r.respostas++; modelos[i.modelo] = (modelos[i.modelo] || 0) + i.total; }
      if (Date.now() - i.t < 36e5) r.hora += i.total;
      r.ultimo = Math.max(r.ultimo, i.t);
    }
  }
  const janelas = [limites?.primary, limites?.secondary].filter((j) => j && typeof j.used_percent === 'number' && j.resets_at * 1000 > Date.now())
    .map((j) => ({ nome: j.window_minutes <= 360 ? '5 horas' : j.window_minutes >= 1440 * 6 ? 'Semana' : 'Limite', uso: Math.min(1, j.used_percent / 100), volta: j.resets_at * 1000, lido: limites.t }));
  return { ...r, dias, modelos: Object.entries(modelos).map(([nome, total]) => ({ nome, total })).sort((a, b) => b.total - a.total).slice(0, 4), limites: janelas };
}
const lerIa = comMemoria(15e3, async () => {
  const r = {};
  for (const q of ['claude', 'codex']) if (await varrer(q)) r[q] = resumir(q);
  return r;
});

/* ---------- internet ---------- */

const rede = { provas: [], falhas: 0, online: null, desde: 0, queda: null };
const provar = (host) => new Promise((ok) => {
  const t = performance.now(), s = net.connect({ host, port: 443, timeout: 3000 });
  const fim = (v) => { s.destroy(); ok(v); };
  s.on('connect', () => fim(Math.round(performance.now() - t))).on('timeout', () => fim(-1)).on('error', () => fim(-1));
});
let medidor = null;
async function medir() {
  let ms = await provar('1.1.1.1');
  if (ms < 0) ms = await provar('8.8.8.8');
  rede.provas.push(ms); if (rede.provas.length > 60) rede.provas.shift();
  rede.falhas = ms < 0 ? rede.falhas + 1 : 0;
  const online = rede.falhas < 2;
  if (online !== rede.online) {
    if (rede.online && !online) rede.queda = { em: Date.now(), durou: 0 };
    if (rede.online === false && online && rede.queda) rede.queda.durou = Date.now() - rede.queda.em;
    rede.online = online; rede.desde = Date.now();
  }
}
function vigiarInternet(sim) { // só mede quando a aba ou o bloco Internet está em uso no deck
  if (sim && !medidor) { medir(); medidor = setInterval(medir, 5000); medidor.unref(); }
  if (!sim && medidor) { clearInterval(medidor); medidor = null; rede.provas = []; rede.online = null; }
}
const teste = { rodando: false, desce: 0, sobe: 0, em: 0, erro: '' };
async function lerInternet() {
  const boas = rede.provas.filter((v) => v >= 0), ult = boas.slice(-12);
  const saltos = ult.slice(1).map((v, i) => Math.abs(v - ult[i]));
  const media = (l) => (l.length ? l.reduce((a, b) => a + b, 0) / l.length : null);
  return { online: rede.online, desde: rede.desde, atraso: media(ult), variacao: media(saltos), perda: rede.provas.length ? 1 - boas.length / rede.provas.length : 0, provas: rede.provas, queda: rede.queda, vazao: await mac.vazao(), conexao: mac.conexao(), teste: { ...teste } };
}
async function testarVelocidade() {
  if (teste.rodando) return;
  Object.assign(teste, { rodando: true, erro: '', desce: 0, sobe: 0 });
  try {
    const u = 'https://speed.cloudflare.com';
    let total = 0;
    const r = await baixar(`${u}/__down?bytes=50000000`, {}, 25000);
    let t = performance.now();
    for await (const p of r.body) { total += p.length; teste.desce = total * 8 / (performance.now() - t) * 1000; if (performance.now() - t > 8000) break; }
    const corpo = Buffer.alloc(8e6);
    t = performance.now();
    await baixar(`${u}/__up`, { method: 'POST', body: corpo, headers: { 'Content-Type': 'application/octet-stream' } }, 30000);
    teste.sobe = corpo.length * 8 / (performance.now() - t) * 1000;
    teste.em = Date.now();
  } catch (e) { teste.erro = e.codigo === 429 ? 'Muitos testes seguidos. Espere um pouco.' : 'O teste não terminou.'; }
  teste.rodando = false;
}

/* ---------- GitHub ---------- */

const CONSULTA = 'query{viewer{login contributionsCollection{totalCommitContributions totalPullRequestContributions totalIssueContributions totalPullRequestReviewContributions commitContributionsByRepository(maxRepositories:5){repository{name}contributions{totalCount}}contributionCalendar{totalContributions weeks{contributionDays{date contributionCount contributionLevel}}}}}}';
const NIVEIS = { NONE: 0, FIRST_QUARTILE: 1, SECOND_QUARTILE: 2, THIRD_QUARTILE: 3, FOURTH_QUARTILE: 4 };
async function consultarGithub(token) {
  const r = await (await baixar('https://api.github.com/graphql', { method: 'POST', headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json', 'User-Agent': 'stream-deck-local' }, body: JSON.stringify({ query: CONSULTA }) }, 20000)).json();
  const v = r.data?.viewer;
  if (!v) throw Object.assign(new Error('sem dados'), { codigo: 401 });
  const c = v.contributionsCollection, semanas = c.contributionCalendar.weeks, dias = semanas.flatMap((s) => s.contributionDays).map((d) => d.contributionCount);
  let atual = 0, maior = 0, corrida = 0;
  for (const n of dias) { corrida = n ? corrida + 1 : 0; maior = Math.max(maior, corrida); }
  for (let i = dias.length - 1 - (dias.at(-1) ? 0 : 1); i >= 0 && dias[i]; i--) atual++; // hoje ainda vazio não quebra a sequência
  return { login: v.login, total: c.contributionCalendar.totalContributions, hoje: dias.at(-1) || 0, atual, maior, semanas: semanas.map((s) => s.contributionDays.map((d) => [NIVEIS[d.contributionLevel] || 0, d.contributionCount, d.date])),
    tipos: [['Commits', c.totalCommitContributions], ['Pull requests', c.totalPullRequestContributions], ['Revisões', c.totalPullRequestReviewContributions], ['Issues', c.totalIssueContributions]], repos: c.commitContributionsByRepository.map((x) => ({ nome: x.repository.name, total: x.contributions.totalCount })) };
}
const criarGithub = (config) => comMemoria(15 * 60e3, async () => {
  if (!config.github) return { configurado: false };
  try { return { configurado: true, ...await consultarGithub(config.github) }; } catch (e) { return { configurado: true, erro: e.codigo === 401 ? 'O token não vale mais. Troque no editor.' : 'O GitHub não respondeu.' }; }
});

/* ---------- dólar ---------- */

// Fechamentos oficiais (PTAX, venda) do Banco Central: fazem o gráfico e servem de reserva para a cotação.
const lerPtax = comMemoria(3 * 36e5, async () => {
  const dia = (t) => { const [a, m, d] = new Date(t).toLocaleDateString('sv-SE', { timeZone: 'America/Sao_Paulo' }).split('-'); return `'${m}-${d}-${a}'`; };
  const r = await (await baixar(`https://olinda.bcb.gov.br/olinda/servico/PTAX/versao/v1/odata/CotacaoDolarPeriodo(dataInicial=@dataInicial,dataFinalCotacao=@dataFinalCotacao)?@dataInicial=${dia(Date.now() - 45 * DIA)}&@dataFinalCotacao=${dia(Date.now())}&$format=json&$select=cotacaoVenda,dataHoraCotacao`)).json();
  const l = (r.value || []).map((x) => ({ em: Date.parse(`${x.dataHoraCotacao.slice(0, 19).replace(' ', 'T')}-03:00`), valor: Number(x.cotacaoVenda) })).filter((x) => x.em && x.valor > 0).sort((a, b) => a.em - b.em);
  if (!l.length) throw new Error('Banco Central sem dados');
  return l.slice(-30);
});
let dolarBom = null;
const lerDolar = comMemoria(2 * 60e3, async () => {
  const [agora, dias] = await Promise.all([
    baixar('https://economia.awesomeapi.com.br/json/last/USD-BRL').then((r) => r.json()).then((r) => {
      const d = r.USDBRL, n = { valor: Number(d.bid), variacao: Number(d.pctChange), maxima: Number(d.high), minima: Number(d.low), em: Number(d.timestamp) * 1000 };
      if (!(n.valor > 0)) throw new Error('resposta inesperada');
      return { ...n, fonte: 'AwesomeAPI' };
    }).catch(() => null),
    lerPtax().catch(() => []),
  ]);
  const u = dias.at(-1), p = dias.at(-2);
  const base = agora || (u && { valor: u.valor, variacao: p ? (u.valor / p.valor - 1) * 100 : 0, maxima: null, minima: null, em: u.em, fonte: 'Banco Central' });
  if (base) dolarBom = { ...base, dias };
  return dolarBom; // sem internet, fica o último valor, com o horário dele
});

/* ---------- cotações ---------- */

// id: [nome, onde, símbolo no Yahoo Finance, tipo]. Moedas em reais; bolsas em pontos.
const COTACOES = {
  usd: ['Dólar', 'Comercial', 'USDBRL=X', 'moeda'], eur: ['Euro', 'Comercial', 'EURBRL=X', 'moeda'], btc: ['Bitcoin', 'Em reais', 'BTC-BRL', 'cripto'],
  ibov: ['Ibovespa', 'São Paulo', '^BVSP', 'bolsa'], ewz: ['Brasil em dólar', 'EWZ, Nova York', 'EWZ', 'dolar'], sp500: ['S&P 500', 'Nova York', '^GSPC', 'bolsa'], nasdaq: ['Nasdaq', 'Nova York', '^IXIC', 'bolsa'], dow: ['Dow Jones', 'Nova York', '^DJI', 'bolsa'],
  ftse: ['FTSE 100', 'Londres', '^FTSE', 'bolsa'], dax: ['DAX', 'Frankfurt', '^GDAXI', 'bolsa'], cac: ['CAC 40', 'Paris', '^FCHI', 'bolsa'], stoxx: ['Euro Stoxx 50', 'Europa', '^STOXX50E', 'bolsa'],
  nikkei: ['Nikkei 225', 'Tóquio', '^N225', 'bolsa'], hangseng: ['Hang Seng', 'Hong Kong', '^HSI', 'bolsa'], xangai: ['Xangai', 'China', '000001.SS', 'bolsa'],
};
const RESERVA = { usd: 'USD-BRL', eur: 'EUR-BRL', btc: 'BTC-BRL' }; // AwesomeAPI, se o Yahoo falhar
const AGENTE = { 'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Safari/605.1.15' };
const ultimas = {}; // sem internet, fica o último valor, com o horário dele
const falhas = {}; // último erro de cada cotação, para o diagnóstico
// O Yahoo recusa (429) o Node e o curl, mas aceita a rede do próprio macOS (nscurl, a mesma do Safari).
function lerGrafico(id, r) {
  const x = r?.chart?.result?.[0], m = x?.meta;
  if (!(m?.regularMarketPrice > 0)) throw new Error('resposta inesperada');
  const antes = m.chartPreviousClose || m.previousClose, p = m.currentTradingPeriod?.regular, agora = Date.now() / 1000;
  const fechou = (x.indicators?.quote?.[0]?.close || []).filter((v) => v > 0), passo = Math.max(1, Math.ceil(fechou.length / 40));
  return {
    valor: m.regularMarketPrice, anterior: antes || null, maxima: m.regularMarketDayHigh || null, minima: m.regularMarketDayLow || null, variacao: antes ? (m.regularMarketPrice / antes - 1) * 100 : 0, em: m.regularMarketTime * 1000,
    aberto: COTACOES[id][3] === 'cripto' || (p ? agora >= p.start && agora < p.end : null), serie: fechou.filter((_, i) => i % passo === 0 || i === fechou.length - 1),
  };
}
async function yahooNativo(sim) {
  let ultimo = 'sem resposta';
  for (const host of ['query1', 'query2']) {
    const r = await mac.baixarNativo(`https://${host}.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(sim)}?range=1d&interval=15m`, { 'User-Agent': AGENTE['User-Agent'], Accept: 'application/json' });
    if (r.ok && r.saida.includes('"chart"')) return JSON.parse(r.saida);
    ultimo = (r.saida || r.falha || 'sem resposta').trim().slice(-160);
  }
  throw new Error(`nscurl: ${ultimo}`);
}
async function cotarYahoo(ids) { // devolve { id: valor | Error }, poucos pedidos de cada vez
  const fora = {};
  for (let i = 0; i < ids.length; i += 4) {
    await Promise.all(ids.slice(i, i + 4).map(async (id) => {
      try { fora[id] = lerGrafico(id, await yahooNativo(COTACOES[id][2])); } catch (e) { fora[id] = e; }
    }));
  }
  if (ids.includes('btc') && fora.btc instanceof Error && fora.usd?.anterior) { // o Yahoo nem sempre tem o Bitcoin em reais: usa em dólar e converte
    try {
      const b = lerGrafico('btc', await yahooNativo('BTC-USD')), hoje = fora.usd.valor, ontem = fora.usd.anterior;
      const anterior = b.anterior && b.anterior * ontem;
      fora.btc = { ...b, valor: b.valor * hoje, anterior, maxima: b.maxima && b.maxima * hoje, minima: b.minima && b.minima * hoje, variacao: anterior ? (b.valor * hoje / anterior - 1) * 100 : 0, serie: b.serie.map((v) => v * hoje) };
    } catch { /* fica a reserva */ }
  }
  return fora;
}
async function cotarReserva() {
  const r = await (await baixar(`https://economia.awesomeapi.com.br/json/last/${Object.values(RESERVA).join(',')}`)).json(), l = {};
  for (const [id, par] of Object.entries(RESERVA)) { const d = r[par.replace('-', '')]; if (Number(d?.bid) > 0) l[id] = { valor: Number(d.bid), variacao: Number(d.pctChange), em: Number(d.timestamp) * 1000, aberto: null, serie: [] }; }
  return l;
}
const lerCotacoes = comMemoria(60e3, async () => {
  const ids = Object.keys(COTACOES), y = await cotarYahoo(ids), r = ids.map((id) => (y[id] instanceof Error ? { status: 'rejected', reason: y[id] } : { status: 'fulfilled', value: y[id] }));
  ids.forEach((id, i) => { if (r[i].status === 'rejected') falhas[id] = r[i].reason?.message; else delete falhas[id]; });
  let reserva = null;
  for (const [i, id] of ids.entries()) {
    if (r[i].status === 'fulfilled') { ultimas[id] = r[i].value; continue; }
    if (RESERVA[id]) { reserva ||= await cotarReserva().catch(() => ({})); if (reserva[id]) ultimas[id] = reserva[id]; }
  }
  return { itens: Object.fromEntries(ids.filter((id) => ultimas[id]).map((id) => [id, { nome: COTACOES[id][0], onde: COTACOES[id][1], tipo: COTACOES[id][3], ...ultimas[id] }])) };
});

module.exports = { COTACOES, lerCotacoes, falhasCotacoes: () => ({ ...falhas }), lerDolar, lerMidia, comandarMidia, COMANDOS_MIDIA, lerCapa: () => capa, criarAgenda, testarLink, lerIcs, lerTimer, comandarTimer, lerIa, vigiarInternet, lerInternet, testarVelocidade, criarGithub, consultarGithub, SCRIPTS: { S_MIDIA, S_MIDIA_CMD, S_AGENDA } };
