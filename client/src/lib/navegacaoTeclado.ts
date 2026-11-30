/**
 * Navegação pelos formulários só com o teclado:
 *
 *   Enter          → vai para o próximo campo (em vez de salvar)
 *   Shift + Enter  → volta para o campo anterior
 *   Seta →         → próximo campo (num campo de texto, quando o cursor está no fim ou o texto todo selecionado)
 *   Seta ←         → campo anterior (num campo de texto, quando o cursor está no início ou o texto todo selecionado)
 *   Enter numa lista (select) → abre a lista; escolha com as setas e confirme com Enter,
 *                                que já passa para o próximo campo
 *
 * Menu lateral:
 *   Seta ↑ / ↓     → sobe e desce no menu (com o foco no menu ou em lugar nenhum);
 *                    com o foco na tela (depois de clicar nela), rolam a página normalmente
 *   Enter          → abre a tela escolhida e já coloca o cursor no primeiro campo
 *   Seta →         → entra na tela atual sem trocar de tela
 *   Esc, ou ← no primeiro campo → volta para o menu
 *
 * O último passo de cada formulário é o botão de salvar: com ele em foco, Enter salva.
 * Botões marcados com `data-navegavel` (ex.: "Adicionar item") também entram na sequência.
 * Textos longos (textarea) mantêm o Enter para quebrar linha.
 */

type Campo = HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement | HTMLButtonElement;

const TIPOS_IGNORADOS = new Set(['hidden', 'button', 'submit', 'reset', 'file', 'image', 'range', 'color']);

function ehCampo(el: Element | null): el is HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement {
  if (el instanceof HTMLInputElement) return !TIPOS_IGNORADOS.has(el.type);
  return el instanceof HTMLSelectElement || el instanceof HTMLTextAreaElement;
}

function ehBotaoDaSequencia(el: Element): el is HTMLButtonElement {
  return el instanceof HTMLButtonElement && (el.type === 'submit' || el.hasAttribute('data-navegavel'));
}

function visivelEAtivo(el: Campo): boolean {
  return !el.disabled && !(el as HTMLInputElement).readOnly && el.getClientRects().length > 0;
}

/** Os campos que fazem parte do mesmo formulário (ou da mesma linha de tabela em edição). */
function sequencia(el: Campo): Campo[] {
  let candidatos: Element[];
  if (el.form) {
    candidatos = Array.from(el.form.elements);
    // Botões "navegáveis" dentro do <form> que não são do tipo submit
    candidatos = candidatos.concat(Array.from(el.form.querySelectorAll('button[data-navegavel]')));
    candidatos = Array.from(new Set(candidatos)).sort((a, b) =>
      a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1,
    );
  } else {
    const linha = el.closest('tr');
    if (!linha) return [];
    candidatos = Array.from(linha.querySelectorAll('input, select, textarea, button'));
  }
  return candidatos.filter((c): c is Campo => (ehCampo(c) || ehBotaoDaSequencia(c)) && visivelEAtivo(c as Campo));
}

function focar(el: Campo) {
  el.focus();
  // Seleciona o texto para que digitar substitua o valor (e as setas continuem pulando de campo)
  if (el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement) {
    try {
      el.select();
    } catch {
      // tipos de input sem seleção de texto
    }
  }
}

/** Move o foco para o campo seguinte (+1) ou anterior (-1). Retorna false se não havia para onde ir. */
function mover(el: Campo, direcao: 1 | -1): boolean {
  const lista = sequencia(el);
  const i = lista.indexOf(el);
  if (i === -1) return false;
  const destino = lista[i + direcao];
  if (!destino) return false;
  focar(destino);
  return true;
}

/** Num campo de texto, as setas só trocam de campo quando o cursor já está na borda do texto. */
function cursorNaBorda(el: HTMLInputElement | HTMLTextAreaElement, direcao: 1 | -1): boolean {
  let inicio: number | null;
  let fim: number | null;
  try {
    inicio = el.selectionStart;
    fim = el.selectionEnd;
  } catch {
    return true;
  }
  if (inicio === null || fim === null) return true;
  const tamanho = el.value.length;
  if (inicio === 0 && fim === tamanho) return true; // texto todo selecionado (ou campo vazio)
  if (inicio !== fim) return false;
  return direcao === 1 ? fim === tamanho : inicio === 0;
}

// ---------- Menu lateral ----------

function linksDoMenu(): HTMLAnchorElement[] {
  return Array.from(document.querySelectorAll<HTMLAnchorElement>('.sidebar a.nav-link'));
}

/** Foca o item do menu da tela atual (ou o primeiro). */
function focarMenu(): boolean {
  const links = linksDoMenu();
  const atual = links.find((a) => a.classList.contains('active')) ?? links[0];
  atual?.focus();
  return !!atual;
}

function moverNoMenu(el: Element, direcao: 1 | -1): boolean {
  const links = linksDoMenu();
  const i = links.indexOf(el as HTMLAnchorElement);
  if (i === -1) return focarMenu();
  const destino = links[i + direcao];
  destino?.focus();
  return true; // nas pontas do menu, fica onde está
}

/** Entra na tela: primeiro campo do conteúdo (ou o primeiro botão/link, se não houver campos). */
function focarConteudo(): boolean {
  const conteudo = document.querySelector('.conteudo');
  if (!conteudo) return false;
  const todos = Array.from(conteudo.querySelectorAll<Campo | HTMLAnchorElement>('input, select, textarea, button, a[href]')).filter(
    (c) => !(c as HTMLButtonElement).disabled && c.getClientRects().length > 0 && !(c instanceof HTMLInputElement && TIPOS_IGNORADOS.has(c.type)),
  );
  const alvo = todos.find((c) => ehCampo(c)) ?? todos[0];
  if (!alvo) return false;
  if (ehCampo(alvo)) focar(alvo);
  else alvo.focus();
  return true;
}

