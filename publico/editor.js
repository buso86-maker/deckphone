import { el, pedir, carregarIcones, montarCamadas, desenharIcone, letra, iconeAba, ICONES_ABA, BLOCOS, NUMEROS, COTACOES, COTACOES_FABRICA, CABEM, TAMANHOS, CELULAS, CONTROLES, criarControle, encaixar, ligarSenha, alternarVisao, avisar } from '/comum.js';

const $ = (id) => document.getElementById(id);
const DESLIGADO = { mensagem: 'O servidor está desligado' };
let padrao = {}, biblioteca, abas, salvos, catalogo = [], limites, programa, enviados = [];
let abaId = null, botaoId = null, blocoId = null; // o que está escolhido
let agenda = { mac: false, links: [] }, temGithub = false;

const mudou = () => JSON.stringify(abas) !== salvos;
const novoId = () => Math.random().toString(36).slice(2, 10).padEnd(8, '0');
const abaAtual = () => abas.find((a) => a.id === abaId);
const visiveis = () => abas.filter((a) => !a.oculta);
function acharBotao(id) {
  for (const a of abas) for (const [c, camada] of (a.camadas || []).entries()) {
    const i = camada.botoes.findIndex((b) => b.id === id);
    if (i >= 0) return { aba: a, c, i, lista: camada.botoes, botao: camada.botoes[i] };
  }
  return null;
}
const appDe = (nome) => catalogo.find((a) => a.app === nome);

/* ---------- carregar e salvar ---------- */

async function carregar() {
  biblioteca ||= await carregarIcones();
  const r = await pedir('/api/editor');
  if (r.status === 401) { $('entrada').hidden = false; $('editor').hidden = true; $('senha').focus(); return; }
  ({ abas, catalogo, limites, programa, agenda, padrao } = r);
  temGithub = r.github;
  salvos = JSON.stringify(abas);
  abaId = (visiveis()[0] || abas[0]).id;
  $('controle').checked = r.controle;
  mostrarBarra(r.barra); mostrarCor(r.cor);
  $('inicio').checked = r.inicio;
  $('endereco').textContent = r.enderecos[0];
  mostrarCidade(r.cidade);
  mostrarFora(r.fora);
  $('entrada').hidden = true;
  $('editor').hidden = false;
  pintar();
}
async function salvar() {
  if (!mudou()) return;
  const r = await pedir('/api/editor', { abas }).catch(() => DESLIGADO);
  if (!r.ok) return avisar(r.mensagem, false);
  abas = r.abas;
  salvos = JSON.stringify(abas);
  if (!abaAtual()) abaId = abas[0].id;
  pintar();
  avisar('Salvo');
}
$('salvar').onclick = salvar;
$('desfazer').onclick = () => {
  abas = JSON.parse(salvos);
  if (!abaAtual()) abaId = abas[0].id;
  if (botaoId && !acharBotao(botaoId)) botaoId = null;
  blocoId = null;
  pintar();
};
addEventListener('keydown', (e) => { if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 's') { e.preventDefault(); if (!$('editor').hidden) salvar(); } });

/* ---------- prévia ---------- */

function pintar() { pintarPrevia(); pintarFicha(); }
function pintarPrevia() {
  $('trilho').classList.toggle('rola', visiveis().length > 9);
  const rolado = $('trilho').scrollLeft;
  $('trilho').replaceChildren(...visiveis().map(criarAba));
  $('trilho').scrollLeft = rolado;
  $('trilho').querySelector('[aria-pressed=true]')?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  const ocultas = abas.filter((a) => a.oculta);
  $('ocultas').replaceChildren(...(ocultas.length ? ['Abas ocultas:', ...ocultas.map((a) => {
    const b = el('button', 'botao', a.nome);
    b.type = 'button';
    b.onclick = () => escolherAba(a.id);
    return b;
  })] : []));
  pintarPalco();
  $('estado').textContent = mudou() ? 'Alterações não salvas' : '';
  $('salvar').disabled = $('desfazer').disabled = !mudou();
}
function criarAba(a) {
  const b = el('button', 'aba-editor');
  b.type = 'button';
  b.setAttribute('aria-pressed', a.id === abaId);
  b.append(iconeAba(a.icone), el('span', '', a.nome));
  b.onclick = () => escolherAba(a.id);
  arrastavel(b, { tipo: 'aba', id: a.id });
  alvo(b, (d) => d.tipo === 'aba' || (d.tipo === 'botao' && a.tipo === 'apps'), (d, depois) => {
    if (d.tipo === 'aba') return moverAba(d.id, a.id, depois);
    const livre = a.camadas.find((c) => c.botoes.length < limites.botoes); // soltar um botão numa aba leva o botão para ela
    if (acharBotao(d.id).aba === a) return;
    if (!livre && a.camadas.length >= limites.camadas) return avisar(`A aba ${a.nome} está cheia`, false);
    const { lista, i } = acharBotao(d.id), [x] = lista.splice(i, 1);
    if (livre) livre.botoes.push(x); else a.camadas.push({ nome: '', botoes: [x] });
    abaId = a.id; botaoId = x.id;
    pintar();
  }, true);
  return b;
}
function pintarPalco() {
  const a = abaAtual(), palco = $('palco');
  $('nova-camada').hidden = a.tipo !== 'apps';
  if (a.blocos) return pintarBlocos(a, palco);
  palco.removeAttribute('style');
  if (a.tipo === 'controles') return pintarControles(a, palco);
  $('nova-camada').disabled = a.camadas.length >= limites.camadas;
  if (!a.camadas.length) a.camadas.push({ nome: '', botoes: [] });
  palco.replaceChildren(...montarCamadas(a.camadas, biblioteca, (t, b, c) => {
    t.setAttribute('aria-pressed', b.id === botaoId);
    t.onclick = () => { botaoId = b.id; pintar(); };
    arrastavel(t, { tipo: 'botao', id: b.id });
    alvo(t, (d) => d.tipo === 'botao', (d, depois) => moverBotao(d.id, a, c, b.id, depois));
  }));
  [...palco.children].forEach((s, c) => {
    const teclas = s.querySelector('.teclas'), n = a.camadas[c].botoes.length;
    teclas.classList.toggle('vazia-editor', !n);
    teclas.classList.toggle('cheia-editor', n >= limites.botoes);
    if (n >= limites.botoes) return;
    const mais = el('button', 'somar', n ? '+' : 'Adicionar app');
    mais.type = 'button';
    mais.setAttribute('aria-label', 'Adicionar app nesta camada');
    mais.onclick = () => adicionarApp(a, c);
    alvo(mais, (d) => d.tipo === 'botao', (d) => moverBotao(d.id, a, c, null));
    teclas.append(mais);
  });
}

