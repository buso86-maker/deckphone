'use strict';
// DeckPhone local: servidor sem dependências (só módulos do próprio Node).
const http = require('node:http');
const fs = require('node:fs');
const os = require('node:os');
const net = require('node:net');
const path = require('node:path');
const crypto = require('node:crypto');
const vm = require('node:vm');
const mac = require('./mac.js');
const servicos = require('./servicos.js');
const medidas = require('./medidas.js');

const PUBLICO = path.join(__dirname, 'publico');
const DADOS = path.join(__dirname, 'dados');
const ICONES = path.join(DADOS, 'icones');
const ICONES_APPS = path.join(DADOS, 'apps');
const ARQ_CONFIG = path.join(DADOS, 'config.json');
const ARQ_SESSOES = path.join(DADOS, 'sessoes.json');
const DIAS_SESSAO = 30;

/* ---------- configuração ---------- */

const ESQUEMA = 14;
// Blocos de fábrica de cada aba. Todas podem ser mudadas no editor.
const B = (...l) => l.map((x, i) => ({ id: `b${i + 1}`, tipo: x.slice(0, -1), tam: x.slice(-1) }));
const PADRAO = {
  esquema: ESQUEMA,
  porta: 4545,
  senha: null, // { sal, hash }: a senha em si nunca fica guardada
  cidade: null, // null = localização aproximada pela internet
  cor: 'colorido', // cores do deck: vivas ou um tom calmo
  barra: { estilo: 'mac', esconder: true }, // barra das abas no celular: Dock do Mac ou barra de tarefas do Windows
  controle: false, // tocar na tela do celular mexe no mouse do Mac (só o editor liga)
  agenda: { mac: false, links: [] }, // links: { id, nome, url } de calendários ICS
  github: '', // token só de leitura; nunca sai deste Mac, a não ser para o GitHub
  abas: [
    { id: 'inicio', tipo: 'inicio', nome: 'Início', icone: 'casa', oculta: false, blocos: [
      { id: 'b1', tipo: 'relogio', tam: 'M' }, { id: 'b2', tipo: 'clima', tam: 'P' }, { id: 'b3', tipo: 'timer', tam: 'P' },
      { id: 'b4', tipo: 'agenda', tam: 'M' }, { id: 'b5', tipo: 'musica', tam: 'M' }, { id: 'b6', tipo: 'desempenho', tam: 'M' },
      { id: 'b7', tipo: 'cotacoes', tam: 'M', itens: ['usd', 'ibov'] },
    ] },
    { id: 'desempenho', tipo: 'desempenho', nome: 'Desempenho', icone: 'pulso', oculta: false, blocos: B('cpuG', 'redeG', 'memoriaP', 'nucleosP', 'discoP', 'bateriaP') },
    { id: 'aplicativos', tipo: 'apps', nome: 'Aplicativos', icone: 'grade', oculta: false, camadas: [
      { nome: 'Inteligência artificial', botoes: [
        { id: 'claude', nome: 'Claude', app: 'Claude', url: 'https://claude.ai', icone: 'claude', estilo: 'branco' },
        { id: 'gpt', nome: 'GPT', app: 'ChatGPT', url: 'https://chatgpt.com', icone: 'chatgpt', estilo: 'branco' },
        { id: 'gemini', nome: 'Gemini', app: 'Gemini', url: 'https://gemini.google.com', icone: 'gemini', estilo: 'branco' },
      ] },
      { nome: 'Internet e Terminal', botoes: [
        { id: 'chrome', nome: 'Chrome', app: 'Google Chrome', url: '', icone: 'googlechrome', estilo: 'branco' },
        { id: 'opera', nome: 'Opera', app: 'Opera GX', url: '', icone: 'opera', estilo: 'branco' },
        { id: 'terminal', nome: 'Terminal', app: 'Terminal', url: '', icone: 'ri-terminal-box-fill', estilo: 'branco' },
      ] },
      { nome: 'Mac', botoes: [
        { id: 'calculadora', nome: 'Calculadora', app: 'Calculator', url: '', icone: 'ri-calculator-fill', estilo: 'branco' },
        { id: 'notas', nome: 'Notas', app: 'Notes', url: '', icone: 'notas', estilo: 'branco' },
        { id: 'finder', nome: 'Finder', app: 'Finder', url: '', icone: 'finder', estilo: 'branco' },
      ] },
    ] },
    { id: 'controles', tipo: 'controles', nome: 'Controles', icone: 'ajustes', oculta: false, botoes: [...mac.CONTROLES_FABRICA] },
    { id: 'agenda', tipo: 'agenda', nome: 'Agenda', icone: 'agenda', oculta: false, blocos: B('calendarioG', 'agendatodaG') },
    { id: 'timer', tipo: 'timer', nome: 'Timer', icone: 'relogio', oculta: false, blocos: B('timeranelG', 'minutosG') },
    { id: 'ia', tipo: 'ia', nome: 'IA', icone: 'ia', oculta: true, blocos: B('iahojeM', 'ialimitesM', 'iasemanaG', 'iamodelosG') },
    { id: 'internet', tipo: 'internet', nome: 'Internet', icone: 'mundo', oculta: false, blocos: B('conexaoM', 'atrasoG', 'redeA', 'velocidadeA', 'internetM') },
    { id: 'dolar', tipo: 'dolar', nome: 'Cotação', icone: 'dolar', oculta: false, blocos: B('mercadoG') },
    { id: 'abertos', tipo: 'abertos', nome: 'Abertos', icone: 'janelas', oculta: false, blocos: B('abertosG', 'processosG') },
    { id: 'acesso', tipo: 'acesso', nome: 'Acesso', icone: 'laptop', oculta: false, blocos: B('telaG') },
    { id: 'github', tipo: 'github', nome: 'GitHub', icone: 'quadrados', oculta: true, blocos: B('gitanoM', 'gitfatosM', 'gitreposG') },
  ],
};

for (const p of [ICONES, ICONES_APPS]) fs.mkdirSync(p, { recursive: true, mode: 0o700 });

function lerJson(arq, padrao) {
  if (!fs.existsSync(arq)) return padrao;
  try {
    return JSON.parse(fs.readFileSync(arq, 'utf8'));
  } catch (e) {
    console.error(`\n  Não consegui ler ${arq}: ${e.message}\n  Corrija ou apague esse arquivo e inicie de novo.\n`);
    process.exit(1);
  }
}
function gravarJson(arq, dados) {
  const tmp = arq + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify(dados, null, 2), { mode: 0o600 });
  fs.renameSync(tmp, arq);
}
const cifrar = (senha, sal) => crypto.scryptSync(String(senha).normalize('NFC'), Buffer.from(sal, 'hex'), 32).toString('hex');
function guardarSenha(senha) {
  const sal = crypto.randomBytes(16).toString('hex');
  return { sal, hash: cifrar(senha, sal) };
}
const novoId = () => 'b' + crypto.randomBytes(5).toString('hex');
function sortearSenha() { // sem letras e números que se confundem, como l e 1
  const letras = 'abcdefghjkmnpqrstuvwxyz', numeros = '23456789';
  const tirar = (de, n) => Array.from({ length: n }, () => de[crypto.randomInt(de.length)]).join('');
  return `${tirar(letras, 4)}${tirar(numeros, 3)}${tirar(letras, 3)}${tirar(numeros, 2)}`;
}
function problemaNaSenha(s) {
  if (typeof s !== 'string' || s.length < 8) return 'A senha precisa ter pelo menos 8 caracteres.';
  if (s.length > 64) return 'A senha pode ter no máximo 64 caracteres.';
  if (s !== s.trim()) return 'Tire o espaço do começo ou do fim da senha.';
  if (!/\p{L}/u.test(s) || !/\p{N}/u.test(s)) return 'Use letras e números na senha.';
  return '';
}

