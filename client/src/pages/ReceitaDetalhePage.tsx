import { ArrowLeft, Pencil, Trash2 } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ResumoPreco } from '../components/ResumoPreco';
import { ResumoPreparo } from '../components/ResumoPreparo';
import { VariacaoCusto } from '../components/VariacaoCusto';
import { useConfirmar } from '../components/Confirmacao';
import { Alerta, BadgeCategoria, Cabecalho, Carregando } from '../components/ui';
import { useCarregar } from '../hooks/useCarregar';
import { api, carregarDadosDePreco } from '../lib/api';
import { formatarMoeda, formatarNumero } from '../lib/formato';
import { custoItem, origemDoItem, precificarReceita } from '../lib/precificacao';
import type { Unidade } from '../lib/types';
import { formatarQuantidade, siglaUnidade } from '../lib/unidades';

export function ReceitaDetalhePage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [erroAcao, setErroAcao] = useState<string | null>(null);
  const confirmar = useConfirmar();

  const { dados, erro, carregando } = useCarregar(async () => {
    const [receita, base, historico] = await Promise.all([
      api.receitas.obter(Number(id)),
      carregarDadosDePreco(),
      api.ingredientes.historico(),
    ]);
    return { receita, ...base, historico };
  }, [id]);

  const preco = useMemo(() => {
    if (!dados) return null;
    return precificarReceita(dados.receita, dados.catalogo, dados.gastos, dados.configuracoes.margem_lucro);
  }, [dados]);

  if (carregando && !dados) return <Carregando />;
  if (erro || !dados || !preco) return <Alerta>{erro ?? 'Receita não encontrada.'}</Alerta>;

  const { receita, catalogo, medidas } = dados;
  const preparo = receita.categoria === 'preparo';
  const caminhoBase = preparo ? '/preparos' : '/receitas';
  // Receitas que usam este preparo
  const usadoEm = preparo ? dados.receitas.filter((r) => r.itens.some((i) => i.preparo_id === receita.id)) : [];

  async function excluir() {
    const ok = await confirmar({
      titulo: preparo ? 'Excluir preparo?' : 'Excluir receita?',
      mensagem: (
        <>
          {preparo ? 'O preparo' : 'A receita'} <strong>{receita.nome}</strong> e a lista de ingredientes{' '}
          {preparo ? 'dele serão removidos' : 'dela serão removidas'}. Esta ação não pode ser desfeita.
        </>
      ),
    });
    if (!ok) return;
    try {
      await api.receitas.excluir(receita.id);
      navigate(caminhoBase);
    } catch (e) {
      setErroAcao((e as Error).message);
    }
  }

  return (
    <>
      <Cabecalho
        titulo={receita.nome}
        descricao={
          <span className="linha-meta">
            <BadgeCategoria categoria={receita.categoria} />
            Rende {formatarNumero(receita.rendimento, 2)}{' '}
            {preparo ? siglaUnidade(receita.unidade_rendimento) : receita.unidade_rendimento}
            {receita.margem_lucro !== null && <span className="muted">· margem personalizada</span>}
          </span>
        }
        acoes={
          <>
            <Link to={caminhoBase} className="btn btn-secundario">
              <ArrowLeft size={18} /> Voltar
            </Link>
            <Link to={`${caminhoBase}/${receita.id}/editar`} className="btn btn-secundario">
              <Pencil size={18} /> Editar
            </Link>
            <button className="btn btn-perigo" onClick={excluir}>
              <Trash2 size={18} /> Excluir
            </button>
          </>
        }
      />
      {erroAcao && <Alerta>{erroAcao}</Alerta>}

      <div className="layout-receita">
        <div className="coluna">
          <div className="card sem-padding">
            <h2 className="card-titulo">{preparo ? 'Ingredientes' : 'Ingredientes e preparos'}</h2>
            <div className="tabela-container">
              <table className="tabela">
                <thead>
                  <tr>
                    <th>Item</th>
                    <th className="num">Quantidade</th>
                    <th className="num">Custo</th>
                  </tr>
                </thead>
                <tbody>
                  {receita.itens.map((item) => {
                    const origem = origemDoItem(item, catalogo);
                    return (
                      <tr key={item.id}>
                        <td className="forte">
                          {item.preparo_id !== null ? (
                            <span className="linha-meta">
                              <Link to={`/preparos/${item.preparo_id}`}>{origem?.nome ?? 'Preparo removido'}</Link>
                              <BadgeCategoria categoria="preparo" />
                            </span>
                          ) : (
                            (origem?.nome ?? 'Ingrediente removido')
                          )}
                        </td>
                        <td className="num">{formatarQuantidade(item.quantidade, item, medidas)}</td>
                        <td className="num">{origem ? formatarMoeda(custoItem(origem, item.quantidade, item, medidas)) : '-'}</td>
                      </tr>
                    );
                  })}
                </tbody>
                <tfoot>
                  <tr>
                    <td colSpan={2}>{preparo ? 'Total dos ingredientes' : 'Total dos ingredientes e preparos'}</td>
                    <td className="num">{formatarMoeda(preco.custoIngredientes)}</td>
                  </tr>
                </tfoot>
              </table>
            </div>
          </div>

          <VariacaoCusto
            receita={receita}
            ingredientes={dados.ingredientes}
            receitas={dados.receitas}
            historico={dados.historico}
            medidas={medidas}
          />

          {preparo && (
            <div className="card">
              <h2>Usado nas receitas</h2>
              {usadoEm.length > 0 ? (
                <ul className="lista-simples">
                  {usadoEm.map((r) => (
                    <li key={r.id}>
                      <Link to={`/receitas/${r.id}`}>{r.nome}</Link>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="muted">Este preparo ainda não é usado em nenhuma receita.</p>
              )}
            </div>
          )}

          <div className="card">
            <h2>Modo de preparo</h2>
            {receita.modo_preparo ? (
              <p className="preparo">{receita.modo_preparo}</p>
            ) : (
              <p className="muted">Nenhum modo de preparo informado.</p>
            )}
          </div>
        </div>

        <aside className="coluna-lateral">
          {preparo ? (
            <ResumoPreparo
              custo={preco.custoIngredientes}
              rendimento={receita.rendimento}
              unidade={receita.unidade_rendimento as Unidade}
            />
          ) : (
            <ResumoPreco preco={preco} rendimento={receita.rendimento} unidadeRendimento={receita.unidade_rendimento} />
          )}
        </aside>
      </div>
    </>
  );
}