/* ---------- aba Controles ---------- */

function moverControle(a, id, j) { a.botoes.splice(a.botoes.indexOf(id), 1); a.botoes.splice(j, 0, id); pintar(); }
function pintarControles(a, palco) {
  const n = a.botoes.length;
  palco.style.cssText = `grid-template-columns: repeat(${n > 4 ? Math.ceil(n / 2) : Math.max(1, n)}, minmax(0, 1fr))`;
  if (!n) return palco.replaceChildren(el('p', 'dica', 'Nenhum controle escolhido. Marque ao lado os que você quer.'));
  palco.replaceChildren(...a.botoes.map((id) => {
    const t = criarControle(id);
    arrastavel(t, { tipo: 'controle', id });
    alvo(t, (d) => d.tipo === 'controle', (d, depois) => {
      if (d.id === id) return;
      const resto = a.botoes.filter((x) => x !== d.id);
      moverControle(a, d.id, resto.indexOf(id) + (depois ? 1 : 0));
    });
    return t;
  }));
}
function fichaControles(a) {
  const d = el('div', 'campo-ficha');
  d.append(el('span', '', 'Controles'), ...[...a.botoes, ...Object.keys(CONTROLES).filter((id) => !a.botoes.includes(id))].map((id) => {
    const i = a.botoes.indexOf(id), l = el('div', 'camada-ficha'), r = el('label', 'marcar'), m = el('input'), nome = CONTROLES[id][0];
    m.type = 'checkbox'; m.checked = i >= 0;
    m.onchange = () => { if (m.checked) a.botoes.push(id); else a.botoes.splice(i, 1); pintar(); };
    r.append(m, el('span', '', nome));
    const antes = botao('←', () => moverControle(a, id, i - 1)), depois = botao('→', () => moverControle(a, id, i + 1));
    antes.disabled = i < 1; depois.disabled = i < 0 || i === a.botoes.length - 1;
    antes.setAttribute('aria-label', `Mover ${nome} para antes`); depois.setAttribute('aria-label', `Mover ${nome} para depois`);
    l.append(r, antes, depois);
    return l;
  }));
  return d;
}

/* ---------- blocos ---------- */