const lido = lerJson(ARQ_CONFIG, {});
if (lido.botoes) { // versões anteriores: guarda uma cópia e, se já tinha 9 botões, leva todos para as abas novas
  const { pin, senha, ...copia } = lido;
  gravarJson(path.join(DADOS, 'config-anterior.json'), copia);
  if (lido.esquema === 3 && lido.botoes.length === 9) {
    lido.abas = structuredClone(PADRAO.abas);
    lido.abas.find((a) => a.tipo === 'apps').camadas = lido.camadas.map((nome, c) => ({ nome, botoes: lido.botoes.slice(c * 3, c * 3 + 3).map((b, i) => (
      { id: `b${c * 3 + i}`, nome: b.nome, app: b.app, url: b.url, icone: b.icone, estilo: b.original ? 'cor' : 'branco' })) }));
  }
  delete lido.botoes;
  delete lido.camadas;
}
const DO_SISTEMA = PADRAO.abas.map((a) => a.tipo).filter((t) => t !== 'apps');
const BLOCOS = ['relogio', 'clima', 'musica', 'som', 'desempenho', 'cpu', 'memoria', 'nucleos', 'disco', 'bateria', 'processos', 'ligado', 'rede', 'internet', 'conexao', 'atraso', 'velocidade', 'calendario', 'agenda', 'agendatoda', 'timer', 'timeranel', 'minutos',
  'mercado', 'cotacoes', 'dolar', 'dolardia', 'dolarmes', 'dolarcontas', 'abertos', 'tela', 'github', 'gitano', 'gitfatos', 'gitrepos', 'ia', 'iahoje', 'ialimites', 'iasemana', 'iamodelos'];
const CELULAS = { P: 1, M: 2, A: 2, G: 4 };
const NUMEROS = { timer: [1, 600], minutos: [8, 600], dolarcontas: [6, 1e6] }; // quantos números e o maior valor
if (lido.abas && [4, 5].includes(lido.esquema)) {
  const { senha, ...copia } = lido;
  gravarJson(path.join(DADOS, 'config-anterior.json'), copia);
}
if (lido.abas && lido.esquema === 4) { // ganha as abas novas sem mexer nas que a pessoa já organizou
  const usados = new Set(lido.abas.map((a) => a.id)), tem = new Set(lido.abas.map((a) => a.tipo));
  const novas = structuredClone(PADRAO.abas).filter((a) => a.tipo !== 'apps' && !tem.has(a.tipo)).map((a) => (usados.has(a.id) ? { ...a, id: a.id + '2' } : a));
  const meio = lido.abas.findIndex((a) => a.tipo === 'abertos'), ponto = meio < 0 ? lido.abas.length : meio;
  lido.abas.splice(ponto, 0, ...novas.filter((a) => a.tipo !== 'inicio'));
  lido.abas.unshift(...novas.filter((a) => a.tipo === 'inicio'));
}
if (lido.abas && lido.esquema === 5) { // sai Música, entra Controles, IA fica oculta e o Início ganha espaço
  lido.abas = lido.abas.filter((a) => a.tipo !== 'musica');
  const apps = lido.abas.findLastIndex((a) => a.tipo === 'apps'), usados = new Set(lido.abas.map((a) => a.id)), nova = structuredClone(PADRAO.abas.find((a) => a.tipo === 'controles'));
  lido.abas.splice(apps < 0 ? 1 : apps + 1, 0, usados.has(nova.id) ? { ...nova, id: nova.id + '2' } : nova);
  for (const a of lido.abas) {
    if (a.tipo === 'ia') a.oculta = true;
    if (a.tipo !== 'inicio') continue;
    const original = a.blocos.map((b) => b.tipo + b.tam).join() === 'relogioM,climaP,timerP,agendaM,musicaM,desempenhoM,iaM';
    a.blocos = original ? structuredClone(PADRAO.abas[0].blocos) : a.blocos.filter((b) => b.tipo !== 'ia');
  }
}
if (lido.abas && [6, 7].includes(lido.esquema)) { // Dólar entra na barra e, se o Início ainda é o original, também nele
  const i = lido.abas.findIndex((a) => a.tipo === 'dolar'), d = { ...(i < 0 ? PADRAO.abas.find((a) => a.tipo === 'dolar') : lido.abas.splice(i, 1)[0]), oculta: lido.abas.filter((a) => !a.oculta).length >= 12 };
  const antes = lido.abas.findIndex((a) => a.tipo === 'abertos');
  lido.abas.splice(antes < 0 ? lido.abas.length : antes, 0, d);
  const ini = lido.abas.find((a) => a.tipo === 'inicio');
  if (ini?.blocos.map((b) => b.tipo + b.tam).join() === 'relogioG,climaP,timerP,agendaM,musicaM,desempenhoM') ini.blocos = [...ini.blocos.map((b) => (b.tam === 'G' ? { ...b, tam: 'M' } : b)), { id: `dolar${Date.now().toString(36)}`.slice(0, 16), tipo: 'dolar', tam: 'M' }];
}
if (lido.abas && lido.esquema < 10) for (const a of lido.abas) { // Dólar vira Cotação; o bloco de dólar do Início vira um de cotações
  if (a.tipo === 'dolar' && a.nome === 'Dólar') a.nome = 'Cotação';
  if (a.tipo === 'dolar' && a.blocos?.map((b) => b.tipo + b.tam).join() === 'dolarM,dolardiaM,dolarmesG,dolarcontasG') a.blocos = [{ id: novoId(), tipo: 'cotacoes', tam: 'T' }];
  if (a.tipo === 'inicio') a.blocos = a.blocos.map((b) => (b.tipo === 'dolar' && !a.blocos.some((x) => x.tipo === 'cotacoes') ? { id: b.id, tipo: 'cotacoes', tam: b.tam, itens: b.tam === 'P' ? ['usd', 'eur', 'btc', 'ibov'] : ['usd', 'ibov'] } : b));
}
if (lido.abas && lido.esquema < 11) for (const a of lido.abas) { // só quatro tamanhos: pequeno, médio, alto e grande
  if (!Array.isArray(a.blocos)) continue;
  const p = PADRAO.abas.find((x) => x.tipo === a.tipo), velhos = { agenda: 'agendatodaT', timer: 'timeranelV,minutosV', internet: 'conexaoL,atrasoG,redeA,velocidadeA', dolar: 'cotacoesT', abertos: 'abertosT', acesso: 'telaT', github: 'gitanoL,gitfatosG,gitreposG' };
  if (p?.blocos && velhos[a.tipo] === a.blocos.map((b) => b.tipo + b.tam).join()) { a.blocos = structuredClone(p.blocos).map((b) => ({ ...b, id: novoId() })); continue; }
  a.blocos = a.blocos.map((b) => ({ ...b, tam: { L: 'M', V: 'G', T: 'G' }[b.tam] || b.tam }));
}
if (lido.abas && lido.esquema < 12) for (const a of lido.abas) { // Acordar entra ao lado de Bloquear
  if (a.tipo !== 'controles' || !Array.isArray(a.botoes) || a.botoes.includes('acordar')) continue;
  const i = a.botoes.indexOf('bloquear');
  a.botoes.splice(i < 0 ? a.botoes.length : i + 1, 0, 'acordar');
}
if (lido.esquema < 14) lido.cor = 'colorido'; // as cores vivas voltam a ser o padrão
if (lido.abas && lido.esquema < 13) for (const a of lido.abas) // a aba Cotação vira um painel de mercado só
  if (a.tipo === 'dolar' && a.blocos?.length && a.blocos.every((b) => b.tipo === 'cotacoes')) a.blocos = [{ id: novoId(), tipo: 'mercado', tam: 'G' }];
