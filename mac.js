'use strict';
// Tudo o que o DeckPhone pede ao macOS passa por aqui.
// Os programas e os scripts são fixos; do celular só chegam números já conferidos.
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const crypto = require('node:crypto');
const { execFile, spawn } = require('node:child_process');

const OPEN = '/usr/bin/open', VM_STAT = '/usr/bin/vm_stat', PMSET = '/usr/bin/pmset',
  OSASCRIPT = '/usr/bin/osascript', SCREENCAPTURE = '/usr/sbin/screencapture', SIPS = '/usr/bin/sips',
  SYSCTL = '/usr/sbin/sysctl', PLUTIL = '/usr/bin/plutil', CAFFEINATE = '/usr/bin/caffeinate', NETSTAT = '/usr/sbin/netstat', AFPLAY = '/usr/bin/afplay', ROUTE = '/sbin/route', PS = '/bin/ps';

const rodar = (prog, args, timeout = 6000) => new Promise((ok) => {
  execFile(prog, args, { timeout, maxBuffer: 4e6 }, (erro, saida, falha) => ok({ ok: !erro, saida, falha: String(falha || erro?.message || '').trim() }));
});
const esperar = (ms) => new Promise((ok) => setTimeout(ok, ms));

const avisados = new Set();
function avisarFalha(oque, texto) { // cada problema aparece uma vez só no Terminal
  if (avisados.has(oque + texto)) return;
  avisados.add(oque + texto);
  console.error(`  ${oque}: ${texto}`);
}
async function jxa(nome, script, args = [], espera = 6000) {
  const r = await rodar(OSASCRIPT, ['-l', 'JavaScript', '-e', script, ...args.map(String)], espera);
  try { return JSON.parse(r.saida); } catch { avisarFalha(nome, r.falha || 'sem resposta'); return null; }
}

// Baixa pela rede do próprio macOS (nscurl usa a mesma pilha do Safari).
const baixarNativo = (url, cabecalhos = {}, espera = 10000) => rodar('/usr/bin/nscurl', [...Object.entries(cabecalhos).flatMap(([k, v]) => ['-H', `${k}: ${v}`]), url], espera);
const jxaBruto = (script, args = [], espera = 6000) => rodar(OSASCRIPT, ['-l', 'JavaScript', '-e', script, ...args.map(String)], espera);
const applescript = (linhas, espera = 10000) => rodar(OSASCRIPT, linhas.flatMap((l) => ['-e', l]), espera);
// Notificação e som no Mac. Os textos são sempre fixos, escritos no programa.
function avisarNoMac(titulo, texto) {
  applescript([`display notification "${texto}" with title "${titulo}"`]);
  rodar(AFPLAY, ['/System/Library/Sounds/Glass.aiff'], 15000).then(() => rodar(AFPLAY, ['/System/Library/Sounds/Glass.aiff'], 15000));
}
async function trafego() { // bytes que entraram e saíram pelas placas de rede (en0, en1…)
  const { saida } = await rodar(NETSTAT, ['-ibn']);
  const l = (saida || '').split('\n').map((x) => x.trim().split(/\s+/)), c = l[0] || [], ent = c.indexOf('Ibytes'), sai = c.indexOf('Obytes');
  if (ent < 0) return null;
  const r = { entra: 0, sai: 0 };
  for (const x of l) if (/^en\d+$/.test(x[0]) && x[2]?.startsWith('<Link')) { const f = x.length - c.length; r.entra += Number(x[ent + f]) || 0; r.sai += Number(x[sai + f]) || 0; } // sem endereço MAC a linha tem uma coluna a menos
  return r;
}
// Velocidade em uso agora, em bytes por segundo.
let bytes = null, rede = { desce: 0, sobe: 0 }, medindo = null;
function vazao() {
  if (bytes && Date.now() - bytes.em < 900) return Promise.resolve(rede);
  return medindo ||= trafego().then((t) => {
    const em = Date.now(), s = bytes && (em - bytes.em) / 1000;
    if (t) { rede = s && s < 20 ? { desce: Math.max(0, t.entra - bytes.entra) / s, sobe: Math.max(0, t.sai - bytes.sai) / s } : { desce: 0, sobe: 0 }; bytes = { em, ...t }; }
    return rede;
  }).finally(() => { medindo = null; });
}
// Wi-Fi ou cabo, e a faixa do Wi-Fi. O nome da rede não é lido, porque pediria a localização.
const S_WIFI = `ObjC.import('CoreWLAN');
function run(){const i=$.CWWiFiClient.sharedWiFiClient.interface;if(i.isNil()||!i.powerOn)return '{}';const c=i.wlanChannel;if(c.isNil())return '{}';
return JSON.stringify({nome:ObjC.unwrap(i.interfaceName),faixa:Number(c.channelBand),canal:Number(c.channelNumber),taxa:Number(i.transmitRate)})}`;
let ligacao = null, ligacaoEm = 0;
async function buscarConexao() {
  const [w, rota] = await Promise.all([jxa('Wi-Fi', S_WIFI), rodar(ROUTE, ['-n', 'get', 'default'])]);
  const por = /interface: (\w+)/.exec(rota.saida || '')?.[1] || '', faixa = { 1: '2,4 GHz', 2: '5 GHz', 3: '6 GHz' }[w?.faixa];
  ligacao = faixa && (w.nome === por || !/^en/.test(por)) ? { tipo: 'wifi', faixa, canal: w.canal, taxa: w.taxa } : /^en/.test(por) ? { tipo: 'cabo' } : null;
}
function conexao() { // atualiza sem atrasar quem pediu
  if (Date.now() - ligacaoEm > 10e3) { ligacaoEm = Date.now(); buscarConexao(); }
  return ligacao;
}