function pintarBlocos(a, palco) {
  const lugar = encaixar(a.blocos);
  palco.style.cssText = 'grid-template: repeat(3, minmax(0, 1fr)) / repeat(4, minmax(0, 1fr)); grid-auto-rows: 0';
  const livre = cabe([...a.blocos, { tam: 'P' }]);
  palco.replaceChildren(...a.blocos.map((b, i) => {
    const n = el('button', `bloco-editor vidro-base tom tom-${b.tipo}`), p = lugar?.[i];
    n.type = 'button';
    if (p) n.style.gridArea = `${p.y + 1} / ${p.x + 1} / span ${p.a} / span ${p.l}`;
    n.setAttribute('aria-pressed', b.id === blocoId);
    n.append(iconeAba(BLOCOS[b.tipo][3]), el('span', '', BLOCOS[b.tipo][0]));
    n.onclick = () => { blocoId = b.id; pintar(); };
    arrastavel(n, { tipo: 'bloco', id: b.id });
    alvo(n, (d) => d.tipo === 'bloco', (d, depois) => {
      if (d.id === b.id) return;
      const nova = a.blocos.filter((x) => x.id !== d.id), j = nova.findIndex((x) => x.id === b.id) + (depois ? 1 : 0);
      nova.splice(j, 0, a.blocos.find((x) => x.id === d.id));
      if (!encaixar(nova)) return avisar('Nessa posição os blocos não se encaixam', false);
      a.blocos = nova; blocoId = d.id; pintar();
    });
    return n;
  }));
  if (livre) {
    const mais = el('button', 'somar', '+'), p = encaixar([...a.blocos, { tam: 'P' }]).at(-1);
    mais.type = 'button'; mais.setAttribute('aria-label', 'Adicionar bloco'); mais.style.gridArea = `${p.y + 1} / ${p.x + 1}`;
    mais.onclick = () => { blocoId = null; pintar(); $('ficha').querySelector('.novos-blocos')?.scrollIntoView({ block: 'nearest' }); $('ficha').querySelector('.novos-blocos button:not(:disabled)')?.focus(); };
    palco.append(mais);
  }
}
const cabe = (l) => !!encaixar(l);
// Sem espaço, os maiores blocos diminuem um passo de cada vez, até o novo caber.
const passoMenor = (b) => [...BLOCOS[b.tipo][1]].filter((t) => CELULAS[t] < CELULAS[b.tam]).sort((x, y) => CELULAS[y] - CELULAS[x])[0];
function planejar(a, tipo) {
  const blocos = a.blocos.map((b) => ({ ...b })), menores = new Set();
  for (;;) {
    const tam = [...BLOCOS[tipo][1]].find((t) => cabe([...blocos, { tam: t }]));
    if (tam) return { blocos, tam, menores: [...menores] };
    const g = blocos.filter(passoMenor).sort((x, y) => CELULAS[y.tam] - CELULAS[x.tam])[0];
    if (!g) return null;
    g.tam = passoMenor(g); menores.add(BLOCOS[g.tipo][0]);
  }
}
function adicionarBloco(a, tipo) {
  const p = planejar(a, tipo), b = { id: novoId(), tipo, tam: p.tam };
  a.blocos = [...p.blocos, b]; blocoId = b.id; pintar();
  if (p.menores.length) avisar(`${p.menores.join(' e ')} diminuiu para caber`);
}
function fichaBloco(a, b) {
  const i = a.blocos.indexOf(b), trocar = (d) => { const n = [...a.blocos]; [n[i], n[i + d]] = [n[i + d], n[i]]; if (!cabe(n)) return avisar('Nessa posição os blocos não se encaixam', false); a.blocos = n; pintar(); };
  const s = el('select');
  for (const t of [...'PMAG'].filter((x) => BLOCOS[b.tipo][1].includes(x))) { const o = new Option(TAMANHOS[t], t); o.disabled = t !== b.tam && !cabe(a.blocos.map((x) => (x === b ? { ...b, tam: t } : x))); if (o.disabled) o.textContent += ' (não cabe)'; s.append(o); }
  s.value = b.tam;
  s.onchange = () => { b.tam = s.value; pintar(); };
  const antes = botao('Mover para antes', () => trocar(-1)), depois = botao('Mover para depois', () => trocar(1));
  antes.disabled = !i; depois.disabled = i === a.blocos.length - 1;
  const nos = [el('h2', '', `Bloco ${BLOCOS[b.tipo][0]}`), campo('Tamanho', s), el('small', 'dica-tamanho', a.blocos.length === 1 ? 'Sozinho na aba, o bloco ocupa a tela toda do celular.' : 'Pequeno, médio, alto ou grande. Poucos blocos esticam para ocupar a aba.')];
  if (NUMEROS[b.tipo]) {
    const [rotulo, fabrica, quantos, maior] = NUMEROS[b.tipo], n = el('input'), dica = el('small', '', quantos === 1 ? `Um número de 1 a ${maior}.` : `Até ${quantos} números de 1 a ${maior.toLocaleString('pt-BR')}, separados por vírgula.`);
    n.value = (b.numeros || fabrica).join(', '); n.inputMode = 'numeric'; n.autocomplete = 'off';
    n.onchange = () => {
      const l = n.value.split(/[,;\s]+/).filter(Boolean).map(Number);
      if (!l.length || l.length > quantos || !l.every((x) => Number.isInteger(x) && x >= 1 && x <= maior)) { avisar(`Use ${dica.textContent.toLowerCase()}`, false); n.value = (b.numeros || fabrica).join(', '); return; }
      b.numeros = l; pintarPrevia();
    };
    const c = campo(rotulo, n); c.append(dica); nos.push(c);
  }
  if (['cotacoes', 'mercado'].includes(b.tipo)) nos.push(fichaCotacoes(b));
  nos.push(linha(antes, depois), linha(botao('Tirar bloco', () => { a.blocos.splice(i, 1); blocoId = null; pintar(); }, 'perigo'), botao('Voltar para a aba', () => { blocoId = null; pintar(); })));
  return nos;
}
function fichaCotacoes(b) {
  const lista = b.itens || [...COTACOES_FABRICA], d = el('div', 'campo-ficha'), cabem = CABEM[b.tam];
  const mudar = (l) => { if (!l.length) return avisar('Deixe pelo menos uma cotação', false); b.itens = l; pintar(); };
  d.append(el('span', '', 'Cotações'), ...[...lista, ...Object.keys(COTACOES).filter((id) => !lista.includes(id))].map((id) => {
    const i = lista.indexOf(id), l = el('div', 'camada-ficha'), r = el('label', 'marcar'), m = el('input');
    m.type = 'checkbox'; m.checked = i >= 0;
    m.onchange = () => mudar(m.checked ? [...lista, id] : lista.filter((x) => x !== id));
    r.append(m, el('span', '', COTACOES[id]));
    const subir = botao('↑', () => { const n = [...lista]; [n[i - 1], n[i]] = [n[i], n[i - 1]]; mudar(n); }), descer = botao('↓', () => { const n = [...lista]; [n[i], n[i + 1]] = [n[i + 1], n[i]]; mudar(n); });
    subir.disabled = i < 1; descer.disabled = i < 0 || i === lista.length - 1;
    subir.setAttribute('aria-label', `Subir ${COTACOES[id]}`); descer.setAttribute('aria-label', `Descer ${COTACOES[id]}`);
    l.append(r, subir, descer);
    return l;
  }), el('small', '', b.tipo === 'mercado' ? (b.tam === 'G' ? 'Todas aparecem na tabela, nesta ordem. No celular, toque numa linha para ver o gráfico dela.' : 'Neste tamanho aparecem só as primeiras da lista.') : lista.length > cabem ? `Neste tamanho ${cabem === 1 ? 'cabe 1' : `cabem ${cabem}`} por vez. As outras aparecem em seguida, trocando a cada 6 segundos.` : `Neste tamanho ${cabem === 1 ? 'cabe 1' : `cabem ${cabem}`} por vez.`));
  return d;
}
function novosBlocos(a) {
  const d = el('div', 'campo-ficha novos-blocos'), grupos = new Map();
  for (const [tipo, [nome, , grupo]] of Object.entries(BLOCOS)) {
    const b = botao(nome, () => adicionarBloco(a, tipo));
    b.disabled = (tipo !== 'cotacoes' && a.blocos.some((x) => x.tipo === tipo)) || !planejar(a, tipo);
    if (!grupos.has(grupo)) grupos.set(grupo, []);
    grupos.get(grupo).push(b);
  }
  d.append(el('span', '', 'Adicionar bloco'), ...[...grupos].map(([g, l]) => { const c = el('div', 'grupo-blocos'); c.append(el('small', '', g), linha(...l)); return c; }),
    el('small', '', 'Para abrir espaço, os blocos maiores diminuem sozinhos. Se um botão estiver apagado, o bloco já está na aba ou não cabe.'));
  return d;
}
const blocosOriginais = (a) => JSON.stringify(a.blocos.map((b) => [b.tipo, b.tam, b.numeros, b.itens])) === JSON.stringify(padrao[a.tipo].map((b) => [b.tipo, b.tam, b.numeros, b.itens]));

