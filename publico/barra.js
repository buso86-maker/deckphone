// Barra das abas: um Dock como o do Mac ou uma barra de tarefas como a do Windows. Fica escondida e aparece ao tocar.
const $ = (id) => document.getElementById(id);
const FICA = 5000; // tempo na tela sem ninguém mexer

export function ligarBarra() {
  const trilho = $('trilho'), lista = $('abas'), puxador = $('puxador'), nome = $('barra-nome'), corpo = document.body;
  let esconder = true, estilo = 'mac', aberta = false, relogio, dedo = null, soltou = 0;
  let toque = false, rato = false, depois = FICA; // enquanto houver dedo ou mouse em cima, a barra não some; a contagem só começa quando ele sai
  const segura = () => toque || rato || !!dedo;
  const pecas = () => [...trilho.querySelectorAll('button')];
  const ativa = () => lista.querySelector('[aria-selected=true]');

  function esperar(tempo = FICA) { clearTimeout(relogio); depois = tempo; if (esconder && aberta && !segura()) relogio = setTimeout(() => mostrar(false), tempo); }
  function mostrar(sim, tempo) {
    if (!esconder) sim = true;
    if (!sim && segura()) { depois = 450; return; }
    aberta = sim;
    corpo.classList.toggle('barra-aberta', sim);
    puxador.setAttribute('aria-expanded', sim);
    clearTimeout(relogio);
    if (sim) { ativa()?.scrollIntoView({ block: 'nearest', inline: 'center' }); requestAnimationFrame(() => rotular(ativa())); esperar(tempo); }
    else { crescer(null); if (trilho.contains(document.activeElement)) document.activeElement.blur(); }
  }
  // Balão com o nome, em cima do ícone.
  function rotular(b) {
    nome.textContent = b?.getAttribute('aria-label') || '';
    nome.hidden = !b || (!esconder && !dedo && b === ativa()); // barra fixa: o nome só aparece enquanto a pessoa mexe
    if (nome.hidden) return;
    const r = b.getBoundingClientRect(), t = trilho.getBoundingClientRect(), meio = nome.offsetWidth / 2;
    const x = Math.min(innerWidth - meio - 6, Math.max(meio + 6, r.left + r.width / 2));
    nome.style.left = `${x - t.left}px`;
  }
  // O tamanho dos ícones se ajusta para caberem todos; se nem assim couberem, a lista rola.
  function medir() {
    const n = lista.children.length + 1, vao = estilo === 'mac' ? 8 : 6, sobra = estilo === 'mac' ? 66 : innerWidth > 560 ? 100 : 34, livre = innerWidth - sobra - n * vao;
    const cabe = Math.floor(livre / n), lado = Math.max(44, Math.min(estilo === 'mac' ? 54 : 48, cabe));
    trilho.style.setProperty('--lado', `${lado}px`);
    trilho.classList.toggle('rola', cabe < 44);
    corpo.style.setProperty('--barra', `${lado + (estilo === 'mac' ? 28 : 8)}px`);
    if (aberta) rotular(ativa());
  }
  // Ícones crescem perto do dedo, como no Dock.
  function crescer(x) {
    const l = pecas();
    if (x === null || estilo !== 'mac' || trilho.classList.contains('rola')) { for (const b of l) b.style.removeProperty('--z'); trilho.classList.remove('crescendo'); return; }
    trilho.classList.add('crescendo');
    const lado = parseFloat(trilho.style.getPropertyValue('--lado'));
    l.forEach((b, i) => { const f = Math.max(0, 1 - Math.abs(x - centros[i]) / (lado * 2.6)); b.style.setProperty('--z', (1 + 0.55 * f * f * (3 - 2 * f)).toFixed(3)); });
  }
  let centros = [], acerto;
  const guardarCentros = () => { centros = pecas().map((b) => { const r = b.getBoundingClientRect(); return r.left + r.width / 2; }); };
  const perto = (x) => { let m = 0; centros.forEach((c, i) => { if (Math.abs(c - x) < Math.abs(centros[m] - x)) m = i; }); return pecas()[m]; };

  trilho.addEventListener('pointerdown', (e) => {
    clearTimeout(relogio);
    if (trilho.classList.contains('rola')) return;
    if (!trilho.classList.contains('crescendo')) guardarCentros();
    dedo = { id: e.pointerId, x: e.clientX, arrastou: false };
    if (e.target.closest('button')) rotular(e.target.closest('button'));
  });
  trilho.addEventListener('pointermove', (e) => {
    if (trilho.classList.contains('rola')) return;
    if (!dedo) { // mouse parado em cima, sem apertar
      if (e.pointerType !== 'mouse') return;
      rato = true;
      if (!trilho.classList.contains('crescendo')) guardarCentros();
      crescer(e.clientX); rotular(perto(e.clientX)); return esperar();
    }
    if (e.pointerId !== dedo.id) return;
    if (!dedo.arrastou && Math.abs(e.clientX - dedo.x) < 7) return;
    if (!dedo.arrastou) { dedo.arrastou = true; trilho.setPointerCapture(e.pointerId); }
    const b = perto(e.clientX);
    if (b !== dedo.alvo) { dedo.alvo = b; navigator.vibrate?.(4); }
    crescer(e.clientX); rotular(b);
    clearTimeout(acerto); acerto = setTimeout(() => { if (dedo) rotular(b); }, 90); // depois que o ícone terminou de crescer
  });
  const largar = (e) => {
    const d = dedo; dedo = null;
    if (!d) return esperar();
    crescer(null);
    if (!esconder) setTimeout(() => rotular(ativa()), 700);
    // Arrastar e soltar em cima de um ícone abre a aba; soltar longe da barra desiste.
    if (d.arrastou) { soltou = Date.now(); if (e.type === 'pointerup' && d.alvo && e.clientY > trilho.getBoundingClientRect().top - 50) return d.alvo.click(); rotular(ativa()); }
    esperar();
  };
  trilho.addEventListener('pointerup', largar);
  trilho.addEventListener('pointercancel', largar);
  trilho.addEventListener('pointerleave', (e) => { if (e.pointerType === 'mouse') rato = false; if (!dedo && e.pointerType === 'mouse') { crescer(null); rotular(ativa()); esperar(1500); } });
  lista.addEventListener('scroll', () => { if (aberta) { rotular(ativa()); esperar(); } }, { passive: true });
  trilho.addEventListener('focusin', () => { if (!aberta) mostrar(true); });

  // O toque é acompanhado no próprio elemento tocado: continua valendo mesmo se a lista rolar ou for redesenhada.
  const soltar = (e) => { if (e.touches.length && e.targetTouches.length) return; for (const n of ['touchend', 'touchcancel']) e.target.removeEventListener(n, soltar); toque = false; esperar(depois); };
  for (const z of [trilho, puxador]) z.addEventListener('touchstart', (e) => { toque = true; depois = FICA; clearTimeout(relogio); for (const n of ['touchend', 'touchcancel']) e.target.addEventListener(n, soltar); }, { passive: true });
  trilho.addEventListener('contextmenu', (e) => e.preventDefault()); // toque longo não abre menu

  // Puxador: toque ou arraste para cima.
  puxador.onclick = () => mostrar(!aberta);
  let y0 = null;
  puxador.addEventListener('pointerdown', (e) => { y0 = e.clientY; puxador.setPointerCapture(e.pointerId); });
  puxador.addEventListener('pointermove', (e) => { if (y0 !== null && y0 - e.clientY > 12) { y0 = null; if (!aberta) { mostrar(true); puxador.onclick = null; setTimeout(() => { puxador.onclick = () => mostrar(!aberta); }, 400); } } });
  // Toque num lugar sem botão mostra a barra; com ela aberta, tocar fora esconde.
  $('painel').addEventListener('click', (e) => {
    if (!esconder || Date.now() - soltou < 400 || e.target.closest('#trilho, #puxador, .visor, .central, .abrir-central')) return;
    if (aberta) return mostrar(false);
    if (!e.target.closest('button, a, input, .roda')) mostrar(true);
  });
  // Na aba Acesso, a barra acompanha a central.
  document.addEventListener('central', (e) => mostrar(e.detail, 8000));
  addEventListener('resize', medir);

  return {
    configurar(b) {
      esconder = b?.esconder !== false; estilo = b?.estilo === 'windows' ? 'windows' : 'mac';
      corpo.classList.toggle('barra-windows', estilo === 'windows'); corpo.classList.toggle('barra-mac', estilo === 'mac'); corpo.classList.toggle('barra-fixa', !esconder);
    },
    pronta() { medir(); mostrar(true, 3500); }, // aparece ao abrir, para a pessoa saber que ela existe
    escolheu() { if (aberta) { rotular(ativa()); esperar(450); } },
  };
}
// Hora e data da barra estilo Windows.
export function ligarRelogio() {
  const hora = $('barra-hora'), por = () => { const a = new Date(); hora.replaceChildren(a.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }), document.createElement('br'), a.toLocaleDateString('pt-BR')); };
  por(); setInterval(por, 10000);
}
