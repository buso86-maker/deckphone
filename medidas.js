'use strict';
// Medições detalhadas das janelas da aba Desempenho: quem usa cada parte do Mac e o que está acontecendo.
// Os programas são fixos e só leem; do celular chega apenas o nome da janela.
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const mac = require('./mac.js');
const { rodar } = mac;

const PS = '/bin/ps', TOP = '/usr/bin/top', VM_STAT = '/usr/bin/vm_stat', SYSCTL = '/usr/sbin/sysctl', PMSET = '/usr/bin/pmset',
  NETTOP = '/usr/bin/nettop', IOSTAT = '/usr/sbin/iostat', IOREG = '/usr/sbin/ioreg', PERFIL = '/usr/sbin/system_profiler', DU = '/usr/bin/du';
const numero = (t) => Number(String(t).replace(',', '.'));

// Medição que demora: responde na hora com o último valor e atualiza por trás. null = ainda medindo.
function fundo(validade, medir) {
  let valor = null, em = 0, vez = null;
  return () => {
    if (!vez && Date.now() - em > validade) vez = medir().then((v) => { valor = v; }, () => {}).finally(() => { em = Date.now(); vez = null; });
    return valor;
  };
}
function guardado(validade, medir) { // esta espera a resposta, mas não repete antes da hora
  let valor, em = 0;
  return () => { if (Date.now() - em > validade) { em = Date.now(); valor = medir(); } return valor; };
}

/* ---------- processos juntados por app ---------- */

const NOMES = { WindowServer: 'Janelas do macOS', kernel_task: 'Núcleo do macOS', mds: 'Busca (Spotlight)', mds_stores: 'Busca (Spotlight)', mdworker: 'Busca (Spotlight)', mdworker_shared: 'Busca (Spotlight)', corespotlightd: 'Busca (Spotlight)', photoanalysisd: 'Análise de fotos', photolibraryd: 'Biblioteca de fotos',
  backupd: 'Time Machine', cloudd: 'iCloud', bird: 'iCloud', fileproviderd: 'iCloud e nuvem', coreaudiod: 'Áudio', softwareupdated: 'Atualização do macOS', bluetoothd: 'Bluetooth', launchd: 'Início do macOS', mDNSResponder: 'Endereços da rede', nsurlsessiond: 'Downloads em segundo plano', trustd: 'Certificados', syspolicyd: 'Segurança do macOS', XprotectService: 'Antivírus do macOS', signpost_reporter: 'Relatórios do macOS', analyticsd: 'Relatórios do macOS', runningboardd: 'Gestão de apps do macOS', apsd: 'Notificações da Apple', top: 'DeckPhone', nettop: 'DeckPhone', screencapture: 'DeckPhone' };