if (lido.abas) for (const p of PADRAO.abas) { // aba nova do sistema chega oculta, para a pessoa escolher no editor
  if (p.tipo !== 'apps' && !lido.abas.some((a) => a.tipo === p.tipo)) lido.abas.push({ ...structuredClone(p), id: lido.abas.some((a) => a.id === p.id) ? p.id + '2' : p.id, oculta: true });
}
if (lido.abas) for (const a of lido.abas) { // abas que eram fixas ganham os blocos de fábrica
  const p = PADRAO.abas.find((x) => x.tipo === a.tipo);
  if (p?.blocos && !Array.isArray(a.blocos)) a.blocos = p.blocos.map((b) => ({ ...b, id: novoId() }));
}
delete lido.esquema;
const config = { ...structuredClone(PADRAO), ...lido };
let senhaNova = ''; // só aparece no Terminal quando foi sorteada agora
if (process.argv.includes('--nova-senha') || !(config.senha || config.pin)) config.senha = guardarSenha(senhaNova = sortearSenha());
else if (!config.senha) config.senha = guardarSenha(config.pin); // o PIN antigo vale até ser trocado
delete config.pin;
gravarJson(ARQ_CONFIG, config);
const sessoes = lerJson(ARQ_SESSOES, {}); // { hash do token: validade }

// Conectar Google ou Apple: o Mac abre a tela de entrada da conta, e o deck passa a ler o Calendário do Mac.
const CONTAS = {
  google: ['x-apple.systempreferences:com.apple.Internet-Accounts-Settings.extension', 'No Mac, em Contas de Internet, clique em Google, entre na sua conta e deixe Calendários ligado.'],
  apple: ['x-apple.systempreferences:com.apple.systempreferences.AppleIDSettings', 'No Mac, entre na sua Conta Apple, abra iCloud e deixe Calendário ligado.'],
};
async function conectarAgenda(conta) {
  if (!Object.hasOwn(CONTAS, conta)) return { ok: false, mensagem: 'Conta inválida.' };
  config.agenda.mac = true;
  gravarJson(ARQ_CONFIG, config);
  criadas.agenda.esquecer();
  const ok = await mac.abrirSite(CONTAS[conta][0]);
  return { ok: true, mensagem: ok ? CONTAS[conta][1] : 'Abra os Ajustes do Mac em Contas de Internet e entre na conta.' };
}
const versao = () => hash(JSON.stringify([config.abas, config.controle, config.barra, config.cor])).slice(0, 12);
function hash(t) { return crypto.createHash('sha256').update(t).digest('hex'); }

const todosBotoes = (abas) => abas.flatMap((a) => (a.camadas || []).flatMap((c) => c.botoes));
const biblioteca = JSON.parse(fs.readFileSync(path.join(PUBLICO, 'icones.json'), 'utf8'));

/* ---------- rede ---------- */

const privadas = new net.BlockList();
privadas.addSubnet('10.0.0.0', 8);
privadas.addSubnet('172.16.0.0', 12);
privadas.addSubnet('192.168.0.0', 16);

const limparIp = (ip = '') => ip.replace(/^::ffff:/, '');
const ehLoopback = (ip) => ip === '::1' || ip.startsWith('127.');

function interfacesLocais() {
  return Object.entries(os.networkInterfaces())
    .flatMap(([nome, lista]) => lista.map((i) => ({ ...i, nome })))
    .filter((i) => i.family === 'IPv4' && !i.internal && privadas.check(i.address) && !/^(utun|ppp|tun|tap)/.test(i.nome))
    .sort((a, b) => a.nome.localeCompare(b.nome, 'en', { numeric: true }));
}
// Fora de casa: endereço deste Mac no Tailscale, uma rede privada e criptografada entre os aparelhos da pessoa.
const faixaTailscale = new net.BlockList();
faixaTailscale.addSubnet('100.64.0.0', 10);
const enderecoTailscale = () => Object.entries(os.networkInterfaces())
  .filter(([nome]) => /^(utun|tailscale)/.test(nome)).flatMap(([, lista]) => lista)
  .find((i) => i.family === 'IPv4' && faixaTailscale.check(i.address))?.address || null;
// O aparelho precisa ser da faixa do Tailscale e ter chegado por ele, não por outra conexão.
const veioPeloTailscale = (ip, destino) => net.isIPv4(ip) && faixaTailscale.check(ip) && !!destino && destino === enderecoTailscale();

// Só aceita quem está na mesma sub-rede privada de uma interface do Mac.
function ehRedeLocal(ip) {
  if (ehLoopback(ip)) return true;
  if (!net.isIPv4(ip) || !privadas.check(ip)) return false;
  return interfacesLocais().some((i) => {
    const rede = new net.BlockList();
    rede.addSubnet(i.address, Number(i.cidr.split('/')[1]));
    return rede.check(ip);
  });
}
// Bloqueia DNS rebinding: o endereço digitado tem de ser deste Mac.
function hostValido(host = '') {
  const m = /^([a-z0-9.-]+):(\d+)$/i.exec(host);
  if (!m || Number(m[2]) !== config.porta) return false;
  const h = m[1].toLowerCase();
  return h === 'localhost' || h === '127.0.0.1' || h === nomeLocal() || h === enderecoTailscale() || interfacesLocais().some((i) => i.address === h);
}
const nomeLocal = () => os.hostname().toLowerCase().replace(/(\.local)?$/, '.local');

/* ---------- senha e sessões ---------- */

const tentativas = new Map(); // ip -> { erros, ate }
const errosGerais = []; // horários dos erros de todos os aparelhos

function esperaSenha(ip) {
  const agora = Date.now();
  while (errosGerais.length && errosGerais[0] < agora - 15 * 60e3) errosGerais.shift();
  const geral = errosGerais.length >= 40 ? errosGerais[0] + 15 * 60e3 - agora : 0;
  return Math.max(geral, (tentativas.get(ip)?.ate || 0) - agora, 0);
}
function senhaCorreta(senha) {
  if (typeof senha !== 'string' || !senha || senha.length > 64) return false;
  return crypto.timingSafeEqual(Buffer.from(cifrar(senha, config.senha.sal)), Buffer.from(config.senha.hash));
}
function registrarErro(ip) {
  const t = tentativas.get(ip) || { erros: 0, ate: 0 };
  t.erros++;
  if (t.erros >= 5) t.ate = Date.now() + Math.min(30e3 * 2 ** (t.erros - 5), 15 * 60e3);
  tentativas.set(ip, t);
  errosGerais.push(Date.now());
}
// A sessão depende da senha: trocar a senha desconecta todos os aparelhos.
const chaveSessao = (token) => hash(`${config.senha.hash}:${token}`);
function criarSessao() {
  const token = crypto.randomBytes(32).toString('base64url');
  for (const k in sessoes) if (sessoes[k] < Date.now()) delete sessoes[k];
  sessoes[chaveSessao(token)] = Date.now() + DIAS_SESSAO * 864e5;
  gravarJson(ARQ_SESSOES, sessoes);
  return token;
}
function autenticado(req) {
  const m = /(?:^|;\s*)deck=([\w-]+)/.exec(req.headers.cookie || '');
  return !!m && sessoes[chaveSessao(m[1])] > Date.now();
}
// O editor não usa o cookie: a chave dele fica só na memória da página, então recarregar pede a senha de novo.
const assinar = (ate) => crypto.createHmac('sha256', config.senha.hash).update(`editor:${ate}`).digest('base64url');
const chaveEditor = () => { const ate = Date.now() + 864e5; return `${ate}.${assinar(ate)}`; };
function editorLiberado(req) {
  const [ate, assinatura = ''] = String(req.headers['x-editor'] || '').split('.');
  const certa = assinar(ate);
  return Number(ate) > Date.now() && assinatura.length === certa.length && crypto.timingSafeEqual(Buffer.from(assinatura), Buffer.from(certa));
}
const cookie = (t) => `deck=${t}; HttpOnly; SameSite=Strict; Path=/; Max-Age=${DIAS_SESSAO * 86400}`;

