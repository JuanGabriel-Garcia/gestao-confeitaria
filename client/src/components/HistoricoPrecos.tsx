import { History } from 'lucide-react';
import { formatarData, formatarMoeda, formatarMoedaPrecisa } from '../lib/formato';
import { variacaoPercentual } from '../lib/historicoPrecos';
import type { RegistroPreco } from '../lib/types';
import { formatarQuantidade, unidadeBase, type MapaMedidas } from '../lib/unidades';
import { Variacao } from './Variacao';

/** Tabela com todos os preços já registrados de um ingrediente (mais recente primeiro). */
export function HistoricoPrecos({ registros, medidas }: { registros: RegistroPreco[]; medidas: MapaMedidas }) {
  return (
    <div className="card sem-padding estreito card-espaco">
      <h2 className="card-titulo">
        <span className="linha-meta">
          <History size={18} /> Histórico de preços
        </span>
      </h2>
      <div className="tabela-container">
        <table className="tabela">
          <thead>
            <tr>
              <th>Data</th>
              <th className="num">Preço pago</th>
              <th className="num">Custo unitário</th>
              <th className="num">Variação</th>
            </tr>
          </thead>
          <tbody>
            {registros.map((r, i) => {
              const anterior = registros[i + 1];
              return (
                <tr key={r.id}>
                  <td>{formatarData(r.registrado_em)}</td>
                  <td className="num">
                    {formatarMoeda(r.preco)} <span className="muted">/ {formatarQuantidade(r.quantidade_padrao, r, medidas)}</span>
                  </td>
                  <td className="num">
                    {formatarMoedaPrecisa(r.custo_base)} <span className="muted">/ {unidadeBase(r.unidade)}</span>
                  </td>
                  <td className="num">
                    {anterior ? (
                      <Variacao percentual={variacaoPercentual(anterior.custo_base, r.custo_base)} />
                    ) : (
                      <span className="muted">primeiro registro</span>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