/* ---------- abrir ---------- */

const abrirArgs = async (args) => (await rodar(OPEN, args, 15000)).ok;
const abrirApp = (nome) => abrirArgs(nome === 'Finder' ? ['-a', 'Finder', os.homedir()] : ['-a', nome]);
const abrirSite = (url) => abrirArgs([url]);

/* ---------- apps instalados e os ícones deles ---------- */

// Desenha o ícone que o próprio macOS mostra e grava em PNG. Argumentos: pasta, depois pares id, caminho.
const S_ICONES = `ObjC.import('AppKit');
function run(a){const fm=$.NSFileManager.defaultManager,ws=$.NSWorkspace.sharedWorkspace,r=[];
try{const ap=$.NSAppearance.appearanceNamed('NSAppearanceNameDarkAqua');$.NSApplication.sharedApplication.appearance=ap;$.NSAppearance.setCurrentAppearance(ap)}catch(e){} // ícones no modo escuro, quando o app tem
for(let i=1;i<a.length;i+=2){const id=a[i],c=a[i+1];let ok=false,nome='';
try{nome=ObjC.unwrap(fm.displayNameAtPath($(c)))||''}catch(e){}
try{const f=ws.iconForFile($(c)),n=$.NSImage.alloc.initWithSize($.NSMakeSize(160,160));
n.lockFocus;f.drawInRectFromRectOperationFraction($.NSMakeRect(0,0,160,160),$.NSMakeRect(0,0,0,0),2,1);n.unlockFocus;
const p=$.NSBitmapImageRep.imageRepWithData(n.TIFFRepresentation).representationUsingTypeProperties(4,$({}));
ok=!!p.writeToFileAtomically($(a[0]+'/'+id+'.png'),true)}catch(e){}
r.push({id:id,nome:nome,ok:ok})}
return JSON.stringify(r)}`;

