// Roda antes do site e impede que os pedidos de "Sair do site?" dele cheguem ao Chrome.
window.addEventListener('beforeunload', (e) => e.stopImmediatePropagation(), true);