/**
 * Depois do Enter num item do menu: espera a nova tela aparecer (e os dados carregarem)
 * e coloca o cursor no primeiro campo. Desiste se o usuário já foi para outro lugar.
 */
function entrarNaTela(link: HTMLAnchorElement) {
  const destino = new URL(link.href).pathname;
  const inicio = Date.now();
  const tentar = () => {
    const ativo = document.activeElement;
    if (ativo !== link && ativo !== document.body) return; // a tela já focou um campo, ou o usuário seguiu
    const passou = Date.now() - inicio;
    if (location.pathname === destino && passou >= 50) {
      const conteudo = document.querySelector('.conteudo');
      const campo = Array.from(conteudo?.querySelectorAll<Campo>('input, select, textarea') ?? []).find(
        (c) => ehCampo(c) && visivelEAtivo(c),
      );
      if (campo) return focar(campo);
      // Tela sem campos: quando terminar de carregar, vai para o primeiro botão/link
      if (!conteudo?.querySelector('.carregando') || passou > 3000) return void focarConteudo();
    }
    if (passou < 5000) setTimeout(tentar, 50);
  };
  setTimeout(tentar, 0);
}

// Listas abertas pelo Enter: quando o valor escolhido muda, já passa para o próximo campo
const listasAbertas = new WeakSet<HTMLSelectElement>();

function abrirLista(select: HTMLSelectElement): boolean {
  if (typeof select.showPicker !== 'function') return false;
  try {
    select.showPicker();
    listasAbertas.add(select);
    return true;
  } catch {
    return false;
  }
}

function aoTeclar(e: KeyboardEvent) {
  if (e.defaultPrevented || e.isComposing || e.ctrlKey || e.altKey || e.metaKey) return;
  const el = e.target as Element | null;
  if (!el || el.closest('.modal') || document.querySelector('.modal')) return;

  // Menu lateral: ↑/↓ percorrem o menu. Dentro de campos ↑/↓ têm outro uso, e com o foco
  // na tela (clicou nela, ou está num botão dela) ↑/↓ rolam a página
  if ((e.key === 'ArrowDown' || e.key === 'ArrowUp') && !e.shiftKey && !ehCampo(el) && !el.closest('.conteudo')) {
    if (moverNoMenu(el, e.key === 'ArrowDown' ? 1 : -1)) e.preventDefault();
    return;
  }
  if (el.closest('.sidebar')) {
    // Enter abre a tela normalmente (clique do link) e depois entra nela
    if (e.key === 'Enter' && el instanceof HTMLAnchorElement && el.classList.contains('nav-link')) {
      entrarNaTela(el);
      return;
    }
    if (e.key === 'ArrowRight' && !e.shiftKey && focarConteudo()) e.preventDefault();
    return;
  }
  if (e.key === 'Escape' && el.closest('.conteudo') && focarMenu()) {
    e.preventDefault();
    return;
  }

  const campo = ehCampo(el) ? el : null;
  const botao = el instanceof HTMLButtonElement && ehBotaoDaSequencia(el) ? el : null;
  if (!campo && !botao) return;
  const alvo = (campo ?? botao)!;

  if (e.key === 'Enter') {
    // Em botões o Enter faz o clique normal (salvar, adicionar item...)
    if (!campo) return;
    // Em textos longos, Enter quebra a linha
    if (campo instanceof HTMLTextAreaElement) return;

    if (campo instanceof HTMLSelectElement && !e.shiftKey && !listasAbertas.has(campo)) {
      if (abrirLista(campo)) {
        e.preventDefault();
        return;
      }
    }
    if (campo instanceof HTMLSelectElement) listasAbertas.delete(campo);

    e.preventDefault(); // não envia o formulário
    mover(campo, e.shiftKey ? -1 : 1);
    return;
  }

  if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
    if (e.shiftKey) return; // Shift + seta seleciona texto
    const direcao = e.key === 'ArrowRight' ? 1 : -1;
    if ((campo instanceof HTMLInputElement && campo.type !== 'checkbox' && campo.type !== 'radio') || campo instanceof HTMLTextAreaElement) {
      if (!cursorNaBorda(campo, direcao)) return;
    }
    if (mover(alvo, direcao)) e.preventDefault();
    // ← no primeiro campo volta para o menu
    else if (direcao === -1 && alvo.closest('.conteudo') && focarMenu()) e.preventDefault();
  }
}

function aoMudar(e: Event) {
  const el = e.target;
  if (el instanceof HTMLSelectElement && listasAbertas.has(el)) {
    listasAbertas.delete(el);
    // Espera o React aplicar a escolha (que pode habilitar o próximo campo)
    setTimeout(() => mover(el, 1), 0);
  }
}

function aoSairDoCampo(e: FocusEvent) {
  if (e.target instanceof HTMLSelectElement) listasAbertas.delete(e.target);
}

/** Liga a navegação por teclado na página inteira. Devolve a função que desliga. */
export function ativarNavegacaoTeclado(): () => void {
  document.addEventListener('keydown', aoTeclar);
  document.addEventListener('change', aoMudar);
  document.addEventListener('focusout', aoSairDoCampo);
  return () => {
    document.removeEventListener('keydown', aoTeclar);
    document.removeEventListener('change', aoMudar);
    document.removeEventListener('focusout', aoSairDoCampo);
  };
}