function localizarApps() { // nome do app -> caminho
  const casa = os.homedir(), achados = new Map();
  for (const p of ['/Applications', '/Applications/Utilities', '/System/Applications', '/System/Applications/Utilities',
    path.join(casa, 'Applications'), path.join(casa, 'Applications/Chrome Apps.localized'), path.join(casa, 'Applications/Brave Browser Apps.localized')]) {
    let itens = [];
    try { itens = fs.readdirSync(p); } catch { /* pasta não existe neste Mac */ }
    for (const i of itens) if (i.endsWith('.app') && !i.startsWith('.') && !achados.has(i.slice(0, -4))) achados.set(i.slice(0, -4), path.join(p, i));
  }
  for (const [nome, opcoes] of [['Finder', ['/System/Library/CoreServices/Finder.app']], ['Safari', ['/Applications/Safari.app', '/System/Cryptexes/App/System/Applications/Safari.app']]]) {
    const c = opcoes.find((o) => fs.existsSync(o));
    if (c && !achados.has(nome)) achados.set(nome, c);
  }
  for (const [nome, c] of achados) { try { achados.set(nome, fs.realpathSync(c)); } catch { /* fica o caminho original */ } } // atalho viria com setinha no ícone
  return achados;
}
async function iconePeloPacote(caminho, destino) { // plano B: o arquivo .icns dentro do app
  const r = await rodar(PLUTIL, ['-extract', 'CFBundleIconFile', 'raw', path.join(caminho, 'Contents/Info.plist')]);
  if (!r.ok) return false;
  const icns = path.join(caminho, 'Contents/Resources', path.basename(r.saida.trim()).replace(/(\.icns)?$/, '.icns'));
  return fs.existsSync(icns) && (await rodar(SIPS, ['-s', 'format', 'png', '-Z', '256', icns, '--out', destino])).ok && fs.existsSync(destino);
}
const catalogo = new Map(); // id -> { nome, app, icone }
let catalogando = null;
function atualizarCatalogo(pasta) {
  return catalogando ||= (async () => {
    const arq = path.join(pasta, 'nomes.json');
    let guardados = {};
    try { guardados = JSON.parse(fs.readFileSync(arq, 'utf8')); } catch { /* primeira vez */ }
    const faltam = [], vivos = new Set();
    for (const [app, caminho] of localizarApps()) {
      const id = crypto.createHash('sha256').update(caminho).digest('hex').slice(0, 24);
      let data = 0;
      try { data = Math.round(fs.statSync(caminho).mtimeMs); } catch { continue; }
      vivos.add(id);
      const g = guardados[id];
      if (g?.data === data && g.escuro && !g.nome.includes('\u00AD')) catalogo.set(id, { nome: g.nome, app, icone: g.icone });
      else { if (!catalogo.has(id)) catalogo.set(id, { nome: app, app, icone: false }); faltam.push({ id, app, caminho, data }); }
    }
    for (const id of catalogo.keys()) if (!vivos.has(id)) catalogo.delete(id);
    while (faltam.length) {
      const lote = faltam.splice(0, 20);
      const r = await jxa('Ícones dos apps', S_ICONES, [pasta, ...lote.flatMap((f) => [f.id, f.caminho])], 60000) || [];
      for (const f of lote) {
        const x = r.find((y) => y.id === f.id), destino = path.join(pasta, f.id + '.png');
        const icone = !!x?.ok || await iconePeloPacote(f.caminho, destino);
        const nome = (x?.nome || f.app).replace(/\.app$|\u00AD/g, '');
        catalogo.set(f.id, { nome, app: f.app, icone });
        guardados[f.id] = { nome, icone, data: f.data, escuro: true };
      }
      fs.writeFileSync(arq, JSON.stringify(guardados), { mode: 0o600 });
    }
  })().catch((e) => avisarFalha('Catálogo de apps', e.message)).finally(() => { catalogando = null; });
}
const lerCatalogo = () => [...catalogo].map(([id, c]) => ({ id, ...c })).sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));

/* ---------- desempenho ---------- */

const PONTOS = 60; // um minuto de histórico
const somar = () => os.cpus().map(({ times: t }) => ({ total: t.user + t.nice + t.sys + t.idle + t.irq, livre: t.idle, sistema: t.sys + t.irq }));
let antes = somar(), nucleos = antes.map(() => 0), sistema = 0;
const historicoCpu = [], historicoSistema = [], historicoMemoria = [];
const guardar = (lista, v) => { lista.push(Math.round(v * 1000) / 1000); if (lista.length > PONTOS) lista.shift(); };
const media = (l) => l.reduce((s, v) => s + v, 0) / (l.length || 1);

setInterval(() => {
  const agora = somar();
  sistema = media(agora.map((n, i) => {
    const total = n.total - (antes[i]?.total ?? 0);
    return total > 0 ? Math.min(1, Math.max(0, (n.sistema - antes[i].sistema) / total)) : 0;
  }));
  nucleos = agora.map((n, i) => {
    const total = n.total - (antes[i]?.total ?? 0);
    return total > 0 ? Math.min(1, Math.max(0, 1 - (n.livre - antes[i].livre) / total)) : nucleos[i] || 0;
  });
  antes = agora;
  guardar(historicoCpu, media(nucleos));
  guardar(historicoSistema, sistema);
}, 1000).unref();

// Mesma conta do Monitor de Atividade: memória de apps + reservada + comprimida.
function calcularMemoria(saida) {
  const pagina = Number(/page size of (\d+)/.exec(saida)?.[1]);
  const n = (rotulo) => Number(new RegExp(`^"?${rotulo}"?:\\s+(\\d+)`, 'm').exec(saida)?.[1]);
  const usado = (n('Anonymous pages') - n('Pages purgeable') + n('Pages wired down') + n('Pages occupied by compressor')) * pagina;
  return Number.isFinite(usado) ? { usado, total: os.totalmem() } : null;
}
function lerDisco() {
  for (const p of ['/System/Volumes/Data', '/']) {
    try { const d = fs.statfsSync(p); return { livre: d.bavail * d.bsize, total: d.blocks * d.bsize }; } catch { /* tenta o próximo */ }
  }
  return null;
}
function calcularBateria(saida) {
  const m = /InternalBattery[^\n]*?(\d+)%/.exec(saida);
  if (!m) return null;
  const resto = /(\d+):(\d\d) remaining/.exec(saida);
  return { nivel: Number(m[1]) / 100, tomada: /AC Power/.test(saida), minutos: resto && Number(resto[1]) * 60 + Number(resto[2]) || null };
}
let memoria = null, memoriaEm = 0, lento = null, lentoEm = 0;
async function desempenho(comHistorico) {
  const agora = Date.now();
  if (agora - lentoEm > 5e3) {
    lentoEm = agora;
    const [bat, pressao] = await Promise.all([rodar(PMSET, ['-g', 'batt']), rodar(SYSCTL, ['-n', 'kern.memorystatus_vm_pressure_level'])]);
    // Pressão de memória como o Monitor de Atividade mostra: 1 verde, 2 amarelo, 4 vermelho.
    lento = { disco: lerDisco(), bateria: calcularBateria(bat.saida || ''), pressao: Number(pressao.saida) || 1 };
  }
  if (agora - memoriaEm > 900) {
    if (agora - memoriaEm > 5000) historicoMemoria.length = 0; // ficou parado: não emenda o gráfico
    memoriaEm = agora;
    memoria = calcularMemoria((await rodar(VM_STAT, [])).saida || '');
    if (memoria) guardar(historicoMemoria, memoria.usado / memoria.total);
  }
  return { ligado: os.uptime(), rede: { ...await vazao(), conexao: conexao() }, cpu: media(nucleos), sistema, nucleos, memoria, ...lento, ...(comHistorico ? { historico: { cpu: historicoCpu, sistema: historicoSistema, memoria: historicoMemoria } } : {}) };
}

