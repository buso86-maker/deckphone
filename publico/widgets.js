import { desenharIcone } from '/comum.js';

const PONTOS = 60, PASSO = 1000;
const num = (v, casas = 0) => v.toLocaleString('pt-BR', { maximumFractionDigits: casas });
// Velocidade da internet em bits, como nos planos. Entra em bytes por segundo.
export const taxa = (v) => { const b = v * 8; return b < 1e5 ? `${num(b / 1e3)} kb/s` : b < 1e9 ? `${num(b / 1e6, b < 1e7 ? 1 : 0)} Mb/s` : `${num(b / 1e9, 1)} Gb/s`; };
export const nomeConexao = (c) => (!c ? '' : c.tipo === 'cabo' ? 'Cabo' : `Wi-Fi ${c.faixa}`);
const calmo = matchMedia('(prefers-reduced-motion: reduce)');

// Códigos WMO usados pelo Open-Meteo: [até o código, descrição, ícone de dia, ícone de noite]
const TEMPO = [[0, 'Céu limpo', 'sun', 'moon-clear'], [1, 'Poucas nuvens', 'sun-cloudy', 'moon-cloudy'], [2, 'Parcialmente nublado', 'sun-cloudy', 'moon-cloudy'],
  [3, 'Nublado', 'cloudy'], [48, 'Neblina', 'foggy'], [57, 'Garoa', 'drizzle'], [67, 'Chuva', 'rainy'], [77, 'Neve', 'snowy'], [82, 'Pancadas de chuva', 'showers'], [86, 'Neve', 'snowy'], [99, 'Tempestade', 'thunderstorms']];
export function climaNoTexto(c, biblioteca) { // descrição do tempo e ícone já colorido
  const [, texto, dia, noite] = TEMPO.find(([ate]) => c.codigo <= ate) || TEMPO[3];
  const nome = c.dia ? dia : noite || dia, icone = desenharIcone('clima-' + nome, biblioteca);
  icone.setAttribute('aria-label', texto); icone.removeAttribute('aria-hidden'); icone.setAttribute('role', 'img');
  if (nome === 'sun') icone.classList.add('sol'); else if (/^moon/.test(nome)) icone.classList.add('lua'); else if (/^(drizzle|rainy|showers|snowy|thunder)/.test(nome)) icone.classList.add('chuva');
  return [texto, icone];
}
// Cores do sistema no macOS, usadas como no Monitor de Atividade.
const VIVAS = { azul: '10,132,255', vermelho: '255,69,58', verde: '48,209,88', amarelo: '255,214,10', ciano: '100,210,255', neutro: '191,90,242' };
const CALMAS = { vermelho: '250,125,115', amarelo: '238,203,112', neutro: '163,167,179' };
export const COR = { ...VIVAS };
// Os gráficos acompanham a cor de destaque escolhida no editor.
export function pintarDestaque(cor) {
  document.body.dataset.cor = cor || 'colorido';
  if (document.body.dataset.cor === 'colorido') return Object.assign(COR, VIVAS);
  Object.assign(COR, CALMAS);
  COR.azul = COR.verde = COR.ciano = getComputedStyle(document.body).getPropertyValue('--destaque-rgb').trim().split(/\s+/).join(',');
}

// Último minuto de cada medida, dividido por todos os gráficos da tela.
const historia = { cpu: [], sistema: [], memoria: [], desce: [], sobe: [], em: 0, lido: 0 };
export function anotar(d, lido) {
  if (!d || lido === historia.lido || Date.now() - lido > 3000) return;
  if (historia.em && performance.now() - historia.em > 5000) historia.desce = [], historia.sobe = [];
  if (d.historico) for (const k of ['cpu', 'sistema', 'memoria']) historia[k] = d.historico[k].slice();
  const por = (k, v) => { if (v == null) return; historia[k].push(v); if (historia[k].length > PONTOS + 3) historia[k].shift(); };
  por('cpu', d.cpu); por('sistema', d.sistema); por('memoria', d.memoria && d.memoria.usado / d.memoria.total); por('desce', d.rede.desce); por('sobe', d.rede.sobe);
  historia.lido = lido; historia.em = performance.now();
}
// Gráfico que desliza sem parar entre uma leitura e outra. linhas: [medida, cor]; piso: altura mínima da escala.
export class Grafico {
  constructor(canvas, linhas, piso) { this.c = canvas; this.linhas = linhas; this.piso = piso; this.teto = piso || 1; this.quadro = 0; this.par = false; this.animar = this.animar.bind(this); }
  ligar() { this.quadro = requestAnimationFrame(this.animar); }
  parar() { cancelAnimationFrame(this.quadro); }
  animar(agora) {
    this.quadro = requestAnimationFrame(this.animar);
    if ((this.par = !this.par)) return; // metade dos quadros basta e poupa a bateria do celular
    const c = this.c, escala = Math.min(2, devicePixelRatio || 1), l = c.clientWidth, a = c.clientHeight;
    if (!l || !a || l > innerWidth || a > innerHeight) return; // nunca maior que a tela
    if (c.width !== Math.round(l * escala) || c.height !== Math.round(a * escala)) { c.width = Math.round(l * escala); c.height = Math.round(a * escala); }
    if (this.piso) this.teto += (Math.max(this.piso, ...this.linhas.flatMap(([k]) => historia[k])) * 1.1 - this.teto) * (calmo.matches ? 1 : 0.2);
    const g = c.getContext('2d');
    g.setTransform(escala, 0, 0, escala, 0, 0); g.clearRect(0, 0, l, a);
    for (const [k, cor] of this.linhas) this.linha(g, historia[k], cor, l, a, agora);
  }
  linha(g, p, cor, l, a, agora) {
    if (p.length < 2) return;
    const topo = 8, base = a - 4, y = (v) => base - Math.min(1, Math.max(0, v / this.teto)) * (base - topo), passo = l / (PONTOS - 1), fim = l - 12;
    const t = calmo.matches ? 1 : Math.min(1, (agora - historia.em) / PASSO); // 0 = leitura acabou de chegar
    const n = p.length - 1, x = (i) => fim + (i - n + 1 - t) * passo, ponta = p[n - 1] + (p[n] - p[n - 1]) * t; // o último ponto entra aos poucos
    const tracar = () => {
      g.beginPath(); g.moveTo(x(0), y(p[0]));
      for (let i = 1; i < n; i++) g.quadraticCurveTo(x(i - 1), y(p[i - 1]), (x(i - 1) + x(i)) / 2, (y(p[i - 1]) + y(p[i])) / 2);
      g.lineTo(fim, y(ponta));
    };
    tracar(); g.lineTo(fim, a); g.lineTo(x(0), a); g.closePath();
    const cheio = g.createLinearGradient(0, topo, 0, a);
    cheio.addColorStop(0, `rgba(${cor},.5)`); cheio.addColorStop(1, `rgba(${cor},.04)`);
    g.fillStyle = cheio; g.fill();
    tracar(); g.strokeStyle = `rgb(${cor})`; g.lineWidth = 2.2; g.lineJoin = 'round'; g.stroke();
    const pulso = calmo.matches ? 0.5 : (Math.sin(agora / 260) + 1) / 2;
    g.beginPath(); g.arc(fim, y(ponta), 5 + pulso * 4, 0, 7); g.fillStyle = `rgba(${cor},.3)`; g.fill();
    g.beginPath(); g.arc(fim, y(ponta), 3.4, 0, 7); g.fillStyle = `rgb(${cor})`; g.fill();
  }
}
