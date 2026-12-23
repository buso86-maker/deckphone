import { ligarBarra, ligarRelogio } from '/barra.js';
import { el, pedir, carregarIcones, montarCamadas, animarToque, iconeAba, COR_ABA, ligarSenha, avisar } from '/comum.js';
import { ligarFolhear } from '/folhear.js';
import { ligarAbertos } from '/abertos.js';
import { ligarTela } from '/tela.js';
import { criarPaginas, vigiarTimer } from '/paginas.js';
import { quandoSair } from '/fontes.js';
import { pintarDestaque } from '/widgets.js';

const $ = (id) => document.getElementById(id);
const painel = $('painel'), entrada = $('entrada'), barra = ligarBarra();
ligarRelogio();
let biblioteca, versao, programa, modulos, emprestados, abas = [], aba = null, vigiando = false;

function sair() { document.querySelector('.detalhe[open]')?.close(); versao = null; parar(); painel.hidden = true; entrada.hidden = false; }
// Cada aba só trabalha enquanto está na tela, para poupar o Mac e a bateria.
function parar() { folhas.encerrar(); for (const m of Object.values(modulos || {})) m.parar(); }
function ligar(a = aba) { if (!document.hidden && !painel.hidden && a) modulos[a.blocos ? 'blocos' : a.tipo]?.ligar(a, secao(a)); }
const pararSo = (a) => { for (const m of Object.values(modulos)) m.parar(secao(a)); };
const secao = (a) => $('pag-' + a.id);

// A lista de apps abertos e a tela do Mac existem uma vez só: se as duas abas usam, a vizinha só recebe no fim.
const disputam = (a, b) => ['abertos', 'tela'].some((t) => [a, b].every((x) => x.blocos?.some((k) => k.tipo === t)));
const vizinha = (passo) => abas[abas.indexOf(aba) + passo];
const folhas = ligarFolhear({
  painel, atual: () => secao(aba),
  buscar(passo) {
    const v = vizinha(passo);
    if (!v) return null;
    const s = secao(v);
    s.classList.add('sem-chegar'); s.hidden = false;
    if (!disputam(aba, v)) ligar(v);
    return s;
  },
  desistir: (s) => pararSo(abas.find((a) => secao(a) === s)),
  chegar(passo) { const v = vizinha(passo); navigator.vibrate?.(8); trocarAba(v.id, true); },
});

function trocarAba(id, folheou = false) {
  const nova = abas.find((a) => a.id === id) || abas[0];
  const montada = folheou && !disputam(aba, nova);
  if (montada) pararSo(aba); else parar();
  if (!folheou) secao(nova).classList.remove('sem-chegar');
  aba = nova;
  for (const s of painel.querySelectorAll('.aba')) s.hidden = true;
  secao(nova).hidden = false;
  for (const a of abas) {
    $('aba-' + a.id).setAttribute('aria-selected', a === nova);
    $('aba-' + a.id).tabIndex = a === nova ? 0 : -1;
  }
  barra.escolheu();
  if (!montada) ligar();
}
function montarAbas() {
  $('abas').replaceChildren(...abas.map((a, i) => {
    const b = el('button', ''), peca = el('span', 'peca');
    b.type = 'button'; b.id = 'aba-' + a.id; b.dataset.tipoAba = a.tipo;
    b.setAttribute('role', 'tab'); b.setAttribute('aria-label', a.nome);
    b.style.setProperty('--tom', COR_ABA[a.icone] || '#e5e5ea');
    peca.append(iconeAba(a.icone)); b.append(peca);
    b.onclick = () => { if (aba === a) return barra.escolheu(); navigator.vibrate?.(8); trocarAba(a.id); };
    b.onkeydown = (e) => {
      const passo = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[e.key];
      if (!passo) return;
      const alvo = abas[(i + passo + abas.length) % abas.length];
      trocarAba(alvo.id); $('aba-' + alvo.id).focus();
    };
    return b;
  }));
  parar(); // devolve o que os blocos pegaram emprestado antes de refazer as abas
  for (const s of painel.querySelectorAll('.aba')) s.remove();
  for (const a of abas) {
    if (a.tipo === 'apps') {
      const s = el('section', 'aba deck');
      s.id = 'pag-' + a.id; s.hidden = true;
      const cheias = a.camadas.filter((c) => c.botoes.length);
      if (cheias.length) s.append(...montarCamadas(cheias, biblioteca, prepararTecla));
      else s.append(el('p', 'vazia', 'Esta aba está vazia. Adicione apps no editor, no Mac.'));
      painel.append(s);
    }
    else { const s = el('section', `aba pagina pag-${a.blocos ? 'blocos' : a.tipo}`); s.id = 'pag-' + a.id; s.hidden = true; painel.append(s); }
    secao(a).setAttribute('role', 'tabpanel');
    secao(a).setAttribute('aria-labelledby', 'aba-' + a.id);
  }
}
function prepararTecla(t, b) {
  animarToque(t);
  t.addEventListener('click', () => abrir(t, b.id));
}