// Apps que mais usam o processador, juntando os processos auxiliares de cada um.
let processosEm = 0, processosAntes = [];
async function processos() {
  if (Date.now() - processosEm < 2500) return processosAntes;
  processosEm = Date.now();
  const { saida } = await rodar(PS, ['-Aceo', 'pcpu=,rss=,comm=']), por = new Map();
  for (const l of (saida || '').split('\n')) {
    const m = /^\s*([\d.,]+)\s+(\d+)\s+(.+)$/.exec(l);
    if (!m) continue;
    const nome = m[3].trim().replace(/ (Helper|Web Content|Networking|Graphics and Media)\b.*$/, '').slice(0, 40), p = por.get(nome) || { nome, cpu: 0, memoria: 0 };
    p.cpu += Number(m[1].replace(',', '.')) / 100 / os.cpus().length; p.memoria += Number(m[2]) * 1024; por.set(nome, p);
  }
  return processosAntes = [...por.values()].sort((a, b) => b.cpu - a.cpu).slice(0, 5);
}

/* ---------- apps abertos ---------- */

const VALOR = 'const v=(o,...n)=>{for(const k of n){let x;try{x=o[k]}catch(e){}if(x!==undefined)return typeof x==="function"?x.call(o):x}};';
const S_APPS = `ObjC.import('AppKit');${VALOR}
function run(){return JSON.stringify($.NSWorkspace.sharedWorkspace.runningApplications.js.filter(a=>Number(a.activationPolicy)===0).map(a=>({
pid:Number(a.processIdentifier),nome:ObjC.unwrap(a.localizedName)||'App',id:ObjC.unwrap(a.bundleIdentifier)||'',oculto:!!v(a,'isHidden','hidden'),ativo:!!v(a,'isActive','active')})))}`;
const S_ACAO = `ObjC.import('AppKit');
function run(a){const p=$.NSRunningApplication.runningApplicationWithProcessIdentifier(Number(a[1]));
if(p.isNil()||Number(p.activationPolicy)!==0)return 'false';
const r=a[0]==='fechar'?p.terminate:p.hide;return JSON.stringify(!!r)}`;

// Fechar o app que roda este servidor desligaria o próprio deck.
const hospedeiro = process.env.__CFBundleIdentifier || { Apple_Terminal: 'com.apple.Terminal', 'iTerm.app': 'com.googlecode.iterm2', vscode: 'com.microsoft.VSCode' }[process.env.TERM_PROGRAM] || '';
const podeFechar = (a) => a.id !== 'com.apple.finder' && a.id !== hospedeiro;

async function appsAbertos() {
  const l = await jxa('Apps abertos', S_APPS);
  return l && l.map((a) => ({ ...a, fecha: podeFechar(a), motivo: a.id === hospedeiro ? 'Mantém o deck ligado' : '' }))
    .sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));
}
async function agirNoApp(acao, pid) {
  const achar = async () => (await appsAbertos())?.find((a) => a.pid === pid);
  const app = await achar();
  if (!app) return { ok: false, mensagem: 'Esse app não está mais aberto' };
  if (acao === 'mostrar') {
    const ok = !!app.id && await abrirArgs(['-b', app.id]);
    return { ok, mensagem: ok ? `${app.nome} na tela` : `O Mac não mostrou ${app.nome}` };
  }
  if (acao === 'fechar' && !podeFechar(app)) return { ok: false, mensagem: `${app.nome} não pode ser fechado por aqui` };
  await jxa('Ação em app', S_ACAO, [acao, pid]);
  for (let i = 0; i < 4; i++) {
    await esperar(i ? 500 : 250);
    const depois = await achar();
    if (acao === 'fechar' && !depois) return { ok: true, mensagem: `${app.nome} fechado` };
    if (acao === 'minimizar' && depois?.oculto) return { ok: true, mensagem: `${app.nome} minimizado` };
  }
  return { ok: false, mensagem: acao === 'fechar' ? `${app.nome} ainda está aberto. Veja se ele pede confirmação no Mac` : `O Mac não minimizou ${app.nome}` };
}