/* ---------- apps ---------- */

const appsInstalados = () => [...mac.localizarApps().keys()];

async function abrir(botao) {
  if (botao.app && await mac.abrirApp(botao.app)) return { ok: true, mensagem: `${botao.nome} aberto` };
  if (botao.url && await mac.abrirSite(botao.url)) return { ok: true, mensagem: `${botao.nome} aberto no navegador` };
  if (!botao.app && !botao.url) return { ok: false, mensagem: 'Este botão ainda não tem app' };
  const instalado = appsInstalados().includes(botao.app);
  return { ok: false, mensagem: instalado ? `O Mac não conseguiu abrir ${botao.nome}` : `${botao.app || botao.nome} não está instalado no Mac` };
}

const ID = /^[a-z0-9]{1,16}$/;
const LIMITES = { celulas: 12, abas: 12, camadas: 3, botoes: 4 }; // o que cabe bem na tela do celular
const texto = (v, max) => String(v ?? '').trim().slice(0, max);

function validarBotao(b, instalados, anteriores) {
  const nome = texto(b?.nome, 24), onde = nome ? `Botão "${nome}": ` : 'Botão sem nome: ';
  if (!nome) throw new Error(onde + 'escreva um nome.');
  const app = String(b.app ?? '');
  if (app && !instalados.includes(app) && !anteriores.includes(app)) throw new Error(onde + 'esse app não está instalado no Mac.');
  let url = String(b.url ?? '').trim();
  if (url) {
    let u;
    try { u = new URL(url); } catch { throw new Error(onde + 'o site precisa começar com https://'); }
    if (!['https:', 'http:'].includes(u.protocol)) throw new Error(onde + 'o site precisa começar com https://');
    url = u.href;
  }
  if (!app && !url) throw new Error(onde + 'escolha um app ou um site.');
  const icone = String(b.icone ?? '');
  const enviado = /^arquivo:([a-f0-9]{24}\.(png|svg|webp|jpg))$/.exec(icone), doApp = /^app:([a-f0-9]{24})$/.exec(icone);
  const existe = enviado ? fs.existsSync(path.join(ICONES, enviado[1])) : doApp ? fs.existsSync(path.join(ICONES_APPS, doApp[1] + '.png'))
    : Object.hasOwn(biblioteca, icone) && !icone.startsWith('clima-');
  if (!existe) throw new Error(onde + 'escolha um ícone.');
  const estilo = doApp ? (b.estilo === 'cinza' ? 'cinza' : 'cor') : enviado && ['cor', 'cinza'].includes(b.estilo) ? b.estilo : 'branco';
  return { id: String(b.id), nome, app, url, icone, estilo };
}
function validarAbas(lista) {
  if (!Array.isArray(lista) || !lista.length || lista.length > 24) throw new Error('Quantidade de abas inválida.');
  const instalados = appsInstalados(), anteriores = todosBotoes(config.abas).map((b) => b.app);
  const usados = new Set();
  const unico = (id) => {
    if (!ID.test(String(id)) || usados.has(id)) throw new Error('Há um item repetido. Recarregue o editor.');
    usados.add(id);
  };
  const tipos = new Set();
  const abas = lista.map((a) => {
    const nome = texto(a?.nome, 14), icone = texto(a?.icone, 16), tipo = a?.tipo;
    unico(a?.id);
    if (!nome) throw new Error('Dê um nome a cada aba.');
    if (!/^[a-z]+$/.test(icone)) throw new Error(`Aba "${nome}": escolha um ícone.`);
    const base = { id: a.id, tipo, nome, icone, oculta: a.oculta === true };
    if (tipo !== 'apps') {
      if (tipo !== 'painel' && (!DO_SISTEMA.includes(tipo) || tipos.has(tipo))) throw new Error('Aba inválida.');
      tipos.add(tipo);
      if (tipo === 'controles') {
        const botoes = Array.isArray(a.botoes) ? a.botoes : [];
        if (new Set(botoes).size !== botoes.length || !botoes.every((x) => mac.CONTROLES.includes(x))) throw new Error('Controle inválido.');
        return { ...base, botoes };
      }
      const ids = new Set(), tem = new Set(); // cada bloco aparece uma vez por aba
      const blocos = (Array.isArray(a.blocos) ? a.blocos : []).map((b) => {
        if (!ID.test(String(b?.id)) || ids.has(b.id) || (tem.has(b.tipo) && b.tipo !== 'cotacoes')) throw new Error(`Aba "${nome}": há um bloco repetido. Recarregue o editor.`);
        ids.add(b.id); tem.add(b.tipo);
        if (!BLOCOS.includes(b.tipo) || !Object.hasOwn(CELULAS, b.tam)) throw new Error(`Aba "${nome}": há um bloco inválido.`);
        const r = { id: b.id, tipo: b.tipo, tam: b.tam }, n = NUMEROS[b.tipo];
        if (['cotacoes', 'mercado'].includes(b.tipo) && b.itens !== undefined) {
          if (!Array.isArray(b.itens) || !b.itens.length || b.itens.length > 16 || new Set(b.itens).size !== b.itens.length || !b.itens.every((x) => Object.hasOwn(servicos.COTACOES, x))) throw new Error(`Aba "${nome}": confira as cotações escolhidas.`);
          r.itens = b.itens;
        }
        if (n && b.numeros !== undefined) {
          if (!Array.isArray(b.numeros) || !b.numeros.length || b.numeros.length > n[0] || !b.numeros.every((x) => Number.isInteger(x) && x >= 1 && x <= n[1])) throw new Error(`Aba "${nome}": confira os números do bloco.`);
          r.numeros = b.numeros;
        }
        return r;
      });
      if (blocos.reduce((s, b) => s + CELULAS[b.tam], 0) > LIMITES.celulas) throw new Error(`Aba "${nome}": os blocos não cabem. Diminua ou tire algum.`);
      return { ...base, blocos };
    }
    if (!Array.isArray(a.camadas) || a.camadas.length > LIMITES.camadas) throw new Error(`Aba "${nome}": use até ${LIMITES.camadas} camadas.`);
    return { ...base, camadas: a.camadas.map((c) => {
      if (!Array.isArray(c?.botoes) || c.botoes.length > LIMITES.botoes) throw new Error(`Aba "${nome}": use até ${LIMITES.botoes} botões por camada.`);
      return { nome: texto(c.nome, 32), botoes: c.botoes.map((b) => { unico(b?.id); return validarBotao(b, instalados, anteriores); }) };
    }) };
  });
  // As abas do sistema nunca somem de vez: se faltarem, voltam ocultas.
  for (const p of PADRAO.abas) if (p.tipo !== 'apps' && !tipos.has(p.tipo)) abas.push({ ...structuredClone(p), id: usados.has(p.id) ? p.id + '2' : p.id, oculta: true });
  const visiveis = abas.filter((a) => !a.oculta).length;
  if (!visiveis) throw new Error('Deixe pelo menos uma aba visível.');
  if (visiveis > LIMITES.abas) throw new Error(`Cabem até ${LIMITES.abas} abas visíveis no celular.`);
  return abas;
}

function tipoImagem(b) {
  if (b.subarray(0, 8).equals(Buffer.from('89504e470d0a1a0a', 'hex'))) return 'png';
  if (b[0] === 0xff && b[1] === 0xd8) return 'jpg';
  if (b.toString('latin1', 0, 4) === 'RIFF' && b.toString('latin1', 8, 12) === 'WEBP') return 'webp';
  if (/^﻿?\s*(<\?xml[^>]*>\s*)?(<!--[\s\S]*?-->\s*)*(<!DOCTYPE svg[^>]*>\s*)?<svg[\s>]/i.test(b.toString('utf8', 0, 4096))) return 'svg';
  return null;
}

