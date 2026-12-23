import { el, pedir, avisar } from '/comum.js';

const $ = (id) => document.getElementById(id);

export function ligarTela(sair) {
  const visor = $('visor'), img = $('tela'), aviso = $('visor-aviso');
  let vivo = 0, relogio, monitor = 0, permitido = false, controlando = false, endereco;
  let z = 1, px = 0, py = 0; // ampliação e deslocamento

  /* ---- imagem ---- */
  const longe = location.hostname.startsWith('100.'); // pelo Tailscale: menos quadros e menos dados
  async function quadro(eu) {
    let espera = longe ? 1200 : 250;
    try {
      const r = await fetch(`/api/tela?d=${monitor}${longe ? (z > 1.4 ? '' : '&leve') : z > 1.4 ? '&nitida' : ''}`);
      if (eu !== vivo) return;
      if (r.status === 401) return sair();
      if (r.ok) {
        const novo = URL.createObjectURL(await r.blob());
        const pronta = new Image();
        pronta.src = novo;
        await pronta.decode();
        if (eu !== vivo) return URL.revokeObjectURL(novo);
        img.src = novo;
        img.hidden = false;
        if (endereco) { const velho = endereco; setTimeout(() => URL.revokeObjectURL(velho), 1000); }
        endereco = novo;
        aviso.textContent = '';
        $('cmd-tela').hidden = Number(r.headers.get('X-Telas')) < 2;
      } else {
        const { mensagem } = await r.json();
        if (r.status === 404 && monitor) { monitor = 0; nomearTela(); }
        aviso.textContent = mensagem;
        espera = 2500;
      }
    } catch { if (eu !== vivo) return; aviso.textContent = 'Sem conexão com o Mac. Tentando de novo.'; espera = 2000; }
    if (eu === vivo) relogio = setTimeout(() => quadro(eu), espera);
  }
  const nomearTela = () => { $('cmd-tela').querySelector('span').textContent = `Tela ${monitor + 1}`; };

  /* ---- ampliar e arrastar ---- */
  const prender = () => visor.toggleAttribute('data-preso', controlando || z > 1.05); // aí o dedo mexe na tela do Mac, em vez de folhear as abas
  function aplicar() {
    const l = visor.clientWidth, a = visor.clientHeight;
    z = Math.min(6, Math.max(1, z));
    px = Math.min(0, Math.max(l - l * z, px));
    py = Math.min(0, Math.max(a - a * z, py));
    prender();
    img.style.transform = `translate(${px}px, ${py}px) scale(${z})`;
    $('cmd-zoom').querySelector('span').textContent = z > 1.05 ? 'Ver tudo' : 'Ampliar';
  }
  function ampliar(novo, cx, cy) {
    novo = Math.min(6, Math.max(1, novo));
    px = cx - (cx - px) * novo / z; py = cy - (cy - py) * novo / z; z = novo;
    aplicar();
  }
  // Ponto tocado -> fração da tela do Mac (a imagem fica centralizada dentro do visor).
  function fracao(cx, cy) {
    const l = visor.clientWidth, a = visor.clientHeight, e = Math.min(l / img.naturalWidth, a / img.naturalHeight);
    const x = ((cx - px) / z - (l - img.naturalWidth * e) / 2) / (img.naturalWidth * e);
    const y = ((cy - py) / z - (a - img.naturalHeight * e) / 2) / (img.naturalHeight * e);
    return x >= 0 && x <= 1 && y >= 0 && y <= 1 ? { x, y } : null;
  }
  const local = (e) => { const c = visor.getBoundingClientRect(); return { x: e.clientX - c.left, y: e.clientY - c.top }; };

  /* ---- mouse ---- */
  let ultimo = { x: 0.5, y: 0.5 }, esperaToque, fila = Promise.resolve();
  function mouse(acao, ponto) {
    ultimo = ponto;
    const tela = monitor;
    fila = fila.then(async () => {
      const r = await pedir('/api/mouse', { acao, tela, ...ponto }).catch(() => ({ mensagem: 'Sem conexão com o Mac' }));
      if (r.status === 401) return sair();
      if (!r.ok) avisar(`Erro: ${r.mensagem}`, false);
    });
  }
  // Central: abre ao tocar na tela (quando não está controlando) ou pelo botão do canto.
  const central = $('central');
  let fechaSozinha;
  function mostrarCentral(sim) {
    clearTimeout(fechaSozinha);
    if (central.hidden === sim) document.dispatchEvent(new CustomEvent('central', { detail: sim })); // a barra das abas aparece e some junto
    central.hidden = !sim; $('abrir-central').hidden = sim;
    $('abrir-central').setAttribute('aria-expanded', sim);
    if (sim) fechaSozinha = setTimeout(() => mostrarCentral(false), 8000);
  }
  function tocar(p, direito) {
    if (!controlando) { if (!direito) mostrarCentral(central.hidden); return; }
    if (!central.hidden) return mostrarCentral(false);
    const ponto = !img.hidden && fracao(p.x, p.y);
    if (!ponto) return;
    const marca = el('i', 'toque');
    marca.style.left = `${p.x}px`; marca.style.top = `${p.y}px`;
    visor.append(marca);
    setTimeout(() => marca.remove(), 500);
    navigator.vibrate?.(direito ? [10, 40, 10] : 10);
    if (direito) return mouse('direito', ponto);
    if (esperaToque) { clearTimeout(esperaToque); esperaToque = null; return mouse('duplo', ponto); }
    esperaToque = setTimeout(() => { esperaToque = null; mouse('clique', ponto); }, 260);
  }

  const dedos = new Map();
  let andou = false, longo;
  visor.addEventListener('pointerdown', (e) => {
    visor.setPointerCapture(e.pointerId);
    const p = local(e);
    if (!dedos.size) { andou = false; longo = setTimeout(() => { if (!andou) { andou = true; tocar(p, true); } }, 550); }
    dedos.set(e.pointerId, { ...p, x0: p.x, y0: p.y });
    if (dedos.size > 1) { andou = true; clearTimeout(longo); }
  });
  visor.addEventListener('pointermove', (e) => {
    const d = dedos.get(e.pointerId);
    if (!d) return;
    const p = local(e);
    if (dedos.size === 2) {
      const outro = [...dedos].find(([id]) => id !== e.pointerId)[1];
      const antes = Math.hypot(d.x - outro.x, d.y - outro.y), depois = Math.hypot(p.x - outro.x, p.y - outro.y);
      px += (p.x - d.x) / 2; py += (p.y - d.y) / 2;
      if (antes > 10) ampliar(z * depois / antes, (p.x + outro.x) / 2, (p.y + outro.y) / 2);
    } else if (andou || Math.hypot(p.x - d.x0, p.y - d.y0) > 9) {
      andou = true; clearTimeout(longo);
      px += p.x - d.x; py += p.y - d.y; aplicar();
    } else return;
    d.x = p.x; d.y = p.y;
  });
  const soltar = (e) => {
    if (!dedos.delete(e.pointerId)) return;
    clearTimeout(longo);
    if (e.type === 'pointerup' && !andou && !dedos.size) tocar(local(e), false);
  };
  visor.addEventListener('pointerup', soltar);
  visor.addEventListener('pointercancel', soltar);
  addEventListener('resize', () => { if (!$('acesso').hidden) aplicar(); });

  /* ---- comandos ---- */
  function controlar(sim) {
    controlando = sim; prender();
    visor.classList.toggle('controlando', sim);
    $('acesso').classList.toggle('controlando', sim);
    $('cmd-controle').setAttribute('aria-pressed', sim);
    $('cmd-controle').querySelector('span').textContent = sim ? 'Controlando' : 'Controlar';
    $('cmd-subir').hidden = $('cmd-descer').hidden = !sim;
  }
  for (const id of ['cmd-tela', 'cmd-zoom', 'cmd-controle', 'cmd-subir', 'cmd-descer']) $(id).addEventListener('click', () => { navigator.vibrate?.(8); if (!central.hidden) mostrarCentral(true); });
  $('cmd-fechar').onclick = () => mostrarCentral(false);
  $('abrir-central').onclick = () => mostrarCentral(true);
  $('cmd-tela').onclick = () => {
    monitor = monitor ? 0 : 1;
    z = 1; aplicar(); nomearTela();
    img.hidden = true; aviso.textContent = 'Carregando a tela…';
  };
  $('cmd-zoom').onclick = () => ampliar(z > 1.05 ? 1 : 2.5, visor.clientWidth / 2, visor.clientHeight / 2);
  $('cmd-controle').onclick = () => {
    if (!permitido) return avisar('Ligue o controle no editor, no Mac', false);
    controlar(!controlando);
    if (controlando) { avisar('Toque para clicar. Segure para o botão direito.'); mostrarCentral(false); }
  };
  $('cmd-subir').onclick = () => mouse('subir', ultimo);
  $('cmd-descer').onclick = () => mouse('descer', ultimo);

  return {
    permitir(sim) { permitido = !!sim; if (!permitido) controlar(false); },
    ligar() { const eu = ++vivo; clearTimeout(relogio); aplicar(); quadro(eu); },
    parar() { vivo++; clearTimeout(relogio); clearTimeout(longo); dedos.clear(); mostrarCentral(false); },
  };
}