/* ---------- tela ---------- */

const PERMISSAO = 'const pode=(f)=>{try{ObjC.bindFunction(f,["bool",[]]);return !!$[f]()}catch(e){return null}};';
const S_TELAS = `ObjC.import('AppKit');ObjC.import('CoreGraphics');${PERMISSAO}
function run(a){const l=$.NSScreen.screens.js,h=Number(l[0].frame.size.height);
const ver=pode('CGPreflightScreenCaptureAccess');if(ver===false&&a[0]==='pedir')pode('CGRequestScreenCaptureAccess');
return JSON.stringify({ver,telas:l.map(s=>{const f=s.frame;return{x:Number(f.origin.x),y:h-Number(f.origin.y)-Number(f.size.height),l:Number(f.size.width),a:Number(f.size.height)}})})}`;
const S_MOUSE = `ObjC.import('CoreGraphics');${PERMISSAO}
function run(a){if(pode('CGPreflightPostEventAccess')===false){pode('CGRequestPostEventAccess');return 'false'}
const [acao,x,y]=[a[0],Number(a[1]),Number(a[2])],p=$.CGPointMake(x,y);
const e=(t,b,n)=>{const m=$.CGEventCreateMouseEvent($(),t,p,b);if(n)$.CGEventSetIntegerValueField(m,1,n);$.CGEventPost(0,m);delay(0.02)};
e(5,0);
if(acao==='clique'){e(1,0,1);e(2,0,1)}
if(acao==='duplo'){e(1,0,1);e(2,0,1);e(1,0,2);e(2,0,2)}
if(acao==='direito'){e(3,1,1);e(4,1,1)}
if(acao==='subir'||acao==='descer'){$.CGEventPost(0,$.CGEventCreateScrollWheelEvent2($(),0,1,acao==='subir'?320:-320,0,0))}
return 'true'}`;
const ACOES_MOUSE = ['clique', 'duplo', 'direito', 'subir', 'descer'];

let telas = null, telasEm = 0, jaPediu = false;
async function lerTelas() {
  if (!telas || Date.now() - telasEm > (telas.ver === false ? 2000 : 15000)) {
    telas = await jxa('Tela', S_TELAS, [jaPediu ? '' : 'pedir']);
    jaPediu = true;
    telasEm = Date.now();
  }
  return telas;
}
const pastaTela = fs.mkdtempSync(path.join(os.tmpdir(), 'deckphone-'));
process.on('exit', () => { try { fs.rmdirSync(pastaTela); } catch { /* já não existe ou ainda em uso */ } });

const SEM_PERMISSAO = 'No Mac, abra Ajustes > Privacidade e Segurança > Gravação de Tela, ative o Terminal e reinicie o DeckPhone.';
const capturas = new Map(); // tela+qualidade -> captura em andamento, para dois celulares dividirem a mesma
let vez = Promise.resolve(), contador = 0;
const QUALIDADE = { normal: ['1440', '55'], nitida: ['2560', '65'], leve: ['1000', '42'] }; // leve = internet do celular
function capturar(tela, modo) {
  const chave = `${tela}${modo}`;
  if (!capturas.has(chave)) {
    const c = vez.then(() => capturarAgora(tela, modo)).finally(() => capturas.delete(chave));
    vez = c.catch(() => {});
    capturas.set(chave, c);
  }
  return capturas.get(chave);
}
async function capturarAgora(tela, modo) {
  const t = await lerTelas();
  if (t?.ver === false) return { mensagem: SEM_PERMISSAO };
  if (t && !t.telas[tela]) return { mensagem: 'Essa tela não está mais conectada.', status: 404 };
  const bruto = path.join(pastaTela, `${++contador}.jpg`), pronto = path.join(pastaTela, `${contador}-p.jpg`);
  try {
    const r = await rodar(SCREENCAPTURE, ['-x', '-C', '-t', 'jpg', '-D', String(tela + 1), bruto]);
    if (!r.ok || !fs.existsSync(bruto)) {
      avisarFalha('Tela', r.falha || 'captura vazia');
      return { mensagem: 'O Mac não entregou a imagem. Ele pode estar bloqueado ou com a tela apagada.' };
    }
    await rodar(SIPS, ['-Z', QUALIDADE[modo][0], '-s', 'format', 'jpeg', '-s', 'formatOptions', QUALIDADE[modo][1], bruto, '--out', pronto]);
    return { imagem: fs.readFileSync(fs.existsSync(pronto) ? pronto : bruto), telas: t?.telas.length || 1 };
  } finally {
    for (const f of [bruto, pronto]) fs.rmSync(f, { force: true });
  }
}
async function mouse(acao, tela, fx, fy) {
  const t = (await lerTelas())?.telas[tela];
  if (!t) return { ok: false, mensagem: 'Essa tela não está mais conectada' };
  const x = t.x + Math.min(t.l - 1, Math.round(fx * t.l)), y = t.y + Math.min(t.a - 1, Math.round(fy * t.a));
  const r = await jxa('Mouse', S_MOUSE, [acao, x, y]);
  if (r === true) return { ok: true };
  return { ok: false, mensagem: r === false ? 'No Mac, ative o Terminal em Ajustes > Privacidade e Segurança > Acessibilidade' : 'O Mac não aceitou o toque' };
}