async function atualizar() {
  if (folhas.mexendo()) return; // não refaz as abas embaixo do dedo
  let r;
  try {
    biblioteca ||= await carregarIcones();
    r = await pedir('/api/deck');
  } catch {
    if (!versao) avisar('Sem conexão com o Mac', false);
    return;
  }
  if (r.status === 401) return sair();
  if (!r.abas) return;
  if (programa && r.programa !== programa) return location.reload(); // o deck foi atualizado no Mac
  programa = r.programa;
  if (r.versao === versao || folhas.mexendo()) return;
  versao = r.versao;
  entrada.hidden = true;
  painel.hidden = false;
  emprestados ||= { abertos: ligarAbertos(biblioteca, sair), tela: ligarTela(sair) };
  modulos ||= { ...criarPaginas({ biblioteca, modulos: emprestados, irPara: (tipo) => trocarAba(abas.find((a) => a.tipo === tipo).id), existe: (tipo) => abas.some((a) => a.tipo === tipo) }) };
  if (!vigiando) { vigiando = true; quandoSair(sair); vigiarTimer(); }
  emprestados.tela.permitir(r.controle);
  abas = r.abas;
  pintarDestaque(r.cor);
  barra.configurar(r.barra);
  montarAbas();
  trocarAba(aba?.id); // continua na mesma aba, se ela ainda existir
  barra.pronta();
}

async function abrir(t, botao) {
  if (t.dataset.estado === 'abrindo') return;
  clearTimeout(t.volta);
  t.dataset.estado = 'abrindo';
  const r = await pedir('/api/abrir', { botao }).catch(() => ({ ok: false, mensagem: 'Sem conexão com o Mac' }));
  if (r.status === 401) return sair();
  t.dataset.estado = r.ok ? 'aberto' : 'erro';
  if (!r.ok) navigator.vibrate?.([40, 60, 40]);
  avisar(r.ok ? r.mensagem : `Erro: ${r.mensagem}`, !!r.ok);
  t.volta = setTimeout(() => delete t.dataset.estado, 1500);
}

