import { ArrowDownRight, ArrowUpRight } from 'lucide-react';
import { formatarData, formatarNumero } from '../lib/formato';
import { variacaoPercentual } from '../lib/historicoPrecos';
import { custoPorUnidadeBase } from '../lib/precificacao';
import type { Ingrediente } from '../lib/types';
import type { MapaMedidas } from '../lib/unidades';

/** "+12,5%" em vermelho (custo subiu) ou "−8%" em verde (custo caiu). */
export function Variacao({ percentual }: { percentual: number | null }) {
  if (percentual === null || Math.abs(percentual) < 0.05) return <span className="muted">sem variação</span>;
  const subiu = percentual > 0;
  const Icone = subiu ? ArrowUpRight : ArrowDownRight;
  return (
    <span className={`variacao ${subiu ? 'subiu' : 'caiu'}`}>
      <Icone size={14} />
      {subiu ? '+' : '−'}
      {formatarNumero(Math.abs(percentual), 1)}%
    </span>
  );
}

/** Coluna "Último reajuste" da lista de ingredientes. */
export function UltimoReajuste({ ingrediente, medidas }: { ingrediente: Ingrediente; medidas: MapaMedidas }) {
  if (!ingrediente.preco_alterado_em) return <span className="muted">-</span>;
  const data = formatarData(ingrediente.preco_alterado_em);
  if (ingrediente.custo_base_anterior === null) return <span className="muted">{data} (cadastro)</span>;
  const percentual = variacaoPercentual(ingrediente.custo_base_anterior, custoPorUnidadeBase(ingrediente, medidas));
  return (
    <span className="linha-meta">
      <Variacao percentual={percentual} />
      <span className="muted">{data}</span>
    </span>
  );
}
