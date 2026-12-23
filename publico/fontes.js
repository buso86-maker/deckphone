import { pedir } from '/comum.js';

// De onde vem cada informação e de quanto em quanto tempo buscar. Só busca o que está na tela.
const FONTES = { status: 1000, clima: 60e3, agenda: 60e3, musica: 2000, timer: 2000, ia: 20e3, internet: 3000, controles: 3000, processos: 3000, github: 300e3, dolar: 60e3, cotacoes: 60e3, abertos: 5000,
  'detalhe/cpu': 2500, 'detalhe/nucleos': 2500, 'detalhe/memoria': 3000, 'detalhe/disco': 2500, 'detalhe/bateria': 3000, 'detalhe/rede': 2500, 'detalhe/ligado': 10e3 };
const vivas = {};
let aoSair = () => {};
export const quandoSair = (f) => { aoSair = f; };

async function buscar(nome) {
  const v = vivas[nome];
  clearTimeout(v.relogio);
  const eu = ++v.vez;
  if (!document.hidden && v.ouvintes.size) {
    try {
      const r = await pedir('/api/' + nome + (nome === 'status' && Date.now() - v.em > 5000 ? '?inicio' : ''));
      if (r.status === 401) return aoSair();
      if (eu !== v.vez) return;
      v.valor = r.status === 200 ? r : null; v.em = Date.now();
      for (const f of v.ouvintes) f(v.valor, v.em);
    } catch { /* sem conexão: tenta na próxima */ }
  }
  if (eu === v.vez && v.ouvintes.size) v.relogio = setTimeout(() => buscar(nome), FONTES[nome]);
}
export function assinar(nome, f) {
  const v = vivas[nome] ||= { ouvintes: new Set(), vez: 0, valor: undefined, em: 0 };
  v.ouvintes.add(f);
  if (v.valor !== undefined) f(v.valor, v.em);
  if (v.ouvintes.size === 1 || v.valor === undefined) buscar(nome);
  return () => { v.ouvintes.delete(f); if (!v.ouvintes.size) { clearTimeout(v.relogio); v.vez++; } };
}
export const buscarJa = (nome) => { if (vivas[nome]?.ouvintes.size) buscar(nome); };
export function mostrar(nome, valor) { const v = vivas[nome]; if (!v) return; v.vez++; v.valor = valor; v.em = Date.now(); for (const f of v.ouvintes) f(valor, v.em); clearTimeout(v.relogio); v.relogio = setTimeout(() => buscar(nome), FONTES[nome]); }
document.addEventListener('visibilitychange', () => { if (!document.hidden) for (const n in vivas) buscarJa(n); });