const processos = guardado(1500, async () => {
  const { saida } = await rodar(PS, ['-Aceo', 'pid=,ppid=,pcpu=,rss=,comm=']), l = [{ pid: 0, pai: -1, cpu: 0, memoria: 0, nome: 'kernel_task' }]; // o ps não lista o núcleo, mas o top mede
  for (const t of (saida || '').split('\n')) {
    const m = /^\s*(\d+)\s+(\d+)\s+([\d.,]+)\s+(\d+)\s+(.+)$/.exec(t);
    if (m) l.push({ pid: Number(m[1]), pai: Number(m[2]), cpu: numero(m[3]) / 100 / os.cpus().length, memoria: Number(m[4]) * 1024, nome: m[5].trim() });
  }
  return l;
});
const abertos = guardado(4000, async () => await mac.appsAbertos() || []);
function nomear(p) {
  if (p.pid === process.pid || p.pai === process.pid) return 'DeckPhone';
  if (/^com\.apple\.WebKit/.test(p.nome)) return 'Páginas da web (Safari)';
  if (/^com\.apple\.Virtualization/.test(p.nome)) return 'Máquina virtual';
  if (/tailscale/i.test(p.nome)) return 'Tailscale';
  const n = p.nome.replace(/ (Helper|Web Content|Networking|Graphics and Media)\b.*$/, '').slice(0, 40);
  return NOMES[n] || n;
}
// valor(processo) diz quanto cada um usa; a lista sai somada por app, do maior para o menor.
async function porApp(valor, quantos = 10) {
  const [l, apps] = await Promise.all([processos(), abertos()]), por = new Map();
  for (const p of l) {
    const nome = nomear(p), g = por.get(nome) || { nome, valor: 0, pids: new Set() };
    g.valor += valor(p) || 0; g.pids.add(p.pid); por.set(nome, g);
  }
  const catalogo = new Map(mac.lerCatalogo().map((a) => [a.nome.toLowerCase(), a.id]));
  return [...por.values()].filter((g) => g.valor > 0).sort((a, b) => b.valor - a.valor).slice(0, quantos).map(({ nome, valor: v, pids }) => {
    const app = apps.find((a) => pids.has(a.pid)), final = app?.nome || nome, id = catalogo.get(final.toLowerCase());
    return { nome: final, valor: v, processos: pids.size, icone: id ? `app:${id}` : null, id: app?.id || '', pid: app?.fecha ? app.pid : null };
  });
}

/* ---------- cada janela ---------- */