/* ---------- clima ---------- */

async function buscarJson(url) {
  const r = await fetch(url, { signal: AbortSignal.timeout(8000) });
  if (!r.ok) throw new Error(`${new URL(url).host} respondeu ${r.status}`);
  return r.json();
}
async function buscarCidades(nome, quantas = 6) {
  const r = await buscarJson(`https://geocoding-api.open-meteo.com/v1/search?${new URLSearchParams({ name: nome, count: quantas, language: 'pt', format: 'json' })}`);
  return (r.results || []).map((c) => ({ nome: c.name, regiao: [c.admin1, c.country].filter(Boolean).join(', '), lat: c.latitude, lon: c.longitude }));
}
async function localizar() {
  if (config.cidade) return config.cidade;
  let l, falha;
  for (const url of ['https://get.geojs.io/v1/ip/geo.json', 'https://ipapi.co/json/']) {
    try {
      const r = await buscarJson(url);
      l = { nome: String(r.city || r.region || 'Sua região'), lat: Number(r.latitude), lon: Number(r.longitude) };
      if (r.latitude != null && Number.isFinite(l.lat) && Number.isFinite(l.lon)) break;
      l = null;
    } catch (e) { falha = e; }
  }
  if (!l) throw falha || new Error('localização não encontrada');
  try { // só para escrever o nome com acentos
    const perto = (await buscarCidades(l.nome)).find((c) => Math.abs(c.lat - l.lat) < 1 && Math.abs(c.lon - l.lon) < 1);
    if (perto) l.nome = perto.nome;
  } catch { /* fica o nome original */ }
  return l;
}
let clima = null, climaEm = 0, climaTentativa = 0, buscandoClima = null;
function esquecerClima() { clima = null; climaEm = climaTentativa = 0; buscandoClima = null; }
async function atualizarClima() {
  const l = await localizar();
  const r = await buscarJson(`https://api.open-meteo.com/v1/forecast?${new URLSearchParams({
    latitude: l.lat.toFixed(2), longitude: l.lon.toFixed(2), current: 'temperature_2m,apparent_temperature,weather_code,is_day',
    daily: 'temperature_2m_max,temperature_2m_min', forecast_days: 1, timezone: 'auto',
  })}`);
  return { cidade: l.nome, automatica: !config.cidade, temperatura: r.current.temperature_2m, sensacao: r.current.apparent_temperature,
    codigo: r.current.weather_code, dia: r.current.is_day === 1, maxima: r.daily.temperature_2m_max[0], minima: r.daily.temperature_2m_min[0] };
}
async function lerClima() {
  const agora = Date.now();
  if (agora - climaEm > 10 * 60e3 && agora - climaTentativa > 30e3 && !buscandoClima) {
    climaTentativa = agora;
    const busca = buscandoClima = atualizarClima()
      .then((c) => { if (buscandoClima === busca) { clima = c; climaEm = Date.now(); } })
      .catch((e) => console.error(`  Clima: ${e.cause?.code || e.message}`))
      .finally(() => { if (buscandoClima === busca) buscandoClima = null; });
  }
  if (buscandoClima) await buscandoClima;
  return clima && Date.now() - climaEm < 2 * 3600e3 ? clima : null;
}

/* ---------- HTTP ---------- */

const TIPOS = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.png': 'image/png', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.jpg': 'image/jpeg' };
const CSP = "default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self' blob:; connect-src 'self'; manifest-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'";
const criadas = { agenda: servicos.criarAgenda(config), github: servicos.criarGithub(config) };
const ajustarServicos = () => servicos.vigiarInternet(config.abas.some((a) => !a.oculta && (a.blocos || []).some((b) => ['internet', 'conexao', 'atraso'].includes(b.tipo))));
const programa = () => hash(fs.readdirSync(PUBLICO).map((f) => f + fs.statSync(path.join(PUBLICO, f)).mtimeMs).join()).slice(0, 12);
// Último celular que carregou a página, só neste Mac: ajuda a saber se ele já pegou a versão nova.
const anotarAparelho = (ua) => { try { gravarJson(path.join(DADOS, 'ultimo-celular.json'), { navegador: String(ua || '').slice(0, 300), versao: programa(), em: new Date().toISOString() }); } catch { /* não é essencial */ } };
const ESTATICOS = new Map([['/', 'index.html'], ['/editor', 'editor.html'],
  ...fs.readdirSync(PUBLICO).filter((f) => !f.endsWith('.html') && !f.startsWith('.')).map((f) => ['/' + f, f])]);

function responder(res, status, corpo, extra = {}) {
  const dados = typeof corpo === 'string' || Buffer.isBuffer(corpo) ? corpo : JSON.stringify(corpo);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', 'Content-Security-Policy': CSP,
    'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'no-referrer', 'Cross-Origin-Resource-Policy': 'same-origin', ...extra,
  });
  res.end(dados);
}
const erro = (res, status, mensagem, mais = {}) => responder(res, status, { ok: false, mensagem, ...mais });

function lerCorpo(req, limite = 1.5e6) {
  return new Promise((ok, falha) => {
    const partes = []; let total = 0;
    req.on('data', (p) => {
      total += p.length;
      if (total > limite) { falha(Object.assign(new Error('Arquivo grande demais (máximo 1 MB).'), { status: 413 })); req.pause(); } else partes.push(p);
    });
    req.on('end', () => {
      try { ok(JSON.parse(Buffer.concat(partes).toString('utf8') || '{}')); } catch { falha(Object.assign(new Error('Pedido inválido.'), { status: 400 })); }
    });
    req.on('error', falha);
  });
}

