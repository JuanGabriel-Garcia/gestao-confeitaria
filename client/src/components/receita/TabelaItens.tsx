import { Plus, Trash2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import { formatarMoeda, formatarMoedaPrecisa, lerDecimal } from '../../lib/formato';
import { lerOrigem, novaLinha, type LinhaForm } from '../../lib/formReceita';
import { custoItem, custoPorUnidadeBase, type Catalogo, type PreparoCusto } from '../../lib/precificacao';
import type { Ingrediente, Medida } from '../../lib/types';
import {
  chaveUnidade,
  formatarQuantidade,
  lerChaveUnidade,
  opcoesUnidade,
  unidadeBase,
  unidadeSugerida,
  type MapaMedidas,
} from '../../lib/unidades';

interface Props {
  linhas: LinhaForm[];
  setLinhas: (fn: (atual: LinhaForm[]) => LinhaForm[]) => void;
  catalogo: Catalogo;
  ingredientes: Ingrediente[];
  /** Preparos que podem entrar (vazio num preparo: preparo não usa outro preparo) */
  preparos: PreparoCusto[];
  listaMedidas: Medida[];
  medidas: MapaMedidas;
  preparo: boolean;
}

/** Card com as linhas de ingredientes e preparos da receita, e o custo de cada uma. */
export function TabelaItens({ linhas, setLinhas, catalogo, ingredientes, preparos, listaMedidas, medidas, preparo }: Props) {
  // Linha recém-adicionada que deve receber o foco (para seguir só no teclado)
  const [focarLinha, setFocarLinha] = useState<string | null>(null);
  useEffect(() => {
    if (!focarLinha) return;
    document.querySelector<HTMLSelectElement>(`tr[data-linha="${focarLinha}"] select`)?.focus();
    setFocarLinha(null);
  }, [focarLinha]);

  function alterarLinha(chave: string, mudanca: Partial<LinhaForm>) {
    setLinhas((atual) => atual.map((l) => (l.chave === chave ? { ...l, ...mudanca } : l)));
  }

  function escolherOrigem(chave: string, valor: string) {
    const origem = lerOrigem(valor, catalogo);
    if (!origem) return alterarLinha(chave, { origem: '' });
    alterarLinha(chave, { origem: valor, unidade: chaveUnidade(unidadeSugerida(origem)) });
  }

  function adicionar() {
    const linha = novaLinha();
    setLinhas((atual) => [...atual, linha]);
    setFocarLinha(linha.chave);
  }

  const usados = new Set(linhas.map((l) => l.origem));
  const totalOpcoes = ingredientes.length + preparos.length;

  return (
    <div className="card sem-padding">
      <h2 className="card-titulo">{preparo ? 'Ingredientes' : 'Ingredientes e preparos'}</h2>
      <div className="tabela-container">
        <table className="tabela tabela-form">
          <thead>
            <tr>
              <th>{preparo ? 'Ingrediente' : 'Ingrediente ou preparo'}</th>
              <th style={{ width: 130 }}>Quantidade</th>
              <th style={{ width: 170 }}>Medida</th>
              <th className="num" style={{ width: 110 }}>
                Custo
              </th>
              <th style={{ width: 48 }} />
            </tr>
          </thead>
          <tbody>
            {linhas.map((linha) => {
              const origem = lerOrigem(linha.origem, catalogo);
              const qtd = lerDecimal(linha.quantidade);
              const ref = lerChaveUnidade(linha.unidade, medidas);
              // Cada ingrediente/preparo só pode aparecer em uma linha
              const ocupado = (chave: string) => usados.has(chave) && chave !== linha.origem;
              return (
                <tr key={linha.chave} data-linha={linha.chave}>
                  <td>
                    <select
                      value={linha.origem}
                      onChange={(e) => escolherOrigem(linha.chave, e.target.value)}
                      aria-label="Ingrediente ou preparo"
                    >
                      <option value="">Selecione...</option>
                      {preparos.length > 0 && (
                        <optgroup label="Preparos (massas, recheios...)">
                          {preparos.map((p) => (
                            <option key={p.receita.id} value={`p${p.receita.id}`} disabled={ocupado(`p${p.receita.id}`)}>
                              {p.nome} ({formatarMoedaPrecisa(custoPorUnidadeBase(p, medidas))} / {unidadeBase(p.unidade)})
                            </option>
                          ))}
                        </optgroup>
                      )}
                      <optgroup label="Ingredientes">
                        {ingredientes.map((i) => (
                          <option key={i.id} value={`i${i.id}`} disabled={ocupado(`i${i.id}`)}>
                            {i.nome} ({formatarMoeda(i.preco)} / {formatarQuantidade(i.quantidade_padrao, i, medidas)})
                          </option>
                        ))}
                      </optgroup>
                    </select>
                  </td>
                  <td>
                    <input
                      inputMode="decimal"
                      placeholder="0"
                      value={linha.quantidade}
                      onChange={(e) => alterarLinha(linha.chave, { quantidade: e.target.value })}
                      aria-label="Quantidade"
                    />
                  </td>
                  <td>
                    <select
                      value={linha.unidade}
                      onChange={(e) => alterarLinha(linha.chave, { unidade: e.target.value })}
                      disabled={!origem}
                      aria-label="Unidade"
                    >
                      {(origem
                        ? opcoesUnidade(listaMedidas, origem.unidade)
                        : [{ chave: linha.unidade, rotulo: linha.unidade }]
                      ).map((o) => (
                        <option key={o.chave} value={o.chave}>
                          {o.rotulo}
                        </option>
                      ))}
                    </select>
                  </td>
                  <td className="num">{origem && qtd > 0 ? formatarMoeda(custoItem(origem, qtd, ref, medidas)) : '-'}</td>
                  <td>
                    <button
                      type="button"
                      className="btn-icone perigo"
                      title="Remover"
                      onClick={() => setLinhas((atual) => atual.filter((l) => l.chave !== linha.chave))}
                    >
                      <Trash2 size={16} />
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <div className="card-rodape">
        <button
          type="button"
          className="btn btn-secundario"
          data-navegavel
          onClick={adicionar}
          disabled={ingredientes.length === 0 || linhas.length >= totalOpcoes}
        >
          <Plus size={18} /> Adicionar {preparo ? 'ingrediente' : 'item'}
        </button>
      </div>
    </div>
  );
}
