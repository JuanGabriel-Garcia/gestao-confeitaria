import { formatarMoeda, formatarMoedaPrecisa, formatarNumero } from '../lib/formato';
import type { Unidade } from '../lib/types';
import { siglaUnidade, UNIDADES, unidadeBase } from '../lib/unidades';

interface Props {
  custo: number;
  rendimento: number;
  unidade: Unidade;
}

/** Resumo de custo de um preparo (massa, recheio...): sem margem e sem gastos gerais. */
export function ResumoPreparo({ custo, rendimento, unidade }: Props) {
  const base = unidadeBase(unidade);
  const quantidadeBase = rendimento * UNIDADES[unidade].fator;
  const custoPorBase = quantidadeBase > 0 ? custo / quantidadeBase : 0;

  return (
    <div className="card resumo">
      <h2>Custo do preparo</h2>

      <dl className="linhas">
        <div className="total">
          <dt>Ingredientes</dt>
          <dd>{formatarMoeda(custo)}</dd>
        </div>
      </dl>

      <div className="preco-final">
        <span>Custo por {base}</span>
        <strong>{formatarMoedaPrecisa(custoPorBase)}</strong>
      </div>

      {base !== 'un' && (
        <div className="preco-unidade">
          <div>
            <span>Custo por {base === 'g' ? 'kg' : 'litro'}</span>
            <strong>{formatarMoeda(custoPorBase * 1000)}</strong>
          </div>
          <div>
            <span>Custo por 100 {base}</span>
            <strong className="muted">{formatarMoeda(custoPorBase * 100)}</strong>
          </div>
        </div>
      )}
      <p className="dica">
        {rendimento > 0 && `Rende ${formatarNumero(rendimento, 3)} ${siglaUnidade(unidade)}. `}Preparos não têm margem nem gastos gerais: o custo entra nas
        receitas que os usam, onde a margem é aplicada.
      </p>
    </div>
  );
}
