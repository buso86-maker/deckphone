// Clicar no ícone liga ou desliga a extensão para o site da aba atual. Ela não lê nem envia nada.
const idDe = (padrao) => 'site:' + padrao;
function padraoDe(url) {
  try {
    const u = new URL(url);
    return /^https?:$/.test(u.protocol) ? `${u.protocol}//${u.hostname}/*` : null;
  } catch { return null; }
}
const registrado = async (padrao) => (await chrome.scripting.getRegisteredContentScripts({ ids: [idDe(padrao)] })).length > 0;

async function ligar(padrao) {
  await chrome.scripting.registerContentScripts([{ id: idDe(padrao), matches: [padrao], js: ['sem-aviso.js'], runAt: 'document_start', allFrames: true, persistAcrossSessions: true }]);
}
async function desligar(padrao) {
  await chrome.scripting.unregisterContentScripts({ ids: [idDe(padrao)] });
  await chrome.permissions.remove({ origins: [padrao] });
}
async function pintar(aba) {
  const padrao = padraoDe(aba.url);
  const sim = !!padrao && await registrado(padrao);
  await chrome.action.setBadgeBackgroundColor({ tabId: aba.id, color: '#1a73e8' });
  await chrome.action.setBadgeText({ tabId: aba.id, text: sim ? 'SIM' : '' });
  await chrome.action.setTitle({ tabId: aba.id, title: sim ? 'Ligado neste site. Clique para desligar' : 'Sair sem aviso: clique para ligar neste site' });
}

chrome.action.onClicked.addListener((aba) => {
  const padrao = padraoDe(aba.url);
  if (!padrao) return;
  // O pedido de permissão precisa vir direto do clique. Se já foi dada, o Chrome não pergunta de novo.
  chrome.permissions.request({ origins: [padrao] }).then(async (deu) => {
    if (!deu) return;
    if (await registrado(padrao)) await desligar(padrao); else await ligar(padrao);
    await pintar(aba);
  });
});
chrome.tabs.onUpdated.addListener((id, mudou, aba) => { if (mudou.status === 'complete' && aba.url) pintar(aba).catch(() => {}); });
