import { TrendingUp } from 'lucide-react';
import { useMemo, useState } from 'react';
import { formatarData, formatarMoeda } from '../lib/formato';
import { inicioDoHistorico, variacaoDaReceita } from '../lib/historicoPrecos';
import type { Ingrediente, Receita, RegistroPreco } from '../lib/types';
import type { MapaMedidas } from '../lib/unidades';
import { Variacao } from './Variacao';

const PERIODOS = [
  { dias: 30, rotulo: '30 dias' },
  { dias: 90, rotulo: '90 dias' },
  { dias: 180, rotulo: '6 meses' },
  { dias: 365, rotulo: '1 ano' },
];

interface Props {
  receita: Receita;
  ingredientes: Ingrediente[];
  receitas: Receita[];
  historico: RegistroPreco[];
  medidas: MapaMedidas;
}

/** Quanto o custo dos ingredientes da receita mudou num período, com base no histórico de preços. */
export function VariacaoCusto({ receita, ingredientes, receitas, historico, medidas }: Props) {
  const [dias, setDias] = useState(30);
  const data = useMemo(() => new Date(Date.now() - dias * 24 * 60 * 60 * 1000), [dias]);
  const v = useMemo(
    () => variacaoDaReceita(receita, ingredientes, receitas, historico, medidas, data),
    [receita, ingredientes, receitas, historico, medidas, data],
  );
  const inicio = inicioDoHistorico(historico);
  const historicoCurto = inicio !== null && inicio > data;

  return (
    <div className="card">
      <div className="periodos">
        <h2>
          <span className="linha-meta">
            <TrendingUp size={18} /> Variação do custo
          </span>
        </h2>
        <div className="abas" role="group" aria-label="Período">
          {PERIODOS.map((p) => (
            <button
              key={p.dias}
              type="button"
              className={`aba ${dias === p.dias ? 'ativa' : ''}`}
              aria-pressed={dias === p.dias}
              onClick={() => setDias(p.dias)}
            >
              {p.rotulo}
            </button>
          ))}
        </div>
      </div>

      <div className="comparacao">
        <div>
          <span>Ingredientes em {formatarData(data.toISOString())}</span>
          <strong>{formatarMoeda(v.antes)}</strong>
        </div>
        <div>
          <span>Ingredientes hoje</span>
          <strong>{formatarMoeda(v.agora)}</strong>
        </div>
        <div>
          <span>Variação</span>
          <strong>
            <Variacao percentual={v.variacao} />
          </strong>
        </div>
      </div>

      {v.linhas.length > 0 && (
        <div className="tabela-container card-espaco">
          <table className="tabela">
            <thead>
              <tr>
                <th>O que mudou</th>
                <th className="num">Antes</th>
                <th className="num">Hoje</th>
                <th className="num">Variação</th>
              </tr>
            </thead>
            <tbody>
              {v.linhas.map((l) => (
                <tr key={l.item.id ?? l.nome}>
                  <td className="forte">{l.nome}</td>
                  <td className="num">{formatarMoeda(l.antes)}</td>
                  <td className="num">{formatarMoeda(l.agora)}</td>
                  <td className="num">
                    <Variacao percentual={l.antes > 0 ? ((l.agora - l.antes) / l.antes) * 100 : null} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <p className="dica card-espaco">
        Compara apenas o custo dos ingredientes e preparos (sem gastos gerais e margem), com os preços de cada data.
        {historicoCurto && inicio && (
          <>
            {' '}O histórico de preços começa em <strong>{formatarData(inicio.toISOString())}</strong>: para datas
            anteriores, vale o preço mais antigo registrado.
          </>
        )}
      </p>
    </div>
  );
}