/* ---------- aba Controles ---------- */

const CONTROLES_FABRICA = ['micro', 'mudo', 'menos', 'mais', 'captura', 'terminal', 'downloads', 'bloquear', 'acordar'];
const CONTROLES = [...CONTROLES_FABRICA, 'tocar', 'proxima', 'anterior', 'brilhomenos', 'brilhomais', 'missao', 'mesa', 'spotlight', 'apagar', 'ajustes'];
// Responde sempre com o estado depois da ação. Algumas saídas de som, como monitores, não têm volume: vem null.
const S_SOM = `function run(a){const x=Application.currentApplication();x.includeStandardAdditions=true;
const n=v=>typeof v==='number'?v:null,ler=()=>{const v=x.getVolumeSettings();return{volume:n(v.outputVolume),mudo:v.outputMuted===true,micro:n(v.inputVolume)}};
const s=ler(),q=Number(a[1]);
if(a[0]==='volume'&&s.volume!==null)x.setVolume(null,{outputVolume:Math.min(100,Math.max(0,s.volume+q)),outputMuted:false});
if(a[0]==='mudo'&&s.volume!==null)x.setVolume(null,{outputMuted:!s.mudo});
if(a[0]==='micro'&&s.micro!==null)x.setVolume(null,{inputVolume:q});
return JSON.stringify(ler())}`;
const S_BLOQUEAR = `ObjC.import('Foundation');
function run(){$.NSBundle.bundleWithPath('/System/Library/PrivateFrameworks/login.framework').load;
ObjC.bindFunction('SACLockScreenImmediate',['int',[]]);return JSON.stringify(Number($.SACLockScreenImmediate()))}`;
const lerSom = () => jxa('Som', S_SOM);
let nivelMicro = 75, filaSom = Promise.resolve();
async function agirNoSom(acao) {
  let s;
  if (acao === 'micro') {
    const a = await lerSom();
    if (a?.micro > 0) nivelMicro = a.micro;
    s = a && a.micro != null ? await jxa('Som', S_SOM, ['micro', a.micro > 0 ? 0 : nivelMicro]) : a;
    if (s && s.micro == null) return { ok: false, mensagem: 'Este microfone não deixa mudar o volume pelo Mac' };
    return s ? { ok: true, mensagem: s.micro ? 'Microfone ligado' : 'Microfone mudo', som: s } : { ok: false, mensagem: 'O Mac não respondeu' };
  }
  s = await jxa('Som', S_SOM, acao === 'mudo' ? ['mudo'] : ['volume', acao === 'mais' ? 6 : -6]);
  if (!s) return { ok: false, mensagem: 'O Mac não respondeu' };
  if (s.volume == null) return { ok: false, mensagem: 'Esta saída de som não deixa mudar o volume pelo Mac' };
  return { ok: true, mensagem: s.mudo ? 'Som mudo' : `Volume ${s.volume}%`, som: s };
}
async function salvarCaptura() { // uma imagem por tela, na Mesa, com o som normal de captura
  const t = await lerTelas();
  if (t?.ver === false) return { ok: false, mensagem: SEM_PERMISSAO };
  const d = new Date(), p = (n) => String(n).padStart(2, '0'), quantas = t?.telas.length || 1;
  const base = `Captura ${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} às ${p(d.getHours())}.${p(d.getMinutes())}.${p(d.getSeconds())}`;
  const arqs = Array.from({ length: quantas }, (_, i) => path.join(os.homedir(), 'Desktop', `${base}${i ? ` (${i + 1})` : ''}.png`));
  const r = await rodar(SCREENCAPTURE, arqs, 30000);
  const ok = fs.existsSync(arqs[0]);
  if (!ok) avisarFalha('Captura', r.falha || 'arquivo não foi criado');
  return { ok, mensagem: ok ? (quantas > 1 ? `${quantas} capturas salvas na Mesa` : 'Captura salva na Mesa') : 'O Mac não salvou a captura. Se ele pedir acesso à Mesa, permita' };
}
async function controlar(acao) {
  if (['micro', 'mudo', 'menos', 'mais'].includes(acao)) { // um de cada vez, para toques rápidos não se atropelarem
    const r = filaSom.then(() => agirNoSom(acao));
    filaSom = r.catch(() => {});
    return r;
  }
  if (acao === 'captura') return salvarCaptura();
  if (acao === 'terminal') { const ok = await abrirApp('Terminal'); return { ok, mensagem: ok ? 'Terminal aberto' : 'O Mac não abriu o Terminal' }; }
  if (['brilhomenos', 'brilhomais', 'spotlight'].includes(acao)) { // teclas do Mac, pelo System Events (precisa de Acessibilidade)
    const tecla = { brilhomenos: 'key code 145', brilhomais: 'key code 144', spotlight: 'keystroke space using command down' }[acao];
    const r = await applescript([`tell application "System Events" to ${tecla}`]);
    if (!r.ok) return { ok: false, mensagem: /1002|não tem permissão|not allowed/i.test(r.falha) ? 'Libere o Terminal em Ajustes > Privacidade e Segurança > Acessibilidade' : 'O Mac não aceitou a tecla' };
    return { ok: true, mensagem: { brilhomenos: 'Brilho menor', brilhomais: 'Brilho maior', spotlight: 'Spotlight aberto' }[acao] };
  }
  if (acao === 'missao' || acao === 'mesa') { const ok = await abrirArgs(['-a', 'Mission Control', ...(acao === 'mesa' ? ['--args', '1'] : [])]); return { ok, mensagem: ok ? (acao === 'mesa' ? 'Mesa à mostra' : 'Mission Control') : 'O Mac não abriu o Mission Control' }; }
  if (acao === 'acordar') { // conta como atividade da pessoa: acende a tela e zera o tempo de repouso; não passa pela senha
    const { ok } = await rodar(CAFFEINATE, ['-u', '-t', '2']);
    return { ok, mensagem: ok ? 'Mac acordado' : 'O Mac não acendeu a tela' };
  }
  if (acao === 'apagar') { const { ok } = await rodar(PMSET, ['displaysleepnow']); return { ok, mensagem: ok ? 'Tela apagada' : 'O Mac não apagou a tela' }; }
  if (acao === 'ajustes') { const ok = await abrirArgs(['-b', 'com.apple.systempreferences']); return { ok, mensagem: ok ? 'Ajustes abertos' : 'O Mac não abriu os Ajustes' }; }
  if (acao === 'downloads') { const ok = await abrirArgs([path.join(os.homedir(), 'Downloads')]); return { ok, mensagem: ok ? 'Downloads aberta' : 'O Mac não abriu a pasta' }; }
  if (await jxa('Bloquear', S_BLOQUEAR) === 0) return { ok: true, mensagem: 'Mac bloqueado' };
  const { ok } = await rodar(PMSET, ['displaysleepnow']); // plano B: apaga a tela, e o macOS pede a senha conforme os Ajustes
  return { ok, mensagem: ok ? 'Tela apagada' : 'O Mac não bloqueou a tela' };
}
// Confere sem mudar nada se este macOS oferece o que as abas usam. Roda só quando existe dados/diagnosticar.
async function diagnosticar(midia) {
  const s = await lerSom(), igual = s?.micro != null ? await jxa('Som', S_SOM, ['micro', s.micro]) : null;
  await buscarConexao(); await vazao(); await esperar(1500);
  const trava = await jxa('Bloquear', `ObjC.import('Foundation');function run(){$.NSBundle.bundleWithPath('/System/Library/PrivateFrameworks/login.framework').load;
ObjC.bindFunction('dlopen',['void *',['char *','int']]);ObjC.bindFunction('dlsym',['void *',['void *','char *']]);
const h=$.dlopen('/System/Library/PrivateFrameworks/login.framework/login',9);return JSON.stringify({achou:String($.dlsym(h,'SACLockScreenImmediate'))})}`);
  const senha = await rodar('/usr/sbin/sysadminctl', ['-screenLock', 'status']), segura = await rodar(PMSET, ['-g', 'assertions']);
  return { senhaTela: `${senha.saida} ${senha.falha}`.trim().slice(-160), repouso: segura.saida.split('\n').filter((l) => /caffeinate|PreventSystemSleep/.test(l)).map((l) => l.trim()).slice(0, 4), som: s, gravaSom: JSON.stringify(igual) === JSON.stringify(s), conexao: ligacao, vazao: await vazao(), trava, midia };
}

