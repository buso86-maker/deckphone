// Deslizar o dedo para o lado troca de tela, como na Tela de Início do celular: as páginas acompanham o dedo.
const FORA = '#trilho, #puxador, .central, [data-preso], input'; // aqui o dedo já tem outra função

// buscar(passo) devolve a página vizinha já montada, ou nada no fim da fila; desistir(pagina) desmonta; chegar(passo) confirma a troca.
export function ligarFolhear({ painel, atual, buscar, desistir, chegar }) {
  let g = null, fim = 0;
  const mover = (p, x, tempo = 0) => { p.style.transition = tempo ? `transform ${tempo}ms cubic-bezier(.22, .8, .3, 1)` : 'none'; p.style.transform = `translate3d(${x}px, 0, 0)`; };
  const limpar = (p) => { p.style.transition = p.style.transform = ''; };
  function soltarVizinha() {
    if (!g?.vizinha) return;
    limpar(g.vizinha); g.vizinha.hidden = true; desistir(g.vizinha); g.vizinha = null;
  }
  function encerrar() { // volta tudo ao lugar na hora
    if (!g) return;
    clearTimeout(g.relogio);
    if (g.pagina) { limpar(g.pagina); soltarVizinha(); painel.classList.remove('folheando'); }
    g = null;
  }
  function pintar(tempo) {
    mover(g.pagina, g.x, tempo);
    if (g.vizinha) mover(g.vizinha, g.x + g.passo * g.largura, tempo);
  }
  function assentar(vai) {
    const alvo = vai ? -g.passo * g.largura : 0, falta = Math.abs(alvo - g.x) / g.largura;
    const tempo = matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : Math.round(140 + 220 * falta);
    g.pagina.getBoundingClientRect(); // a animação parte de onde o dedo largou
    g.solto = true; g.vai = vai; g.x = alvo; pintar(tempo);
    g.relogio = setTimeout(concluir, tempo + 20);
  }
  function concluir() {
    const { vai, passo, pagina, vizinha } = g;
    if (!vai) return encerrar();
    clearTimeout(g.relogio); g = null;
    limpar(pagina); limpar(vizinha); painel.classList.remove('folheando');
    chegar(passo);
  }

  painel.addEventListener('touchstart', (e) => {
    if (g?.solto) concluir(); // outro toque antes de a página assentar
    if (e.touches.length > 1) { if (g?.pagina) assentar(false); else g = null; return; }
    if (e.target.closest(FORA)) return;
    const t = e.touches[0];
    g = { id: t.identifier, x0: t.clientX, y0: t.clientY, x: 0, passo: 0, rastro: [] };
  }, { passive: true });

  painel.addEventListener('touchmove', (e) => {
    if (!g || g.solto) return;
    const t = [...e.touches].find((d) => d.identifier === g.id);
    if (!t) return;
    if (!g.pagina) {
      const dx = t.clientX - g.x0, dy = t.clientY - g.y0;
      if (Math.hypot(dx, dy) < 10) return;
      if (Math.abs(dx) < Math.abs(dy) * 1.2) { g = null; return; } // é rolagem, não folhear
      g.pagina = atual(); g.largura = innerWidth; g.x0 = t.clientX;
      painel.classList.add('folheando');
      for (const b of painel.querySelectorAll('.tocada')) b.classList.remove('tocada');
    }
    if (e.cancelable) e.preventDefault();
    const andou = t.clientX - g.x0, passo = andou < 0 ? 1 : andou > 0 ? -1 : g.passo;
    if (passo !== g.passo) {
      soltarVizinha(); g.passo = passo; g.vizinha = passo ? buscar(passo) : null;
      if (g.vizinha) { mover(g.vizinha, passo * g.largura); g.vizinha.hidden = false; }
    }
    g.x = g.vizinha ? andou : andou * .28; // no fim da fila, só estica um pouco
    g.rastro.push([e.timeStamp, t.clientX]);
    while (g.rastro.length > 2 && e.timeStamp - g.rastro[0][0] > 90) g.rastro.shift();
    pintar();
  }, { passive: false });

  const largar = (e) => {
    if (!g || g.solto || [...e.touches].some((d) => d.identifier === g.id)) return;
    if (!g.pagina) { g = null; return; }
    fim = Date.now();
    const [a, b] = [g.rastro[0], g.rastro[g.rastro.length - 1]];
    const parado = !b || e.timeStamp - b[0] > 120, ritmo = parado || b[0] === a[0] ? 0 : -(b[1] - a[1]) / (b[0] - a[0]) * g.passo; // px por ms, no sentido da troca
    assentar(e.type === 'touchend' && !!g.vizinha && ritmo > -.25 && (ritmo > .3 || Math.abs(g.x) > g.largura * .33));
  };
  painel.addEventListener('touchend', largar);
  painel.addEventListener('touchcancel', largar);
  // Quem deslizou não quis tocar no botão que estava embaixo do dedo.
  painel.addEventListener('click', (e) => { if (e.isTrusted && Date.now() - fim < 350) { e.stopPropagation(); e.preventDefault(); } }, true);
  return { encerrar, mexendo: () => !!g?.pagina };
}
