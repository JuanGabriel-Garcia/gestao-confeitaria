/**
 * Desliga as sugestões do navegador (o histórico do que já foi digitado em campos parecidos).
 * Num sistema de cadastro elas atrapalham: aparecem nomes de outros ingredientes, valores antigos etc.
 *
 * Em vez de marcar campo por campo, observa a página e coloca autocomplete="off" em todo
 * formulário e campo assim que ele aparece, inclusive nos que forem criados no futuro.
 * As sugestões próprias do sistema (<datalist>, como "fatias", "unidades") continuam funcionando.
 */
const SELETOR = 'form, input, textarea';

function desligar(raiz: Element) {
  const elementos = raiz.matches(SELETOR) ? [raiz] : [];
  elementos.push(...Array.from(raiz.querySelectorAll(SELETOR)));
  for (const el of elementos) {
    if (el.getAttribute('autocomplete') !== 'off') el.setAttribute('autocomplete', 'off');
  }
}

export function desligarSugestoesDoNavegador() {
  desligar(document.body);
  new MutationObserver((mudancas) => {
    for (const mudanca of mudancas) {
      mudanca.addedNodes.forEach((no) => {
        if (no instanceof Element) desligar(no);
      });
    }
  }).observe(document.body, { childList: true, subtree: true });
}
