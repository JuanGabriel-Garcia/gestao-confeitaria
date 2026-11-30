import { CookingPot, Plus, Search } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Alerta, Cabecalho, Carregando, EstadoVazio } from '../components/ui';
import { useCarregar } from '../hooks/useCarregar';
import { carregarDadosDePreco } from '../lib/api';
import { formatarMoeda, formatarMoedaPrecisa, formatarNumero } from '../lib/formato';
import { custoPorUnidadeBase } from '../lib/precificacao';
import { siglaUnidade, unidadeBase } from '../lib/unidades';

export function PreparosPage() {
  const navigate = useNavigate();
  const [busca, setBusca] = useState('');
  const { dados, erro, carregando } = useCarregar(carregarDadosDePreco);

  const linhas = useMemo(() => {
    if (!dados) return [];
    return [...dados.catalogo.preparos.values()]
      .sort((a, b) => a.nome.localeCompare(b.nome))
      .map((preparo) => ({
        preparo,
        custoBase: custoPorUnidadeBase(preparo, dados.medidas),
        usadoEm: dados.receitas.filter((r) => r.itens.some((i) => i.preparo_id === preparo.receita.id)).length,
      }));
  }, [dados]);

  const filtradas = linhas.filter(({ preparo }) => preparo.nome.toLowerCase().includes(busca.trim().toLowerCase()));

  return (
    <>
      <Cabecalho
        titulo="Preparos"
        descricao="Massas, recheios, coberturas e outras bases feitas em fornadas. São usados nas receitas pela quantidade (g, ml...), com custo proporcional."
        acoes={
          <Link to="/preparos/novo" className="btn btn-primario">
            <Plus size={18} /> Novo preparo
          </Link>
        }
      />

      {erro && <Alerta>{erro}</Alerta>}
      {carregando && !dados && <Carregando />}

      {dados && linhas.length === 0 && (
        <EstadoVazio
          icone={<CookingPot size={28} />}
          titulo="Nenhum preparo cadastrado"
          texto="Cadastre massas e recheios feitos em fornadas, com o rendimento de cada fornada, para usá-los em parte nas receitas."
          acao={
            <Link to="/preparos/novo" className="btn btn-primario">
              <Plus size={18} /> Criar preparo
            </Link>
          }
        />
      )}

      {linhas.length > 0 && (
        <div className="card sem-padding">
          <div className="barra-ferramentas">
            <div className="busca">
              <Search size={16} />
              <input placeholder="Buscar preparo..." value={busca} onChange={(e) => setBusca(e.target.value)} />
            </div>
          </div>

          <div className="tabela-container">
            <table className="tabela">
              <thead>
                <tr>
                  <th>Preparo</th>
                  <th className="num">Rendimento</th>
                  <th className="num">Custo da fornada</th>
                  <th className="num">Custo por unidade</th>
                  <th className="num">Usado em</th>
                </tr>
              </thead>
              <tbody>
                {filtradas.map(({ preparo, custoBase, usadoEm }) => (
                  <tr key={preparo.receita.id} className="clicavel" onClick={() => navigate(`/preparos/${preparo.receita.id}`)}>
                    <td className="forte">{preparo.nome}</td>
                    <td className="num">
                      {formatarNumero(preparo.quantidade_padrao)} <span className="muted">{siglaUnidade(preparo.unidade)}</span>
                    </td>
                    <td className="num muted">{formatarMoeda(preparo.preco)}</td>
                    <td className="num destaque">
                      {formatarMoedaPrecisa(custoBase)} <span className="muted">/ {unidadeBase(preparo.unidade)}</span>
                    </td>
                    <td className="num">
                      {usadoEm} <span className="muted">{usadoEm === 1 ? 'receita' : 'receitas'}</span>
                    </td>
                  </tr>
                ))}
                {filtradas.length === 0 && (
                  <tr>
                    <td colSpan={5} className="muted centro">
                      Nenhum preparo encontrado.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </>
  );
}