/* ---------- ligar agenda e GitHub ---------- */

function fichaAgenda() {
  const mudar = async (corpo) => {
    const r = await pedir('/api/editor/agenda', corpo).catch(() => DESLIGADO);
    if (!r.ok) { avisar(r.mensagem, false); return false; }
    agenda = r.agenda; pintarFicha();
    return true;
  };
  const rot = el('label', 'marcar'), m = el('input');
  m.type = 'checkbox'; m.checked = agenda.mac;
  m.onchange = async () => { if (await mudar({ mac: m.checked })) avisar(agenda.mac ? 'Ligado. Se o Mac pedir acesso ao Calendário, permita' : 'Calendário do Mac desligado'); else m.checked = agenda.mac; };
  const t = el('span', '', 'Usar o Calendário do Mac'); t.append(el('small', '', 'Mostra todas as agendas que já aparecem no app Calendário: iCloud, Google ou Outlook.'));
  rot.append(m, t);
  const contas = el('div', 'campo-ficha'), entrar = (conta, nome) => botao(nome, async () => { const r = await pedir('/api/editor/agenda', { conta }).catch(() => DESLIGADO); if (!r.ok) return avisar(r.mensagem, false); agenda = r.agenda; pintarFicha(); avisar(r.mensagem); });
  contas.append(el('span', '', 'Entrar numa conta'), linha(entrar('google', 'Entrar com Google'), entrar('apple', 'Entrar com Apple')), el('small', '', 'Abre nos Ajustes do Mac a tela de entrada da conta. Depois de entrar, deixe Calendários ligado: a agenda aparece no celular.'));
  const lista = el('div', 'campo-ficha');
  lista.append(el('span', '', 'Ou por link'), ...agenda.links.map((l) => { const d = el('div', 'link-agenda'); d.append(el('span', '', l.nome), botao('Tirar', () => mudar({ tirar: l.id }), 'perigo')); return d; }));
  const f = el('form', 'campo-ficha'), url = el('input'), nome = el('input'), ok = el('button', 'botao', 'Adicionar agenda');
  url.placeholder = 'Link que termina em .ics'; url.setAttribute('aria-label', 'Link da agenda'); url.required = true; url.autocomplete = 'off';
  nome.placeholder = 'Nome (opcional)'; nome.setAttribute('aria-label', 'Nome da agenda'); nome.maxLength = 40; nome.autocomplete = 'off';
  f.append(url, nome, linha(ok), el('small', '', 'Google Agenda, no computador: Configurações, clique na sua agenda, Integrar agenda, e copie o Endereço secreto no formato iCal. Esse link dá acesso à agenda, então não compartilhe.'));
  f.onsubmit = async (e) => { e.preventDefault(); ok.disabled = true; ok.textContent = 'Conferindo…'; if (await mudar({ url: url.value, nome: nome.value })) avisar('Agenda adicionada'); else { ok.disabled = false; ok.textContent = 'Adicionar agenda'; } };
  return [contas, rot, lista, f];
}
function fichaGithub(a) {
  const f = el('form', 'campo-ficha'), t = el('input'), ok = el('button', 'botao', temGithub ? 'Trocar' : 'Conectar');
  t.type = 'password'; t.required = true; t.autocomplete = 'off'; t.placeholder = 'Cole o token aqui'; t.setAttribute('aria-label', 'Token do GitHub');
  const enviar = async (token) => {
    const r = await pedir('/api/editor/github', { token }).catch(() => DESLIGADO);
    if (!r.ok) return avisar(r.mensagem, false);
    temGithub = r.github; pintarFicha();
    avisar(r.login ? `Conectado como ${r.login}${a.oculta ? '. Ligue a opção Mostrar no celular' : ''}` : 'GitHub desconectado');
  };
  f.onsubmit = (e) => { e.preventDefault(); enviar(t.value); };
  f.append(el('span', '', temGithub ? 'GitHub conectado' : 'Conectar o GitHub'), t, linha(ok, ...(temGithub ? [botao('Desconectar', () => enviar(''), 'perigo')] : [])), el('small', '', 'Em github.com, abra Settings, Developer settings, Personal access tokens, Tokens (classic), e crie um só com a permissão read:user. Ele fica guardado neste Mac.'));
  return [f];
}

/* ---------- arrastar e mover ---------- */