// O top informa a memória como o Monitor de Atividade; o ps conta duas vezes a parte compartilhada.
const memoriaReal = fundo(4000, async () => {
  const { saida } = await rodar(TOP, ['-l', '1', '-n', '500', '-o', 'mem', '-stats', 'pid,mem'], 12000), por = new Map();
  for (const m of (saida || '').matchAll(/^\s*(\d+)\*?\s+([\d.,]+)([BKMG])[+-]?\s*$/gm)) por.set(Number(m[1]), numero(m[2]) * { B: 1, K: 1024, M: 1024 ** 2, G: 1024 ** 3 }[m[3]]);
  return por.size ? por : null;
});
async function memoria() {
  const [vm, troca] = await Promise.all([rodar(VM_STAT, []), rodar(SYSCTL, ['-n', 'vm.swapusage'])]);
  const pagina = Number(/page size of (\d+)/.exec(vm.saida)?.[1]) || 0, n = (r) => (Number(new RegExp(`^"?${r}"?:\\s+(\\d+)`, 'm').exec(vm.saida)?.[1]) || 0) * pagina;
  const real = memoriaReal(), usada = /used = ([\d.,]+)([KMG])/.exec(troca.saida || '');
  return {
    partes: { apps: Math.max(0, n('Anonymous pages') - n('Pages purgeable')), sistema: n('Pages wired down'), comprimida: n('Pages occupied by compressor'), cache: n('File-backed pages') + n('Pages purgeable'), livre: n('Pages free') },
    troca: usada ? numero(usada[1]) * { K: 1024, M: 1024 ** 2, G: 1024 ** 3 }[usada[2]] : 0,
    lista: await porApp((p) => real?.get(p.pid) ?? p.memoria),
  };
}
const chip = guardado(864e5, async () => {
  const [marca, niveis] = await Promise.all([rodar(SYSCTL, ['-n', 'machdep.cpu.brand_string']), rodar(SYSCTL, ['hw.perflevel0.name', 'hw.perflevel0.logicalcpu', 'hw.perflevel1.name', 'hw.perflevel1.logicalcpu'])]);
  const v = Object.fromEntries((niveis.saida || '').split('\n').map((l) => l.split(': '))), tipos = { Performance: 'de desempenho', Efficiency: 'de eficiência', Super: 'super' };
  return { nome: (marca.saida || '').trim(), tipos: [0, 1].map((i) => [Number(v[`hw.perflevel${i}.logicalcpu`]), tipos[(v[`hw.perflevel${i}.name`] || '').trim()]]).filter(([n, t]) => n && t).map(([n, t]) => `${n} ${t}`).join(' e ') };
});
// Processador e energia como no Monitor de Atividade: o top mede 2 segundos e vale a segunda leitura.
const atividade = fundo(2000, async () => {
  const { saida } = await rodar(TOP, ['-l', '2', '-s', '2', '-n', '250', '-o', 'cpu', '-stats', 'pid,cpu,power'], 15000), por = new Map();
  for (const m of (saida || '').slice((saida || '').lastIndexOf('PID')).matchAll(/^\s*(\d+)\*?\s+([\d.,]+)\s+([\d.,]+)\s*$/gm)) por.set(Number(m[1]), { nucleos: numero(m[2]) / 100, energia: numero(m[3]) });
  return por.size ? por : null;
});
const usoNucleos = () => { const a = atividade(); return (p) => (a ? a.get(p.pid)?.nucleos : p.cpu * os.cpus().length); };
async function cpu() {
  const uso = usoNucleos();
  const [lista, calor, todos, c] = await Promise.all([porApp((p) => uso(p) / os.cpus().length), rodar(PMSET, ['-g', 'therm']), processos(), chip()]);
  const limite = Number(/CPU_Speed_Limit\s*=\s*(\d+)/.exec(calor.saida || '')?.[1] || 100);
  return { lista, carga: os.loadavg(), total: todos.length, chip: c.nome, limite };
}
async function nucleos() {
  const [lista, c] = await Promise.all([porApp(usoNucleos()), chip()]);
  return { lista, chip: c.nome, tipos: c.tipos };
}
const movimentoDisco = fundo(2500, async () => { // a segunda leitura é a do momento
  const { saida } = await rodar(IOSTAT, ['-d', '-w', '1', '-c', '2'], 6000), v = (saida || '').trim().split('\n').pop().trim().split(/\s+/).map(numero);
  let taxa = 0, operacoes = 0;
  for (let i = 0; i + 2 < v.length; i += 3) { operacoes += v[i + 1]; taxa += v[i + 2] * 1024 ** 2; }
  return Number.isFinite(taxa) ? { taxa, operacoes } : null;
});
const medirPastas = async (pastas) => { const { saida } = pastas.length ? await rodar(DU, ['-sk', ...pastas], 120000) : {}; return (saida || '').split('\n').map((l) => l.split('\t')).filter((x) => x[1]).map(([kb, p]) => [p, Number(kb) * 1024]); };
const tamanhoApps = fundo(30 * 60e3, async () => {
  const apps = ['/Applications', path.join(os.homedir(), 'Applications')].flatMap((d) => { try { return fs.readdirSync(d).filter((n) => n.endsWith('.app')).map((n) => path.join(d, n)); } catch { return []; } });
  const l = await medirPastas(apps), catalogo = new Map(mac.lerCatalogo().map((a) => [a.nome.toLowerCase(), a.id]));
  return { total: l.reduce((s, x) => s + x[1], 0), lista: l.sort((a, b) => b[1] - a[1]).slice(0, 12).map(([p, valor]) => { const nome = path.basename(p, '.app'), id = catalogo.get(nome.toLowerCase()); return { nome, valor, icone: id ? `app:${id}` : null, id: '', pid: null }; }) };
});
const tamanhoCache = fundo(30 * 60e3, async () => (await medirPastas([path.join(os.homedir(), 'Library/Caches')]))[0]?.[1] ?? 0);
async function disco() {
  const a = tamanhoApps();
  return { movimento: movimentoDisco(), apps: a?.total ?? null, cache: tamanhoCache(), lista: a?.lista || null };
}
const saude = fundo(30 * 60e3, async () => {
  const { saida } = await rodar(PERFIL, ['-json', 'SPPowerDataType'], 15000), l = JSON.parse(saida).SPPowerDataType || [];
  const s = l.find((x) => x.sppower_battery_health_info)?.sppower_battery_health_info || {}, c = l.find((x) => x.sppower_ac_charger_watts);
  return { ciclos: Number(s.sppower_battery_cycle_count) || null, capacidade: parseInt(s.sppower_battery_health_maximum_capacity, 10) || null, estado: s.sppower_battery_health || '', carregador: Number(c?.sppower_ac_charger_watts) || null };
});
async function bateria() {
  const { saida } = await rodar(IOREG, ['-r', '-c', 'AppleSmartBattery', '-w', '0']), n = (k) => /^-?\d+$/.test(new RegExp(`^[\\s|]*"${k}" = (-?\\d+)$`, 'm').exec(saida || '')?.[1] || '') ? Number(BigInt.asIntN(64, BigInt(new RegExp(`^[\\s|]*"${k}" = (-?\\d+)$`, 'm').exec(saida)[1]))) : null;
  const gasto = atividade(), volts = n('Voltage'), amperes = n('InstantAmperage') ?? n('Amperage'), graus = n('Temperature') ?? n('VirtualTemperature');
  return { temperatura: graus ? graus / 100 : null, watts: volts && amperes != null ? volts * amperes / 1e6 : null, carregando: /"IsCharging" = Yes/.test(saida || ''), cheia: /"FullyCharged" = Yes/.test(saida || ''), saude: saude(), lista: gasto && await porApp((p) => gasto.get(p.pid)?.energia) };
}
const trafego = fundo(3000, async () => { // bytes de cada processo em 2 segundos
  const { saida } = await rodar(NETTOP, ['-P', '-d', '-x', '-L', '2', '-s', '2', '-J', 'bytes_in,bytes_out'], 12000), por = new Map();
  for (const m of (saida || '').slice((saida || '').lastIndexOf('bytes_in')).matchAll(/^.*\.(\d+),(\d+),(\d+)/gm)) por.set(Number(m[1]), { desce: Number(m[2]) / 2, sobe: Number(m[3]) / 2 });
  return por;
});
async function rede() {
  const t = trafego(), ip = Object.entries(os.networkInterfaces()).filter(([n]) => /^en/.test(n)).flatMap(([, l]) => l).find((x) => x.family === 'IPv4' && !x.internal)?.address || '';
  if (!t) return { ip, lista: null };
  const [desce, sobe] = await Promise.all([porApp((p) => t.get(p.pid)?.desce, 40), porApp((p) => t.get(p.pid)?.sobe, 40)]), por = new Map();
  for (const [l, k] of [[desce, 'desce'], [sobe, 'sobe']]) for (const { valor, ...a } of l) por.set(a.nome, { desce: 0, sobe: 0, ...por.get(a.nome), ...a, [k]: valor });
  return { ip, lista: [...por.values()].map((a) => ({ ...a, valor: a.desce + a.sobe })).sort((a, b) => b.valor - a.valor).slice(0, 10) };
}
async function ligado() {
  const [volta, segura, todos] = await Promise.all([rodar(SYSCTL, ['-n', 'kern.waketime']), rodar(PMSET, ['-g', 'assertions']), processos()]), quem = new Set();
  for (const m of (segura.saida || '').matchAll(/^\s*pid (\d+)\((.+?)\):.*?(PreventUserIdleSystemSleep|PreventSystemSleep|PreventUserIdleDisplaySleep|NoIdleSleepAssertion|NoDisplaySleepAssertion)/gm)) {
    const p = todos.find((x) => x.pid === Number(m[1]));
    if (m[2] !== 'powerd') quem.add(p ? nomear(p) : m[2]);
  }
  return { desde: Date.now() - os.uptime() * 1000, acordou: Number(/sec = (\d+)/.exec(volta.saida || '')?.[1] || 0) * 1000, segurando: [...quem], total: todos.length };
}

const JANELAS = { cpu, memoria, nucleos, disco, bateria, rede, ligado };
module.exports = { JANELAS };
