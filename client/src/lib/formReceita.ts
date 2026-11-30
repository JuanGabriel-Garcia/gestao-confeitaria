/**
 * Campos do formulário de receita/preparo e as regras para validar e enviar.
 * Funções puras (sem tela), usadas pelo ReceitaFormPage e testadas em formReceita.test.ts.
 */
import { lerDecimal, paraCampo } from './formato';
import type { Catalogo, DadosPreco } from './precificacao';
import type { Categoria, Receita, ReceitaInput, Unidade } from './types';
import { chaveUnidade, lerChaveUnidade, type MapaMedidas } from './unidades';

export interface LinhaForm {
  chave: string;
  /** '' (nada escolhido), 'i<id>' para ingrediente ou 'p<id>' para preparo */
  origem: string;
  quantidade: string;
  /** 'g', 'kg', ... ou 'm<id>' para medida personalizada */
  unidade: string;
}

export const novaLinha = (chave = Math.random().toString(36).slice(2)): LinhaForm => ({
  chave,
  origem: '',
  quantidade: '',
  unidade: 'g',
});

/** Todos os campos do formulário (é o que fica guardado como rascunho). */
export interface FormReceita {
  nome: string;
  categoria: Categoria;
  rendimento: string;
  unidadeRendimento: string;
  unidadePreparo: Unidade;
  modoPreparo: string;
  margemPersonalizada: boolean;
  margem: string;
  linhas: LinhaForm[];
}

export function formVazio(preparo: boolean): FormReceita {
  return {
    nome: '',
    categoria: 'bolo',
    rendimento: preparo ? '' : '1',
    unidadeRendimento: 'unidades',
    unidadePreparo: 'g',
    modoPreparo: '',
    margemPersonalizada: false,
    margem: '',
    linhas: [novaLinha('inicial')],
  };
}

/** Preenche o formulário com uma receita salva (para editar). */
export function formDaReceita(r: Receita): FormReceita {
  const preparo = r.categoria === 'preparo';
  return {
    nome: r.nome,
    categoria: preparo ? 'bolo' : r.categoria,
    rendimento: paraCampo(r.rendimento),
    unidadeRendimento: preparo ? 'unidades' : r.unidade_rendimento,
    unidadePreparo: preparo ? (r.unidade_rendimento as Unidade) : 'g',
    modoPreparo: r.modo_preparo,
    margemPersonalizada: r.margem_lucro !== null,
    margem: paraCampo(r.margem_lucro),
    linhas: r.itens.map((item) => ({
      chave: `item-${item.id}`,
      origem: item.preparo_id !== null ? `p${item.preparo_id}` : `i${item.ingrediente_id}`,
      quantidade: paraCampo(item.quantidade),
      unidade: chaveUnidade(item),
    })),
  };
}

/** Ingrediente ou preparo escolhido numa linha. */
export function lerOrigem(origem: string, catalogo: Catalogo | undefined): (DadosPreco & { nome: string }) | undefined {
  if (!catalogo || !origem) return undefined;
  const id = Number(origem.slice(1));
  return origem.startsWith('p') ? catalogo.preparos.get(id) : catalogo.ingredientes.get(id);
}

/** Linhas que o usuário começou a preencher (linhas totalmente vazias são ignoradas). */
const linhasPreenchidas = (form: FormReceita) => form.linhas.filter((l) => l.origem !== '' || l.quantidade.trim());

/** Mensagem do primeiro problema do formulário, ou null se está tudo certo para salvar. */
export function validarForm(form: FormReceita, preparo: boolean, catalogo: Catalogo | undefined): string | null {
  if (!form.nome.trim()) return preparo ? 'Informe o nome do preparo.' : 'Informe o nome da receita.';
  if (!(lerDecimal(form.rendimento) > 0)) return 'O rendimento deve ser maior que zero.';
  if (!preparo && form.margemPersonalizada && !(lerDecimal(form.margem) >= 0)) return 'Informe uma margem de lucro válida.';
  const preenchidas = linhasPreenchidas(form);
  if (preenchidas.length === 0) return 'Adicione pelo menos um ingrediente.';
  for (const [i, l] of preenchidas.entries()) {
    if (l.origem === '') return `Escolha o ingrediente da linha ${i + 1}.`;
    if (!(lerDecimal(l.quantidade) > 0)) return `Informe a quantidade de "${lerOrigem(l.origem, catalogo)?.nome}".`;
  }
  return null;
}

/** Dados enviados para a API (o formulário já deve ter passado por validarForm). */
export function paraEnvio(form: FormReceita, preparo: boolean, medidas: MapaMedidas): ReceitaInput {
  return {
    nome: form.nome.trim(),
    categoria: preparo ? 'preparo' : form.categoria,
    modo_preparo: form.modoPreparo,
    rendimento: lerDecimal(form.rendimento),
    unidade_rendimento: preparo ? form.unidadePreparo : form.unidadeRendimento.trim() || 'unidades',
    margem_lucro: !preparo && form.margemPersonalizada ? lerDecimal(form.margem) : null,
    itens: linhasPreenchidas(form).map((l) => ({
      ingrediente_id: l.origem.startsWith('i') ? Number(l.origem.slice(1)) : null,
      preparo_id: l.origem.startsWith('p') ? Number(l.origem.slice(1)) : null,
      quantidade: lerDecimal(l.quantidade),
      ...lerChaveUnidade(l.unidade, medidas),
    })),
  };
}
