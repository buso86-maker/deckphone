import { el, pedir, avisar, desenharIcone, letra } from '/comum.js';

// Ícone da biblioteca pelo identificador do app; sem correspondência, usa a inicial.
const ICONES = { 'com.anthropic.claudefordesktop': 'claude', 'com.openai.codex': 'chatgpt', 'com.openai.chat': 'chatgpt', 'com.google.Chrome': 'googlechrome', 'com.operasoftware.OperaGX': 'operagx', 'com.operasoftware.Opera': 'opera',
  'com.apple.Terminal': 'ri-terminal-box-fill', 'com.apple.calculator': 'ri-calculator-fill', 'com.apple.Notes': 'notas', 'com.apple.finder': 'finder', 'com.apple.systempreferences': 'ri-settings-3-fill', 'com.apple.iCal': 'ri-calendar-2-fill', 'com.apple.mail': 'ri-mail-fill',
  'com.apple.Music': 'ri-music-2-fill', 'com.apple.Photos': 'ri-image-fill', 'com.microsoft.VSCode': 'ri-code-s-slash-line', 'com.microsoft.Excel': 'ri-file-excel-2-fill', 'com.microsoft.Word': 'ri-file-text-fill', 'com.microsoft.Powerpoint': 'ri-slideshow-3-fill',
  'com.spotify.client': 'spotify', 'net.whatsapp.WhatsApp': 'whatsapp', 'us.zoom.xos': 'zoom' };

// Ícone de um app aberto, para os resumos pequenos.
export const iconeAberto = (a, biblioteca) => { const id = ICONES[a.id] || Object.keys(biblioteca).find((k) => !k.startsWith('clima-') && biblioteca[k].nome.toLowerCase() === a.nome.toLowerCase()); return id ? desenharIcone(id, biblioteca) : letra(a.nome); };
export function ligarAbertos(biblioteca, sair) {
  const caixa = document.getElementById('abertos');
  const cartoes = new Map(); // pid -> cartão
  let vivo = 0, relogio;
  const recado = (t) => { cartoes.clear(); caixa.replaceChildren(el('p', '', t)); };
  recado('Procurando os apps abertos…');

  async function agir(c, acao) {
    c.classList.add('ocupado');
    const r = await pedir('/api/abertos', { acao, pid: c.pid }).catch(() => ({ mensagem: 'Sem conexão com o Mac' }));
    c.classList.remove('ocupado');
    if (r.status === 401) return sair();
    avisar(r.ok ? r.mensagem : `Erro: ${r.mensagem}`, !!r.ok);
    buscar();
  }
  function criar(a) {
    const c = el('div', 'app vidro-base');
    c.pid = a.pid;
    const nome = el('button', 'app-nome'), texto = el('span', '', a.nome);
    const id = ICONES[a.id] || Object.keys(biblioteca).find((k) => !k.startsWith('clima-') && biblioteca[k].nome.toLowerCase() === a.nome.toLowerCase());
    c.estado = el('small');
    texto.append(c.estado);
    nome.append(id ? desenharIcone(id, biblioteca) : letra(a.nome), texto);
    nome.setAttribute('aria-label', `Mostrar ${a.nome}`);
    nome.onclick = () => agir(c, 'mostrar');
    c.min = el('button', 'botao');
    c.min.onclick = () => agir(c, c.oculto ? 'mostrar' : 'minimizar');
    c.fechar = el('button', 'botao', 'Fechar');
    let volta;
    c.fechar.onclick = () => { // dois toques, para não fechar nada sem querer
      clearTimeout(volta);
      const certeza = c.fechar.classList.toggle('confirmar');
      c.fechar.textContent = certeza ? 'Confirmar' : 'Fechar';
      if (!certeza) return agir(c, 'fechar');
      volta = setTimeout(() => { c.fechar.classList.remove('confirmar'); c.fechar.textContent = 'Fechar'; }, 3000);
    };
    c.append(nome, c.min, c.fechar);
    return c;
  }
  function pintar(apps) {
    if (!apps.length) return recado('Nenhum app aberto.');
    const vivos = new Set(apps.map((a) => a.pid));
    for (const pid of cartoes.keys()) if (!vivos.has(pid)) cartoes.delete(pid);
    const ordem = apps.map((a) => {
      let c = cartoes.get(a.pid);
      if (!c) cartoes.set(a.pid, c = criar(a));
      c.oculto = a.oculto;
      c.classList.toggle('oculto', a.oculto);
      c.estado.textContent = a.motivo || (a.oculto ? 'Minimizado' : a.ativo ? 'Em uso agora' : 'Aberto');
      c.min.textContent = a.oculto ? 'Mostrar' : 'Minimizar';
      c.fechar.hidden = !a.fecha;
      return c;
    });
    if (ordem.length !== caixa.childElementCount || ordem.some((c, i) => caixa.children[i] !== c)) caixa.replaceChildren(...ordem);
  }
  async function buscar() {
    const eu = vivo;
    const r = await pedir('/api/abertos').catch(() => ({ mensagem: 'Sem conexão com o Mac' }));
    if (eu !== vivo) return;
    if (r.status === 401) return sair();
    if (r.apps) pintar(r.apps); else recado(r.mensagem);
  }
  return {
    ligar() {
      const eu = ++vivo;
      clearTimeout(relogio);
      (async function passo() {
        await buscar();
        if (eu === vivo) relogio = setTimeout(passo, 2500);
      })();
    },
    parar() { vivo++; clearTimeout(relogio); },
  };
}