/* ---------- desligar e finalizar sessão ---------- */

const ENERGIA = {
  desligar: ['tell application "System Events" to shut down'],
  // "log out" abre uma janela de confirmação; o evento "rlgo" finaliza direto. Se o Mac recusar, usa o comum.
  sessao: ['try', 'ignoring application responses', 'tell application "loginwindow" to «event aevtrlgo»', 'end ignoring',
    'on error', 'tell application "System Events" to log out', 'end try'],
};
const SEM_AUTOMACAO = 'No Mac, abra Ajustes > Privacidade e Segurança > Automação e ative System Events dentro do Terminal.';
const eventos = (comando, espera) => rodar(OSASCRIPT, ['-e', `tell application "System Events" to ${comando}`], espera);
// Leitura inofensiva: serve para o macOS pedir a permissão antes de ela ser necessária.
async function energiaLiberada() {
  const r = await eventos('count processes', 45000);
  if (r.ok) return { ok: true };
  avisarFalha('System Events', r.falha || 'sem resposta');
  // Só o erro -1743 quer dizer permissão negada. Outra falha não pode impedir a pessoa de sair.
  return /-1743/.test(r.falha) ? { ok: false, mensagem: SEM_AUTOMACAO } : { ok: true };
}

// O Terminal pergunta se pode fechar enquanto houver algo rodando nele. Por isso o servidor sai primeiro
// e o pedido ao Mac fica com um processo separado, que espera 2 segundos.
async function energia(acao) {
  const liberada = await energiaLiberada();
  if (!liberada.ok) return liberada;
  manterAcordado(false);
  spawn(OSASCRIPT, ['delay 2', ...ENERGIA[acao]].flatMap((linha) => ['-e', linha]), { detached: true, stdio: 'ignore' })
    .on('error', () => {}).unref();
  return { ok: true, mensagem: acao === 'desligar' ? 'O Mac está desligando' : 'O Mac está finalizando a sessão' };
}