/* ---- desligar e finalizar sessão ---- */
const menu = $('menu-energia');
let desarmar = () => {};
function acabar(titulo, texto) { menu.close(); document.querySelector('.detalhe[open]')?.close(); parar(); versao = null; painel.hidden = entrada.hidden = true; $('fim-titulo').textContent = titulo; $('fim-texto').textContent = texto; $('fim').hidden = false; }
let abertura = 0;
$('energia').onclick = async () => {
  const eu = ++abertura, nota = $('menu-nota');
  desarmar(); nota.textContent = '';
  menu.showModal(); menu.focus(); // sem isto, o primeiro botão abre já contornado
  // Resolve a permissão do macOS agora, sem desligar nada, para ela não faltar na hora.
  const demora = setTimeout(() => { if (eu === abertura) nota.textContent = 'Se aparecer um aviso no Mac, clique em Permitir.'; }, 1500);
  const r = await pedir('/api/desligar', { alvo: 'verificar' }).catch(() => ({ mensagem: 'Sem conexão com o Mac' }));
  clearTimeout(demora);
  if (eu !== abertura) return;
  if (r.status === 401) { menu.close(); return sair(); }
  nota.textContent = r.ok ? '' : r.mensagem;
};
$('cancelar').onclick = () => menu.close();
menu.onclick = (e) => { if (e.target === menu) menu.close(); };
$('voltar').onclick = async () => {
  if (await pedir('/api/deck').then(() => true, () => false)) location.reload();
  else avisar('Ainda desligado', false);
};
async function acao(botao, rota, corpo, pronto) {
  botao.disabled = true;
  const r = await pedir(rota, corpo).catch(() => ({ mensagem: 'Sem conexão com o Mac' }));
  botao.disabled = false;
  if (r.ok) return pronto(r);
  if (r.status === 401) { menu.close(); return sair(); }
  menu.close();
  avisar(`Erro: ${r.mensagem}`, false);
}
$('bloquear-mac').onclick = () => acao($('bloquear-mac'), '/api/controles', { acao: 'bloquear' }, (r) => { menu.close(); avisar(r.mensagem); });
$('sair').onclick = () => acao($('sair'), '/api/sair', {}, () => { menu.close(); sair(); });
for (const [id, alvo, titulo, texto] of [
  ['desligar-deck', 'deck', 'DeckPhone desligado', 'Para ligar de novo, rode o iniciar.command no Terminal do Mac.'],
  ['sessao-mac', 'sessao', 'Sessão do Mac finalizada', 'Para usar o deck de novo, entre no Mac e rode o iniciar.command no Terminal.'],
  ['desligar-mac', 'mac', 'O Mac está desligando', 'Se algum app tiver algo não salvo, o Mac pergunta antes de desligar.'],
]) {
  const b = $(id), rotulo = b.querySelector('b'), original = rotulo.textContent;
  b.onclick = () => { // dois toques, para não desligar sem querer
    if (b.classList.contains('confirmar')) { desarmar(); return acao(b, '/api/desligar', { alvo }, () => acabar(titulo, texto)); }
    desarmar();
    b.classList.add('confirmar'); rotulo.textContent = 'Toque de novo para confirmar';
    const volta = setTimeout(() => desarmar(), 4000);
    desarmar = () => { clearTimeout(volta); b.classList.remove('confirmar'); rotulo.textContent = original; desarmar = () => {}; };
  };
}

ligarSenha(atualizar);
atualizar();
// Mudanças feitas no editor aparecem sozinhas no celular.
setInterval(() => { if (!document.hidden && !painel.hidden) atualizar(); }, 8000);
document.addEventListener('visibilitychange', () => {
  if (document.hidden) return parar();
  if (!$('fim').hidden) return;
  atualizar();
  if (modulos) ligar();
});
document.addEventListener('contextmenu', (e) => { if (!e.target.closest('input')) e.preventDefault(); });
document.addEventListener('gesturestart', (e) => e.preventDefault());

const cheia = $('cheia');
const instalado = navigator.standalone || matchMedia('(display-mode: fullscreen), (display-mode: standalone)').matches;
if (document.fullscreenEnabled && !instalado && matchMedia('(pointer: coarse)').matches) {
  cheia.hidden = false;
  cheia.onclick = async () => {
    try {
      await document.documentElement.requestFullscreen({ navigationUI: 'hide' });
      await screen.orientation.lock('landscape');
    } catch { /* nem todo navegador deixa travar a rotação */ }
  };
  document.addEventListener('fullscreenchange', () => { cheia.hidden = !!document.fullscreenElement; });
}
