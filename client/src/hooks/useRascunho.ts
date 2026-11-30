import { useCallback, useEffect, useState } from 'react';

const PREFIXO = 'confeitaria:rascunho:';

function ler<T>(chave: string): T | null {
  try {
    const bruto = localStorage.getItem(PREFIXO + chave);
    return bruto ? (JSON.parse(bruto) as T) : null;
  } catch {
    return null;
  }
}

function gravar(chave: string, valor: unknown) {
  try {
    localStorage.setItem(PREFIXO + chave, JSON.stringify(valor));
  } catch {
    // Armazenamento cheio ou bloqueado: o formulário continua funcionando, só não guarda o rascunho
  }
}

/** Apaga o rascunho guardado (ex.: depois de salvar com sucesso). */
export function apagarRascunho(chave: string) {
  try {
    localStorage.removeItem(PREFIXO + chave);
  } catch {
    // ignorado
  }
}

/**
 * Estado de formulário que é guardado no navegador a cada alteração, para não se perder
 * ao trocar de tela, recarregar a página ou fechar a aba sem querer.
 *
 * `base` são os valores "limpos": os campos vazios (cadastro novo) ou os dados salvos no
 * banco (edição). Use `null` enquanto eles ainda estão carregando.
 * Quando o formulário volta a ficar igual à base, o rascunho é apagado.
 */
export function useRascunho<T>(chave: string, base: T | null) {
  const baseJson = base === null ? null : JSON.stringify(base);
  const [valor, setValor] = useState<T | null>(() => (base === null ? null : (ler<T>(chave) ?? base)));

  // A base chegou depois (dados carregados do banco): usa o rascunho, se houver
  useEffect(() => {
    if (baseJson === null) return;
    setValor((atual) => atual ?? ler<T>(chave) ?? (JSON.parse(baseJson) as T));
  }, [chave, baseJson]);

  // Guarda cada alteração
  useEffect(() => {
    if (valor === null || baseJson === null) return;
    if (JSON.stringify(valor) === baseJson) apagarRascunho(chave);
    else gravar(chave, valor);
  }, [chave, valor, baseJson]);

  /** Volta para a base (campos vazios ou dados do banco) e apaga o rascunho. */
  const descartar = useCallback(() => {
    apagarRascunho(chave);
    if (baseJson !== null) setValor(JSON.parse(baseJson) as T);
  }, [chave, baseJson]);

  const alterado = valor !== null && baseJson !== null && JSON.stringify(valor) !== baseJson;

  return { valor, setValor, alterado, descartar };
}

/**
 * Edição direta numa linha de tabela (o lápis em Medidas e Gastos gerais), guardada no navegador:
 * ao voltar para a tela, a mesma linha continua em edição com o que foi digitado.
 */
export function useEdicaoEmLinha<T>(chave: string, vazio: T) {
  const base = { id: null as number | null, valores: vazio };
  const { valor, setValor } = useRascunho(chave, base);
  const atual = valor ?? base;
  return {
    editandoId: atual.id,
    edicao: atual.valores,
    /** Abre a linha para edição com os valores salvos */
    iniciar: (id: number, valores: T) => setValor({ id, valores }),
    setEdicao: (valores: T) => setValor((v) => ({ id: v?.id ?? null, valores })),
    /** Fecha a edição (salvou ou cancelou) e apaga o rascunho */
    fechar: () => setValor(base),
  };
}