async function tratar(req, res) {
  const ip = limparIp(req.socket.remoteAddress);
  if (!ehRedeLocal(ip) && !veioPeloTailscale(ip, limparIp(req.socket.localAddress))) return req.socket.destroy();
  if (!hostValido(req.headers.host)) return erro(res, 403, 'Endereço não permitido.');
  const rota = req.url.split('?')[0];
  const noMac = ehLoopback(ip);

  if (req.method === 'GET') {
    if (rota === '/editor' && !noMac) return responder(res, 403, 'O editor só abre no próprio Mac.', { 'Content-Type': 'text/plain; charset=utf-8' });
    if (ESTATICOS.has(rota)) {
      const arq = ESTATICOS.get(rota);
      if (arq === 'deck.css' && !noMac) anotarAparelho(req.headers['user-agent']);
      let dados = fs.readFileSync(path.join(PUBLICO, arq));
      // O endereço de cada arquivo leva a versão do programa: o celular nunca mistura página nova com arquivo antigo guardado.
      if (/\.(html|js)$/.test(arq)) { const v = programa(); dados = dados.toString('utf8').replace(/((?:from |src=|href=)['"]\/[\w-]+\.(?:js|css))(['"])/g, `$1?v=${v}$2`); }
      return responder(res, 200, dados, { 'Content-Type': TIPOS[path.extname(arq)] });
    }
  } else if (req.method === 'POST') {
    // Um site aberto em outra aba não consegue acionar o deck.
    if (req.headers.origin !== `http://${req.headers.host}` || !/^application\/json/.test(req.headers['content-type'] || '')) return erro(res, 403, 'Origem não permitida.');
  } else return erro(res, 405, 'Método não permitido.');

  if (rota === '/api/entrar' && req.method === 'POST') {
    const { pin, senha = pin } = await lerCorpo(req, 1000); // "pin" vem de páginas abertas antes da troca para senha
    const espera = esperaSenha(ip);
    if (espera) return erro(res, 429, 'Muitas tentativas', { espera: Math.ceil(espera / 1000) });
    if (!senhaCorreta(senha)) {
      registrarErro(ip);
      const s = Math.ceil(esperaSenha(ip) / 1000);
      return s ? erro(res, 429, 'Muitas tentativas', { espera: s }) : erro(res, 401, 'Senha incorreta');
    }
    tentativas.delete(ip);
    return responder(res, 200, { ok: true, ...(noMac ? { chave: chaveEditor() } : {}) }, { 'Set-Cookie': cookie(criarSessao()) });
  }

  if (!autenticado(req)) return erro(res, 401, 'Digite a senha');

  if (req.method === 'GET') {
    if (rota === '/api/deck') return responder(res, 200, { versao: versao(), programa: programa(), abas: config.abas.filter((a) => !a.oculta).map(({ oculta, camadas, ...a }) => (
      camadas ? { ...a, camadas: camadas.map((c) => ({ nome: c.nome, botoes: c.botoes.map(({ id, nome, icone, estilo }) => ({ id, nome, icone, estilo })) })) } : a)), controle: config.controle, barra: config.barra, cor: config.cor });
    if (rota === '/api/status') return responder(res, 200, await mac.desempenho(req.url.endsWith('?inicio')));
    if (rota === '/api/musica') return responder(res, 200, await servicos.lerMidia());
    if (rota === '/api/capa') {
      const c = servicos.lerCapa();
      return c.dados ? responder(res, 200, c.dados, { 'Content-Type': c.tipo }) : erro(res, 404, 'Sem capa');
    }
    if (rota === '/api/controles') { const s = await mac.lerSom(); return s ? responder(res, 200, s) : erro(res, 502, 'O Mac não informou o som'); }
    if (rota === '/api/agenda') return responder(res, 200, await criadas.agenda());
    if (rota === '/api/cotacoes') return responder(res, 200, await servicos.lerCotacoes());
    if (rota === '/api/dolar') { const d = await servicos.lerDolar(); return d ? responder(res, 200, d) : erro(res, 503, 'Cotação indisponível'); }
    if (rota === '/api/timer') return responder(res, 200, servicos.lerTimer());
    if (rota === '/api/ia') return responder(res, 200, await servicos.lerIa());
    if (rota === '/api/internet') return responder(res, 200, await servicos.lerInternet());
    if (rota === '/api/github') return responder(res, 200, await criadas.github());
    if (rota.startsWith('/api/detalhe/')) { // janelas da aba Desempenho
      const qual = rota.slice(13);
      if (!Object.hasOwn(medidas.JANELAS, qual)) return erro(res, 404, 'Janela desconhecida');
      return responder(res, 200, { ...await medidas.JANELAS[qual](), ...(qual === 'rede' ? { internet: await servicos.lerInternet() } : {}) });
    }
    if (rota === '/api/processos') return responder(res, 200, { lista: await mac.processos() });
    if (rota === '/api/abertos') {
      const apps = await mac.appsAbertos();
      return apps ? responder(res, 200, { apps }) : erro(res, 502, 'O Mac não informou os apps abertos');
    }
    const t = /^\/api\/tela\?d=([0-5])(?:&(nitida|leve))?$/.exec(req.url);
    if (t) {
      const r = await mac.capturar(Number(t[1]), t[2] || 'normal');
      return r.imagem ? responder(res, 200, r.imagem, { 'Content-Type': 'image/jpeg', 'X-Telas': String(r.telas) }) : erro(res, r.status || 503, r.mensagem);
    }
    if (rota === '/api/clima') {
      const c = await lerClima();
      return c ? responder(res, 200, c) : erro(res, 503, 'Clima indisponível');
    }
    const ia = /^\/icones-app\/([a-f0-9]{24}\.png)$/.exec(rota);
    if (ia && fs.existsSync(path.join(ICONES_APPS, ia[1]))) {
      return responder(res, 200, fs.readFileSync(path.join(ICONES_APPS, ia[1])), { 'Content-Type': 'image/png', 'Cache-Control': 'private, max-age=3600' });
    }
    const m = /^\/icones\/([a-f0-9]{24}\.(png|svg|webp|jpg))$/.exec(rota);
    if (m && fs.existsSync(path.join(ICONES, m[1]))) {
      return responder(res, 200, fs.readFileSync(path.join(ICONES, m[1])), { 'Content-Type': TIPOS['.' + m[2]], 'Cache-Control': 'private, max-age=31536000, immutable', 'Content-Security-Policy': "default-src 'none'; style-src 'unsafe-inline'; sandbox" });
    }
  }
  if (rota === '/api/abrir' && req.method === 'POST') {
    // O celular manda só o código do botão; o que ele abre está definido aqui no Mac.
    const { botao } = await lerCorpo(req, 1000);
    const alvo = typeof botao === 'string' && todosBotoes(config.abas).find((b) => b.id === botao);
    if (!alvo) return erro(res, 400, 'Esse botão não existe mais');
    const r = await abrir(alvo);
    console.log(`  ${new Date().toLocaleTimeString('pt-BR')}  ${r.ok ? '✓' : '✗'} ${r.mensagem}`);
    return responder(res, r.ok ? 200 : 502, r);
  }

  if (rota === '/api/sair' && req.method === 'POST') {
    const token = /(?:^|;\s*)deck=([\w-]+)/.exec(req.headers.cookie)[1];
    delete sessoes[chaveSessao(token)];
    gravarJson(ARQ_SESSOES, sessoes);
    return responder(res, 200, { ok: true }, { 'Set-Cookie': 'deck=; HttpOnly; SameSite=Strict; Path=/; Max-Age=0' });
  }
  if (rota === '/api/desligar' && req.method === 'POST') {
    const { alvo } = await lerCorpo(req, 1000);
    if (alvo === 'deck') {
      console.log('  Desligado pelo celular. Para ligar de novo, rode o mesmo comando.');
      responder(res, 200, { ok: true }, { Connection: 'close' });
      return setTimeout(() => process.exit(0), 400);
    }
    if (alvo === 'verificar') return responder(res, 200, await mac.energiaLiberada());
    const acao = alvo === 'mac' ? 'desligar' : alvo === 'sessao' ? 'sessao' : null;
    if (!acao) return erro(res, 400, 'Pedido inválido.');
    const r = await mac.energia(acao);
    console.log(`  ${new Date().toLocaleTimeString('pt-BR')}  ${r.ok ? '✓' : '✗'} ${r.mensagem}`);
    responder(res, r.ok ? 200 : 502, r, r.ok ? { Connection: 'close' } : {});
    if (r.ok) setTimeout(() => process.exit(0), 500);
    return;
  }
  if (rota === '/api/abertos' && req.method === 'POST') {
    const { acao, pid } = await lerCorpo(req, 1000);
    if (!['mostrar', 'minimizar', 'fechar'].includes(acao) || !Number.isInteger(pid) || pid < 1) return erro(res, 400, 'Pedido inválido.');
    const r = await mac.agirNoApp(acao, pid);
    console.log(`  ${new Date().toLocaleTimeString('pt-BR')}  ${r.ok ? '✓' : '✗'} ${r.mensagem}`);
    return responder(res, r.ok ? 200 : 502, r);
  }
  if (rota === '/api/musica' && req.method === 'POST') {
    const { comando } = await lerCorpo(req, 1000);
    if (typeof comando !== 'string' || !Object.hasOwn(servicos.COMANDOS_MIDIA, comando)) return erro(res, 400, 'Pedido inválido.');
    const ok = await servicos.comandarMidia(comando);
    return ok ? responder(res, 200, { ok }) : erro(res, 502, 'O Mac não aceitou o comando');
  }
  if (rota === '/api/controles' && req.method === 'POST') {
    const { acao } = await lerCorpo(req, 1000);
    if (!mac.CONTROLES.includes(acao)) return erro(res, 400, 'Pedido inválido.');
    const MIDIA = { tocar: 'alternar', proxima: 'proxima', anterior: 'anterior' };
    const r = MIDIA[acao] ? ((await servicos.comandarMidia(MIDIA[acao])) ? { ok: true, mensagem: { tocar: 'Tocar ou pausar', proxima: 'Próxima', anterior: 'Anterior' }[acao] } : { ok: false, mensagem: 'Nada tocando para controlar' }) : await mac.controlar(acao);
    if (!['menos', 'mais'].includes(acao)) console.log(`  ${new Date().toLocaleTimeString('pt-BR')}  ${r.ok ? '✓' : '✗'} ${r.mensagem}`);
    return responder(res, r.ok ? 200 : 502, r);
  }
  if (rota === '/api/timer' && req.method === 'POST') {
    const { acao, minutos, segundos } = await lerCorpo(req, 1000);
    const tempo = acao === 'iniciar' && (Number.isInteger(segundos) ? segundos : Number.isInteger(minutos) && minutos <= 600 ? minutos * 60 : 0);
    if (!['iniciar', 'pausar', 'continuar', 'somar', 'parar'].includes(acao) || (acao === 'iniciar' && !(tempo >= 1 && tempo < 86400))) return erro(res, 400, 'Pedido inválido.');
    return responder(res, 200, { ok: true, ...servicos.comandarTimer(acao, tempo / 60) });
  }
  if (rota === '/api/agenda/conectar' && req.method === 'POST') {
    const r = await conectarAgenda((await lerCorpo(req, 1000)).conta);
    return responder(res, r.ok ? 200 : 400, r);
  }
  if (rota === '/api/internet' && req.method === 'POST') {
    servicos.testarVelocidade();
    return responder(res, 200, { ok: true });
  }
  if (rota === '/api/mouse' && req.method === 'POST') {
    if (!config.controle) return erro(res, 403, 'Ligue o controle no editor, no Mac');
    const { acao, tela, x, y } = await lerCorpo(req, 1000);
    const fracao = (v) => typeof v === 'number' && v >= 0 && v <= 1;
    if (!mac.ACOES_MOUSE.includes(acao) || !Number.isInteger(tela) || tela < 0 || tela > 5 || !fracao(x) || !fracao(y)) return erro(res, 400, 'Pedido inválido.');
    const r = await mac.mouse(acao, tela, x, y);
    return responder(res, r.ok ? 200 : 502, r);
  }

  if (rota.startsWith('/api/editor')) {
    if (!noMac) return erro(res, 403, 'O editor só funciona no próprio Mac.');
    if (!editorLiberado(req)) return erro(res, 401, 'Digite a senha');
    if (rota === '/api/editor' && req.method === 'GET') {
      mac.atualizarCatalogo(ICONES_APPS); // acha apps novos; a página busca de novo a cada poucos segundos
      return responder(res, 200, { programa: programa(), abas: config.abas, padrao: Object.fromEntries(PADRAO.abas.filter((a) => a.blocos).map((a) => [a.tipo, a.blocos])), limites: LIMITES, cidade: config.cidade, controle: config.controle, barra: config.barra, cor: config.cor, fora: foraDeCasa(), inicio: mac.ligaNoInicio(), catalogo: mac.lerCatalogo(), agenda: { mac: config.agenda.mac, links: config.agenda.links.map(({ id, nome }) => ({ id, nome })) }, github: !!config.github, enderecos: enderecos() });
    }
    if (rota === '/api/editor' && req.method === 'POST') {
      const corpo = await lerCorpo(req);
      try { config.abas = validarAbas(corpo.abas); } catch (e) { return erro(res, 400, e.message); }
      ajustarServicos();
      gravarJson(ARQ_CONFIG, config);
      return responder(res, 200, { ok: true, abas: config.abas });
    }
    if (rota === '/api/editor/cidades' && req.method === 'POST') {
      const nome = String((await lerCorpo(req, 1000)).nome || '').trim().slice(0, 80);
      if (nome.length < 2) return erro(res, 400, 'Escreva o nome da cidade.');
      try { return responder(res, 200, { ok: true, cidades: await buscarCidades(nome) }); } catch { return erro(res, 502, 'Não consegui buscar cidades agora.'); }
    }
    if (rota === '/api/editor/cidade' && req.method === 'POST') {
      const { cidade: c } = await lerCorpo(req, 1000);
      if (c !== null && !(typeof c?.nome === 'string' && c.nome && Math.abs(c.lat) <= 90 && Math.abs(c.lon) <= 180)) return erro(res, 400, 'Cidade inválida.');
      config.cidade = c && { nome: c.nome.slice(0, 80), lat: Number(c.lat), lon: Number(c.lon) };
      gravarJson(ARQ_CONFIG, config);
      esquecerClima();
      return responder(res, 200, { ok: true, cidade: config.cidade });
    }
    if (rota === '/api/editor/icone' && req.method === 'POST') {
      const { dados } = await lerCorpo(req);
      const b = Buffer.from(String(dados || ''), 'base64');
      if (b.length > 1e6) return erro(res, 413, 'Arquivo grande demais (máximo 1 MB).');
      const tipo = tipoImagem(b);
      if (!tipo) return erro(res, 400, 'Use uma imagem PNG, SVG, WebP ou JPG.');
      const nome = `${hash(b).slice(0, 24)}.${tipo}`;
      fs.writeFileSync(path.join(ICONES, nome), b, { mode: 0o600 });
      return responder(res, 200, { ok: true, icone: 'arquivo:' + nome });
    }
    if (rota === '/api/editor/controle' && req.method === 'POST') {
      config.controle = (await lerCorpo(req, 1000)).ligado === true;
      gravarJson(ARQ_CONFIG, config);
      return responder(res, 200, { ok: true, controle: config.controle });
    }
    if (rota === '/api/editor/cor' && req.method === 'POST') {
      const { cor } = await lerCorpo(req, 1000);
      if (!['colorido', 'gelo', 'ambar', 'musgo', 'vinho', 'grafite'].includes(cor)) return erro(res, 400, 'Cor inválida.');
      config.cor = cor;
      gravarJson(ARQ_CONFIG, config);
      return responder(res, 200, { ok: true, cor });
    }
    if (rota === '/api/editor/barra' && req.method === 'POST') {
      const { estilo, esconder } = await lerCorpo(req, 1000);
      if (!['mac', 'windows'].includes(estilo) || typeof esconder !== 'boolean') return erro(res, 400, 'Opção inválida.');
      config.barra = { estilo, esconder };
      gravarJson(ARQ_CONFIG, config);
      return responder(res, 200, { ok: true, barra: config.barra });
    }
    if (rota === '/api/editor/agenda' && req.method === 'POST') {
      const { mac: doMac, url, nome, tirar, conta } = await lerCorpo(req, 5000);
      if (conta) { const r = await conectarAgenda(conta); if (!r.ok) return erro(res, 400, r.mensagem); return responder(res, 200, { ...r, agenda: { mac: config.agenda.mac, links: config.agenda.links.map(({ id, nome: n }) => ({ id, nome: n })) } }); }
      if (typeof doMac === 'boolean') config.agenda.mac = doMac;
      else if (tirar) config.agenda.links = config.agenda.links.filter((l) => l.id !== tirar);
      else {
        let u;
        try { u = new URL(String(url || '').trim().replace(/^webcal:/i, 'https:')); } catch { return erro(res, 400, 'Cole o link completo, começando com https://'); }
        if (u.protocol !== 'https:') return erro(res, 400, 'O link precisa começar com https://');
        if (config.agenda.links.length >= 8) return erro(res, 400, 'Cabem até 8 calendários.');
        if (config.agenda.links.some((l) => l.url === u.href)) return erro(res, 400, 'Esse calendário já foi adicionado.');
        let achado;
        try { achado = await servicos.testarLink(u.href); } catch (e) { return erro(res, 400, /calendário/.test(e.message) ? e.message : 'Não consegui abrir esse link. Confira se copiou inteiro.'); }
        config.agenda.links.push({ id: crypto.randomBytes(4).toString('hex'), nome: texto(nome, 40) || achado || 'Agenda', url: u.href });
      }
      gravarJson(ARQ_CONFIG, config);
      criadas.agenda.esquecer();
      return responder(res, 200, { ok: true, agenda: { mac: config.agenda.mac, links: config.agenda.links.map(({ id, nome: n }) => ({ id, nome: n })) } });
    }
    if (rota === '/api/editor/github' && req.method === 'POST') {
      const token = String((await lerCorpo(req, 2000)).token || '').trim();
      if (token && !/^[\w-]{20,255}$/.test(token)) return erro(res, 400, 'Isso não parece um token do GitHub.');
      let login = '';
      if (token) try { login = (await servicos.consultarGithub(token)).login; } catch (e) { return erro(res, 400, e.codigo === 401 ? 'O GitHub não aceitou esse token.' : 'O GitHub não respondeu. Tente de novo.'); }
      config.github = token;
      gravarJson(ARQ_CONFIG, config);
      criadas.github.esquecer();
      return responder(res, 200, { ok: true, github: !!token, login });
    }
    if (rota === '/api/editor/inicio' && req.method === 'POST') {
      const sim = (await lerCorpo(req, 1000)).ligado === true;
      try { mac.ligarNoInicio(sim, DADOS); } catch (e) { return erro(res, 500, `O Mac não deixou mudar: ${e.code || e.message}`); }
      return responder(res, 200, { ok: true, inicio: mac.ligaNoInicio() });
    }
    if (rota === '/api/editor/senha' && req.method === 'POST') {
      const { senha } = await lerCorpo(req, 1000);
      const problema = problemaNaSenha(senha);
      if (problema) return erro(res, 400, problema);
      config.senha = guardarSenha(senha);
      senhaNova = '';
      for (const k in sessoes) delete sessoes[k];
      gravarJson(ARQ_CONFIG, config);
      console.log(`  ${new Date().toLocaleTimeString('pt-BR')}  ✓ Senha trocada no editor`);
      return responder(res, 200, { ok: true, chave: chaveEditor() }, { 'Set-Cookie': cookie(criarSessao()) });
    }
  }
  erro(res, 404, 'Não encontrado.');
}

const foraDeCasa = () => { const ip = enderecoTailscale(); return ip && `http://${ip}:${config.porta}`; };
const enderecos = () => [...interfacesLocais().map((i) => i.address), nomeLocal()].map((h) => `http://${h}:${config.porta}`);

const servidor = http.createServer((req, res) => {
  tratar(req, res).catch((e) => {
    if (!e.status) console.error(e);
    if (res.headersSent) return;
    if (e.status === 413) res.setHeader('Connection', 'close');
    erro(res, e.status || 500, e.status ? e.message : 'Erro no servidor.');
  });
});
servidor.requestTimeout = 15000;

function mostrarAcesso(titulo) {
  const [principal, ...outros] = enderecos();
  console.log(`\n  ${titulo}\n\n  No celular:  ${principal}${outros.length ? `\n  ou:          ${outros.join('\n               ')}` : ''}\n${foraDeCasa() ? `  Fora de casa: ${foraDeCasa()}\n` : ''}  Senha:       ${senhaNova || 'a que você escolheu'}\n\n  Editor (só neste Mac):  http://localhost:${config.porta}/editor`);
  if (!interfacesLocais().length) console.log('\n  Atenção: este Mac não parece estar conectado a uma rede Wi-Fi.');
}
servidor.on('error', (e) => {
  if (e.code === 'EADDRINUSE') mostrarAcesso(`A porta ${config.porta} já está em uso. O DeckPhone provavelmente já está ligado.`);
  else console.error(e.message);
  console.log('');
  process.exit(1);
});
servidor.listen(config.porta, '0.0.0.0', () => {
  mac.atualizarCatalogo(ICONES_APPS);
  ajustarServicos();
  if (config.inicioPreparado === undefined) { // só na primeira vez; depois quem manda é a opção do editor
    try { mac.ligarNoInicio(true, DADOS); config.inicioPreparado = true; } catch (e) { config.inicioPreparado = `erro: ${e.code || e.message}`; }
    gravarJson(ARQ_CONFIG, config);
    console.log(config.inicioPreparado === true ? '\n  Pronto para ligar sozinho quando você entrar no Mac.' : `\n  Não consegui ativar o início automático (${config.inicioPreparado}).`);
  }
  // Ao ligar o Mac, o Wi-Fi e o Tailscale demoram um pouco: mostra o endereço de novo quando ele mudar.
  let ultimo = enderecos().join() + foraDeCasa();
  setInterval(() => {
    const agora = enderecos().join() + foraDeCasa();
    if (agora === ultimo) return;
    ultimo = agora;
    mostrarAcesso('Endereço atualizado');
    console.log('');
  }, 5000).unref();
  const vigiar = () => mac.manterAcordado(true); // religa o caffeinate se ele cair
  vigiar();
  setInterval(vigiar, 60e3).unref();
  mostrarAcesso('DeckPhone ligado');
  const pedido = path.join(DADOS, 'diagnosticar');
  if (fs.existsSync(pedido)) {
    fs.rmSync(pedido, { force: true });
    servicos.lerMidia().then(({ estado, capa, app }) => mac.diagnosticar({ estado, capa: !!capa, app })).then(async (d) => { const c = await servicos.lerDolar().catch(() => null), q = await servicos.lerCotacoes().catch((e) => ({ erro: e.message }));
      const medir = async () => Object.fromEntries(await Promise.all(Object.entries(medidas.JANELAS).map(async ([k, f]) => [k, await f().catch((e) => ({ erro: e.message }))])));
      await medir(); await new Promise((ok) => setTimeout(ok, 9000)); // a primeira volta só acorda as medições demoradas
      const janelas = Object.fromEntries(Object.entries(await medir()).map(([k, { lista, ...v }]) => [k, { ...v, lista: lista && lista.slice(0, 4).map((x) => `${x.nome} ${Math.round(x.valor * 1000) / 1000}${x.icone ? ' ícone' : ''}${x.pid ? ' fecha' : ''}`) }])); gravarJson(path.join(DADOS, 'diagnostico.json'), { ...d, dolar: c && { ...c, dias: c.dias.length }, cotacoes: q.erro || Object.entries(q.itens).map(([k, v]) => `${k} ${v.valor} ${v.serie.length}`), falhasCotacoes: servicos.falhasCotacoes(), janelas }); }).catch(() => {});
  }
  console.log('\n  Deixe esta janela aberta. Para desligar: Control + C.\n');
});

// Quando o programa é atualizado, religa sozinho (quem chama de novo é o iniciar.command).
if (process.env.DECK_RELIGA) {
  for (const arq of [__filename, path.join(__dirname, 'mac.js'), path.join(__dirname, 'servicos.js'), path.join(__dirname, 'medidas.js')]) {
    fs.watchFile(arq, { interval: 2000 }, () => setTimeout(() => {
      try { new vm.Script(`(function(){${fs.readFileSync(arq, 'utf8')}\n})`); } catch (e) { return console.error(`  Atualização ignorada, o arquivo tem um erro: ${e.message}`); }
      console.log('  Programa atualizado. Religando…');
      process.exit(75);
    }, 1500));
  }
}
for (const s of ['SIGINT', 'SIGTERM', 'SIGHUP']) process.on(s, () => process.exit(130)); // sai limpando a pasta temporária