let arrastado = null;
function arrastavel(no, dados) {
  no.draggable = true;
  no.ondragstart = (e) => { arrastado = dados; e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', dados.id); setTimeout(() => no.classList.add('arrastando')); };
  no.ondragend = () => { arrastado = null; no.classList.remove('arrastando'); };
}
const MARCAS = ['antes', 'depois', 'acima', 'abaixo', 'alvo'];
function alvo(no, aceita, soltar, ehAba) {
  const metade = (e) => { const r = no.getBoundingClientRect(); return e.clientX > r.left + r.width / 2; };
  no.ondragover = (e) => {
    if (!arrastado || !aceita(arrastado)) return;
    e.preventDefault();
    no.classList.remove(...MARCAS);
    const entreItens = !no.classList.contains('somar') && !(ehAba && arrastado.tipo === 'botao');
    no.classList.add(!entreItens ? 'alvo' : metade(e) ? 'depois' : 'antes');
  };
  no.ondragleave = () => no.classList.remove(...MARCAS);
  no.ondrop = (e) => {
    no.classList.remove(...MARCAS);
    if (!arrastado || !aceita(arrastado)) return;
    e.preventDefault();
    const d = arrastado; arrastado = null;
    soltar(d, metade(e));
  };
}
function moverAba(id, perto, depois) {
  if (id === perto) return;
  const [a] = abas.splice(abas.findIndex((x) => x.id === id), 1);
  abas.splice(abas.findIndex((x) => x.id === perto) + (depois ? 1 : 0), 0, a);
  abaId = id; botaoId = null;
  pintar();
}
function moverBotao(id, aba, c, perto, depois) {
  if (id === perto) return;
  const de = acharBotao(id), destino = aba.camadas[c].botoes;
  if (de.lista !== destino && destino.length >= limites.botoes) { // camada cheia: os dois trocam de lugar
    const j = destino.findIndex((b) => b.id === perto);
    [de.lista[de.i], destino[j]] = [destino[j], de.lista[de.i]];
  } else {
    const [b] = de.lista.splice(de.i, 1);
    const j = perto ? destino.findIndex((x) => x.id === perto) + (depois ? 1 : 0) : destino.length;
    destino.splice(j, 0, b);
  }
  botaoId = id;
  pintar();
}

/* ---------- abas e camadas ---------- */

function escolherAba(id) { abaId = id; botaoId = blocoId = null; pintar(); }
function novaAba(aba) {
  if (visiveis().length >= limites.abas) return avisar(`Cabem até ${limites.abas} abas visíveis. Oculte uma antes`, false);
  const a = { id: novoId(), oculta: false, ...aba };
  abas.push(a); escolherAba(a.id);
  $('ficha').querySelector('input')?.select();
}
$('nova-aba').onclick = () => novaAba({ tipo: 'apps', nome: 'Meus apps', icone: 'grade', camadas: [{ nome: '', botoes: [] }] });
$('nova-aba-blocos').onclick = () => novaAba({ tipo: 'painel', nome: 'Meu painel', icone: 'estrela', blocos: [] });
$('nova-camada').onclick = () => {
  abaAtual().camadas.push({ nome: '', botoes: [] });
  botaoId = null;
  pintar();
};

/* ---------- painel da direita ---------- */

const campo = (rotulo, no, ajuda) => {
  const c = el('label', 'campo-ficha', rotulo);
  if (no.tagName !== 'INPUT' && no.tagName !== 'SELECT') { const d = el('div', 'campo-ficha'); d.append(el('span', '', rotulo), no); if (ajuda) d.append(el('small', '', ajuda)); return d; }
  c.append(no);
  if (ajuda) c.append(el('small', '', ajuda));
  return c;
};
const entrada = (valor, max, aoMudar, dica = '') => {
  const i = el('input');
  i.value = valor; i.maxLength = max; i.placeholder = dica; i.autocomplete = 'off';
  i.oninput = () => { aoMudar(i.value); pintarPrevia(); };
  return i;
};
const botao = (texto, aoClicar, classe = '') => {
  const b = el('button', `botao ${classe}`, texto);
  b.type = 'button';
  b.onclick = () => aoClicar(b);
  return b;
};
function botaoExcluir(texto, excluir) { // dois cliques quando há algo a perder
  return botao(texto, (b) => {
    if (b.classList.contains('confirmar')) return excluir();
    b.classList.add('confirmar'); b.textContent = 'Clique de novo para excluir';
    setTimeout(() => { b.classList.remove('confirmar'); b.textContent = texto; }, 3000);
  }, 'perigo');
}
const linha = (...nos) => { const l = el('div', 'linha'); l.append(...nos); return l; };

function pintarFicha() {
  const b = botaoId && acharBotao(botaoId);
  const rolagem = $('ficha').querySelector('.icones')?.scrollTop || 0;
  const a = abaAtual(), bloco = a.blocos && a.blocos.find((x) => x.id === blocoId);
  $('ficha').replaceChildren(...(b ? fichaBotao(b) : bloco ? fichaBloco(a, bloco) : fichaAba(a)));
  const g = $('ficha').querySelector('.icones'); if (g) g.scrollTop = rolagem;
}
function fichaAba(a) {
  const grade = el('div', 'icones das-abas');
  grade.append(...Object.entries(ICONES_ABA).map(([id, [nome]]) => {
    const o = el('button', 'opcao');
    o.type = 'button'; o.title = nome; o.setAttribute('aria-label', nome); o.setAttribute('aria-pressed', id === a.icone);
    o.append(iconeAba(id));
    o.onclick = () => { a.icone = id; pintar(); };
    return o;
  }));
  const i = visiveis().indexOf(a), vizinha = (d) => visiveis()[i + d];
  const subir = botao('Subir', () => { const v = vizinha(-1); moverAba(a.id, v.id, false); }), descer = botao('Descer', () => { const v = vizinha(1); moverAba(a.id, v.id, true); });
  subir.disabled = a.oculta || i <= 0; descer.disabled = a.oculta || i === visiveis().length - 1;
  const mostrar = el('label', 'marcar'), m = el('input');
  m.type = 'checkbox'; m.checked = !a.oculta;
  m.onchange = () => {
    if (!m.checked && visiveis().length === 1) { m.checked = true; return avisar('Deixe pelo menos uma aba visível', false); }
    if (m.checked && visiveis().length >= limites.abas) { m.checked = false; return avisar(`Cabem até ${limites.abas} abas visíveis`, false); }
    a.oculta = !m.checked; pintar();
  };
  mostrar.append(m, el('span', '', 'Mostrar no celular'));
  const nos = [el('h2', '', 'Aba'), campo('Nome', entrada(a.nome, 14, (v) => { a.nome = v; })), campo('Ícone', grade)];
  if (a.tipo === 'apps') {
    const lista = el('div', 'campo-ficha');
    lista.append(el('span', '', 'Camadas'), ...a.camadas.map((c, n) => {
      const l = el('div', 'camada-ficha');
      const trocar = (d) => { [a.camadas[n], a.camadas[n + d]] = [a.camadas[n + d], a.camadas[n]]; pintar(); };
      const cima = botao('↑', () => trocar(-1)), baixo = botao('↓', () => trocar(1)), fora = botao('×', (b) => {
        if (c.botoes.length && !b.classList.contains('confirmar')) { b.classList.add('confirmar'); avisar('Clique de novo para excluir a camada e os botões dela', false); setTimeout(() => b.classList.remove('confirmar'), 3000); return; }
        a.camadas.splice(n, 1); pintar();
      }, 'perigo');
      cima.disabled = !n; baixo.disabled = n === a.camadas.length - 1; fora.disabled = a.camadas.length === 1;
      cima.setAttribute('aria-label', 'Subir camada'); baixo.setAttribute('aria-label', 'Descer camada'); fora.setAttribute('aria-label', 'Excluir camada');
      const nome = entrada(c.nome, 32, (v) => { c.nome = v; }, 'Sem nome');
      nome.setAttribute('aria-label', `Nome da camada ${n + 1}`);
      l.append(nome, cima, baixo, fora);
      return l;
    }));
    nos.push(lista);
  }
  if (a.blocos) nos.push(novosBlocos(a));
  if (a.tipo === 'controles') nos.push(fichaControles(a));
  if (a.tipo === 'agenda') nos.push(...fichaAgenda());
  if (a.tipo === 'github') nos.push(...fichaGithub(a));
  if (a.blocos && padrao[a.tipo] && !blocosOriginais(a)) nos.push(linha(botao('Voltar aos blocos originais', () => { a.blocos = padrao[a.tipo].map((b) => ({ ...b, id: novoId() })); pintar(); avisar('Blocos originais de volta'); })));
  nos.push(linha(subir, descer), mostrar);
  if (['apps', 'painel'].includes(a.tipo)) nos.push(linha(botaoExcluir('Excluir aba', () => {
    if (!a.oculta && visiveis().length === 1) return avisar('Deixe pelo menos uma aba visível', false);
    abas.splice(abas.indexOf(a), 1);
    escolherAba((visiveis()[0] || abas[0]).id);
  })));
  return nos;
}
function fichaBotao({ aba, c, i, lista, botao: b }) {
  const doMac = appDe(b.app);
  const app = el('button', 'escolhido');
  app.type = 'button';
  app.append(doMac?.icone ? desenharIcone('app:' + doMac.id, biblioteca, 'cor', doMac.nome) : letra(b.app || '–'), el('span', '', b.app ? doMac?.nome || `${b.app} (não instalado)` : 'Nenhum, só o site'), el('em', '', 'Trocar'));
  app.onclick = () => abrirEscolha('Trocar o app deste botão', (x) => {
    const tinha = appDe(b.app);
    if (x && (!b.nome || b.nome === tinha?.nome || b.nome === b.app)) b.nome = x.nome.slice(0, 24);
    if (x?.icone) { b.icone = 'app:' + x.id; b.estilo = 'cor'; }
    if (x && x.app !== b.app) b.url = '';
    b.app = x ? x.app : '';
    pintar();
  }, true);

  for (const x of abas.flatMap((a) => (a.camadas || []).flatMap((k) => k.botoes))) if (x.icone.startsWith('arquivo:') && !enviados.includes(x.icone)) enviados.push(x.icone);
  const proprios = [...new Set([doMac?.icone && 'app:' + doMac.id, /^app:/.test(b.icone) && b.icone, ...enviados].filter(Boolean))];
  const grade = el('div', 'icones');
  grade.append(...[...proprios, ...Object.keys(biblioteca).filter((id) => !id.startsWith('clima-'))].map((id) => {
    const o = el('button', 'opcao'), nome = id.startsWith('app:') ? `Ícone do app ${catalogo.find((x) => 'app:' + x.id === id)?.nome || ''}` : biblioteca[id]?.nome || 'Imagem enviada';
    o.type = 'button'; o.title = nome; o.setAttribute('aria-label', nome); o.setAttribute('aria-pressed', id === b.icone);
    o.append(desenharIcone(id, biblioteca, id === b.icone ? b.estilo : id.startsWith('app:') ? 'cor' : 'branco', nome));
    o.onclick = () => { b.icone = id; b.estilo = id.startsWith('app:') ? 'cor' : 'branco'; pintar(); };
    return o;
  }));
  const nos = [el('h2', '', 'Botão'), campo('Nome', entrada(b.nome, 24, (v) => { b.nome = v; })), campo('App do Mac', app),
    campo('Site, se o app não abrir', entrada(b.url, 500, (v) => { b.url = v; }, 'https://')), campo('Ícone', grade),
    linha(botao('Ícone de outro app', () => abrirEscolha('Usar o ícone de qual app?', (x) => { if (!x.icone) return avisar('Esse app não tem ícone', false); b.icone = 'app:' + x.id; b.estilo = 'cor'; pintar(); })), botao('Enviar imagem', () => enviarImagem(b)))];
  if (/^(app|arquivo):/.test(b.icone)) {
    const s = el('select');
    if (b.icone.startsWith('arquivo:')) s.append(new Option('Silhueta branca', 'branco'));
    s.append(new Option('Cores originais', 'cor'), new Option('Preto e branco', 'cinza'));
    s.value = b.estilo;
    s.onchange = () => { b.estilo = s.value; pintar(); };
    nos.push(campo('Aparência do ícone', s));
  }
  const troca = (d) => { [lista[i], lista[i + d]] = [lista[i + d], lista[i]]; pintar(); };
  const passar = (d) => moverBotao(b.id, aba, c + d, aba.camadas[c + d].botoes.at(-1)?.id || null, true);
  const esq = botao('←', () => troca(-1)), dir = botao('→', () => troca(1)), cima = botao('↑', () => passar(-1)), baixo = botao('↓', () => passar(1));
  for (const [x, rotulo, nao] of [[esq, 'Mover para a esquerda', !i], [dir, 'Mover para a direita', i === lista.length - 1], [cima, 'Mover para a camada de cima', !c], [baixo, 'Mover para a camada de baixo', c === aba.camadas.length - 1]]) { x.setAttribute('aria-label', rotulo); x.title = rotulo; x.disabled = nao; }
  const testar = botao('Testar', async () => {
    const r = await pedir('/api/abrir', { botao: b.id }).catch(() => DESLIGADO);
    avisar(r.ok ? r.mensagem : `Erro: ${r.mensagem}`, !!r.ok);
  });
  testar.disabled = mudou(); testar.title = mudou() ? 'Salve antes de testar' : '';
  nos.push(linha(esq, dir, cima, baixo), linha(testar, botaoExcluir('Excluir botão', () => { lista.splice(i, 1); botaoId = null; pintar(); })));
  return nos;
}

/* ---------- escolher app do Mac ---------- */

let aoEscolher = null;
function pintarLista() {
  const busca = $('filtro').value.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
  const achados = catalogo.filter((a) => `${a.nome} ${a.app}`.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().includes(busca));
  $('lista-apps').replaceChildren(...(achados.length ? achados.map((a) => {
    const b = el('button', 'app-mac');
    b.type = 'button';
    let img;
    if (a.icone) { img = desenharIcone('app:' + a.id, biblioteca, 'cor', a.nome); img.className = ''; img.loading = 'lazy'; } else img = letra(a.nome);
    b.append(img, el('span', '', a.nome));
    b.onclick = () => { $('escolher').close(); aoEscolher(a); };
    return b;
  }) : [el('p', '', catalogo.length ? 'Nenhum app com esse nome.' : 'Procurando os apps do seu Mac…')]));
}
function abrirEscolha(titulo, feito, comSite) {
  aoEscolher = feito;
  $('escolher-titulo').textContent = titulo;
  $('so-site').hidden = !comSite;
  $('filtro').value = '';
  pintarLista();
  $('escolher').showModal();
  $('filtro').focus();
}
$('filtro').oninput = pintarLista;
$('filtro').onkeydown = (e) => { if (e.key === 'Enter') { e.preventDefault(); $('lista-apps').querySelector('button')?.click(); } };
$('fechar-escolher').onclick = () => $('escolher').close();
$('so-site').onclick = () => { $('escolher').close(); aoEscolher(null); };
$('escolher').onclick = (e) => { if (e.target === $('escolher')) $('escolher').close(); };
function adicionarApp(aba, c) {
  abrirEscolha('Qual app você quer adicionar?', (x) => {
    const b = { id: novoId(), nome: x ? x.nome.slice(0, 24) : 'Site', app: x ? x.app : '', url: x ? '' : 'https://', icone: x?.icone ? 'app:' + x.id : 'ri-global-line', estilo: x?.icone ? 'cor' : 'branco' };
    aba.camadas[c].botoes.push(b);
    botaoId = b.id;
    pintar();
  }, true);
}

/* ---------- enviar imagem ---------- */

let paraQuem = null;
function enviarImagem(b) { paraQuem = b.id; $('arquivo').click(); }
$('arquivo').onchange = async () => {
  const f = $('arquivo').files[0];
  $('arquivo').value = '';
  if (!f) return;
  if (f.size > 1e6) return avisar('Use uma imagem de até 1 MB', false);
  const dados = await new Promise((ok) => { const l = new FileReader(); l.onload = () => ok(l.result.split(',')[1]); l.readAsDataURL(f); });
  const r = await pedir('/api/editor/icone', { dados }).catch(() => DESLIGADO);
  if (!r.ok) return avisar(r.mensagem, false);
  if (!enviados.includes(r.icone)) enviados.unshift(r.icone);
  const x = acharBotao(paraQuem);
  if (x) Object.assign(x.botao, { icone: r.icone, estilo: /\.svg$/.test(r.icone) ? 'branco' : 'cor' });
  pintar();
};

/* ---------- ajustes gerais ---------- */

function mostrarFora(fora) {
  $('fora').replaceChildren(...(fora ? ['Fora de casa, com o Tailscale ligado no celular, abra ', el('strong', '', fora)] : ['Para usar fora de casa, ligue o Tailscale neste Mac.']));
}
alternarVisao($('ver-nova'), $('nova-senha'));
$('trocar-senha').onsubmit = async (e) => {
  e.preventDefault();
  const r = await pedir('/api/editor/senha', { senha: $('nova-senha').value }).catch(() => DESLIGADO);
  if (!r.ok) return avisar(r.mensagem, false);
  $('nova-senha').value = '';
  avisar('Senha trocada. Os celulares vão pedir a nova.');
};
$('inicio').onchange = async () => {
  const r = await pedir('/api/editor/inicio', { ligado: $('inicio').checked }).catch(() => DESLIGADO);
  if (!r.ok) { $('inicio').checked = !$('inicio').checked; return avisar(r.mensagem, false); }
  avisar(r.inicio ? 'Vai ligar junto com o Mac' : 'Não liga mais sozinho');
};
let cor;
function mostrarCor(c) { cor = document.body.dataset.cor = c; for (const r of document.querySelectorAll('[name=cor]')) r.checked = r.value === c; }
for (const r of document.querySelectorAll('[name=cor]')) r.onchange = async () => {
  const x = await pedir('/api/editor/cor', { cor: r.value }).catch(() => DESLIGADO);
  mostrarCor(x.ok ? x.cor : cor); avisar(x.ok ? 'Cor mudou no celular' : x.mensagem, !!x.ok);
};
let barra;
function mostrarBarra(b) {
  barra = b;
  for (const r of document.querySelectorAll('[name=barra]')) r.checked = r.value === b.estilo;
  $('barra-esconder').checked = b.esconder;
  $('trilho').parentNode.classList.toggle('windows', b.estilo === 'windows');
}
async function mudarBarra(nova) {
  const r = await pedir('/api/editor/barra', { ...barra, ...nova }).catch(() => DESLIGADO);
  if (!r.ok) { mostrarBarra(barra); return avisar(r.mensagem, false); }
  mostrarBarra(r.barra);
  avisar('Barra mudou no celular');
}
for (const r of document.querySelectorAll('[name=barra]')) r.onchange = () => mudarBarra({ estilo: r.value });
$('barra-esconder').onchange = () => mudarBarra({ esconder: $('barra-esconder').checked });
$('controle').onchange = async () => {
  const r = await pedir('/api/editor/controle', { ligado: $('controle').checked }).catch(() => DESLIGADO);
  if (!r.ok) { $('controle').checked = !$('controle').checked; return avisar(r.mensagem, false); }
  avisar(r.controle ? 'Controle ligado' : 'Controle desligado');
};
async function mostrarCidade(cidade) {
  $('cidade-auto').hidden = !cidade;
  $('cidades').replaceChildren();
  if (cidade) { $('cidade-atual').textContent = `Usando ${cidade.nome}.`; return; }
  $('cidade-atual').textContent = 'Automática, pela sua conexão. Procurando…';
  const c = await pedir('/api/clima').catch(() => ({}));
  $('cidade-atual').textContent = c.cidade ? `Automática, pela sua conexão: ${c.cidade}. Se estiver errada, busque a sua.` : 'Automática, mas não consegui descobrir a cidade. Busque a sua.';
}
async function escolherCidade(cidade) {
  const r = await pedir('/api/editor/cidade', { cidade }).catch(() => DESLIGADO);
  if (!r.ok) return avisar(r.mensagem, false);
  $('cidade').value = '';
  mostrarCidade(r.cidade);
  avisar(cidade ? `Clima de ${cidade.nome}` : 'Localização automática');
}
$('cidade-auto').onclick = () => escolherCidade(null);
$('clima').onsubmit = async (e) => {
  e.preventDefault();
  const r = await pedir('/api/editor/cidades', { nome: $('cidade').value }).catch(() => DESLIGADO);
  if (!r.ok) return avisar(r.mensagem, false);
  if (!r.cidades.length) return avisar('Nenhuma cidade com esse nome', false);
  $('cidades').replaceChildren(...r.cidades.map((c) => {
    const b = el('button', 'achada', c.nome);
    b.type = 'button';
    b.append(el('small', '', c.regiao));
    b.onclick = () => escolherCidade({ nome: c.nome, lat: c.lat, lon: c.lon });
    return b;
  }));
};

/* ---------- manter a página em dia ---------- */

let semServidor = false;
async function acompanhar() {
  if (document.hidden || $('editor').hidden) return;
  let r;
  try { r = await pedir('/api/editor'); } catch {
    semServidor = true;
    $('estado').textContent = 'O DeckPhone está desligado no Mac';
    return;
  }
  if (r.status === 401) { if (!mudou()) location.reload(); return; }
  if (r.programa !== programa && !mudou()) return location.reload();
  if (semServidor) { semServidor = false; pintarPrevia(); }
  mostrarFora(r.fora);
  if (JSON.stringify(r.catalogo) !== JSON.stringify(catalogo)) { // app instalado ou removido, ou ícones que ficaram prontos
    catalogo = r.catalogo;
    if ($('escolher').open) pintarLista();
    if (!$('ficha').contains(document.activeElement)) pintarFicha();
  }
}
setInterval(acompanhar, 5000);
document.addEventListener('visibilitychange', acompanhar);
addEventListener('beforeunload', (e) => { if (abas && mudou()) e.preventDefault(); });
addEventListener('pageshow', (e) => { if (e.persisted) location.reload(); }); // voltar pelo navegador também pede a senha

ligarSenha(carregar);
carregar();