// Na tomada, o Mac não entra em repouso sozinho enquanto o servidor roda. A tela continua apagando e bloqueando.
let cafe = null;
function manterAcordado(sim) {
  if (sim && !cafe) {
    const c = cafe = spawn(CAFFEINATE, ['-s', '-w', String(process.pid)], { stdio: 'ignore' });
    c.on('error', (e) => { avisarFalha('Repouso', e.message); if (cafe === c) cafe = null; });
    c.on('exit', () => { if (cafe === c) cafe = null; });
  } else if (!sim && cafe) { cafe.kill(); cafe = null; }
}

/* ---------- ligar junto com o Mac ---------- */

// O macOS lê esta pasta quando a pessoa entra na conta. O item abre o Terminal, porque é ele que tem as permissões de tela e mouse.
const AGENTE = path.join(os.homedir(), 'Library/LaunchAgents/local.deckphone.plist');
const xml = (t) => t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
function ligarNoInicio(sim, pastaDados) {
  if (!sim) { fs.rmSync(AGENTE, { force: true }); return; }
  const lancador = path.join(pastaDados, 'DeckPhone.command');
  const iniciar = path.join(__dirname, 'iniciar.command');
  fs.writeFileSync(lancador, `#!/bin/bash\n# Criado pelo DeckPhone para ligar junto com o Mac.\nclear\nexec /bin/bash '${iniciar.replace(/'/g, "'\\''")}'\n`, { mode: 0o700 });
  fs.mkdirSync(path.dirname(AGENTE), { recursive: true });
  fs.writeFileSync(AGENTE, `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0"><dict>
  <key>Label</key><string>local.deckphone</string>
  <key>RunAtLoad</key><true/>
  <key>LimitLoadToSessionType</key><string>Aqua</string>
  <key>ProgramArguments</key><array><string>${OPEN}</string><string>-a</string><string>Terminal</string><string>${xml(lancador)}</string></array>
</dict></plist>
`, { mode: 0o644 });
}
const ligaNoInicio = () => fs.existsSync(AGENTE);

module.exports = { rodar, processos, jxa, jxaBruto, baixarNativo, avisarNoMac, vazao, conexao, controlar, lerSom, CONTROLES, CONTROLES_FABRICA, diagnosticar, ligarNoInicio, ligaNoInicio, localizarApps, atualizarCatalogo, lerCatalogo, ENERGIA, energiaLiberada, energia, manterAcordado, abrirApp, abrirSite, desempenho, appsAbertos, agirNoApp, capturar, mouse, ACOES_MOUSE, SCRIPTS: { S_ICONES, S_APPS, S_ACAO, S_TELAS, S_MOUSE, S_WIFI, S_SOM, S_BLOQUEAR } };
