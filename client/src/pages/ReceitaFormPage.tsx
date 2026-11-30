import { ArrowLeft, Plus, Save, Trash2 } from 'lucide-react';
import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ResumoPreco } from '../components/ResumoPreco';
import { ResumoPreparo } from '../components/ResumoPreparo';
import { AvisoRascunho, BotaoLimpar } from '../components/Rascunho';
import { Alerta, Cabecalho, Campo, Carregando } from '../components/ui';
import { useCarregar } from '../hooks/useCarregar';
import { apagarRascunho, useRascunho } from '../hooks/useRascunho';
import { api, carregarDadosDePreco } from '../lib/api';
import { formatarMoeda, formatarMoedaPrecisa, formatarNumero, lerDecimal, paraCampo } from '../lib/formato';
import { custoItem, custoPorUnidadeBase, precificar, type Catalogo, type DadosPreco } from '../lib/precificacao';
import type { Categoria, Receita, Unidade } from '../lib/types';
import {
  CATEGORIAS,
  CATEGORIAS_VENDA,
  chaveUnidade,
  formatarQuantidade,
  LISTA_UNIDADES,
  lerChaveUnidade,
  opcoesUnidade,
  unidadeBase,
  unidadeSugerida,
} from '../lib/unidades';

interface LinhaForm {
  chave: string;
  /** '' (nada escolhido), 'i<id>' para ingrediente ou 'p<id>' para preparo */
  origem: string;
  quantidade: string;
  /** 'g', 'kg', ... ou 'm<id>' para medida personalizada */
  unidade: string;
}

const novaLinha = (chave = Math.random().toString(36).slice(2)): LinhaForm => ({
  chave,
  origem: '',
  quantidade: '',
  unidade: 'g',
});

/** Todos os campos do formulário (é o que fica guardado como rascunho). */
interface FormReceita {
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

function formVazio(preparo: boolean): FormReceita {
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

function formDaReceita(r: Receita): FormReceita {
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
function lerOrigem(origem: string, catalogo: Catalogo | undefined): (DadosPreco & { nome: string }) | undefined {
  if (!catalogo || !origem) return undefined;
  const id = Number(origem.slice(1));
  return origem.startsWith('p') ? catalogo.preparos.get(id) : catalogo.ingredientes.get(id);
}

/**
 * Formulário de receita. Com `preparo`, monta um preparo (massa, recheio...):
 * só usa ingredientes, rende uma quantidade em g/ml/un e não tem margem.
 */
export function ReceitaFormPage({ preparo: preparoNaRota = false }: { preparo?: boolean }) {
  const { id } = useParams();
  const editando = id !== undefined;
  const navigate = useNavigate();

  const { dados, erro: erroCarga, carregando } = useCarregar(async () => {
    const [base, receita] = await Promise.all([
      carregarDadosDePreco(),
      editando ? api.receitas.obter(Number(id)) : Promise.resolve(null),
    ]);
    return { ...base, receita };
  }, [id]);

  // Ao editar, o tipo vem da receita salva (mesmo se aberta pelo endereço "errado")
  const preparo = dados?.receita ? dados.receita.categoria === 'preparo' : preparoNaRota;
  const caminhoBase = preparo ? '/preparos' : '/receitas';

  // Os campos ficam guardados no navegador: trocar de tela não apaga o que foi digitado
  const chaveRascunho = editando ? `receita:${id}` : preparoNaRota ? 'preparo:novo' : 'receita:novo';
  const receitaSalva = dados?.receita ?? null;
  const base = useMemo(
    () => (editando ? (receitaSalva ? formDaReceita(receitaSalva) : null) : formVazio(preparoNaRota)),
    [editando, receitaSalva, preparoNaRota],
  );
  const rascunho = useRascunho<FormReceita>(chaveRascunho, base);
  const form = rascunho.valor ?? formVazio(preparoNaRota);
  const { nome, categoria, rendimento, unidadeRendimento, unidadePreparo, modoPreparo, margemPersonalizada, margem, linhas } =
    form;

  const alterar = (mudanca: Partial<FormReceita>) => rascunho.setValor((f) => (f ? { ...f, ...mudanca } : f));
  const setNome = (nome: string) => alterar({ nome });
  const setCategoria = (categoria: Categoria) => alterar({ categoria });
  const setRendimento = (rendimento: string) => alterar({ rendimento });
  const setUnidadeRendimento = (unidadeRendimento: string) => alterar({ unidadeRendimento });
  const setUnidadePreparo = (unidadePreparo: Unidade) => alterar({ unidadePreparo });
  const setModoPreparo = (modoPreparo: string) => alterar({ modoPreparo });
  const setMargem = (margem: string) => alterar({ margem });
  const setMargemPersonalizada = (margemPersonalizada: boolean) =>
    // Ao marcar, já sugere a margem padrão
    alterar({ margemPersonalizada, margem: margem || paraCampo(dados?.configuracoes.margem_lucro) });
  const setLinhas = (fn: (atual: LinhaForm[]) => LinhaForm[]) =>
    rascunho.setValor((f) => (f ? { ...f, linhas: fn(f.linhas) } : f));

  const [salvando, setSalvando] = useState(false);
  // Linha recém-adicionada que deve receber o foco (para seguir só no teclado)
  const [focarLinha, setFocarLinha] = useState<string | null>(null);
  useEffect(() => {
    if (!focarLinha) return;
    document.querySelector<HTMLSelectElement>(`tr[data-linha="${focarLinha}"] select`)?.focus();
    setFocarLinha(null);
  }, [focarLinha]);
  const [erro, setErro] = useState<string | null>(null);

  const catalogo = dados?.catalogo;
  const medidas = useMemo(() => dados?.medidas ?? new Map(), [dados]);

  // Preparos que podem entrar nesta receita (um preparo não usa outros preparos)
  const preparosDisponiveis = useMemo(
    () => (preparo || !catalogo ? [] : [...catalogo.preparos.values()].sort((a, b) => a.nome.localeCompare(b.nome))),
    [catalogo, preparo],
  );

  const margemEfetiva = margemPersonalizada ? lerDecimal(margem) : (dados?.configuracoes.margem_lucro ?? 30);
  const rendimentoNum = lerDecimal(rendimento);

  const preco = useMemo(
    () =>
      precificar(
        linhas.map((l) => ({
          origem: lerOrigem(l.origem, catalogo),
          quantidade: lerDecimal(l.quantidade),
          ...lerChaveUnidade(l.unidade, medidas),
        })),
        preparo ? [] : (dados?.gastos ?? []),
        preparo ? 0 : Number.isFinite(margemEfetiva) ? margemEfetiva : 0,
        rendimentoNum,
        medidas,
      ),
    [linhas, catalogo, dados, medidas, margemEfetiva, rendimentoNum, preparo],
  );

  function alterarLinha(chave: string, mudanca: Partial<LinhaForm>) {
    setLinhas((atual) => atual.map((l) => (l.chave === chave ? { ...l, ...mudanca } : l)));
  }

  function escolherOrigem(chave: string, valor: string) {
    const origem = lerOrigem(valor, catalogo);
    if (!origem) return alterarLinha(chave, { origem: '' });
    alterarLinha(chave, { origem: valor, unidade: chaveUnidade(unidadeSugerida(origem)) });
  }

  async function salvar(e: FormEvent) {
    e.preventDefault();
    setErro(null);

    if (!nome.trim()) return setErro(preparo ? 'Informe o nome do preparo.' : 'Informe o nome da receita.');
    if (!(rendimentoNum > 0)) return setErro('O rendimento deve ser maior que zero.');
    if (!preparo && margemPersonalizada && !(lerDecimal(margem) >= 0)) return setErro('Informe uma margem de lucro válida.');
    const preenchidas = linhas.filter((l) => l.origem !== '' || l.quantidade.trim());
    if (preenchidas.length === 0) return setErro('Adicione pelo menos um ingrediente.');
    for (const [i, l] of preenchidas.entries()) {
      if (l.origem === '') return setErro(`Escolha o ingrediente da linha ${i + 1}.`);
      if (!(lerDecimal(l.quantidade) > 0)) return setErro(`Informe a quantidade de "${lerOrigem(l.origem, catalogo)?.nome}".`);
    }

    setSalvando(true);
    try {
      const dadosReceita = {
        nome: nome.trim(),
        categoria: preparo ? ('preparo' as const) : categoria,
        modo_preparo: modoPreparo,
        rendimento: rendimentoNum,
        unidade_rendimento: preparo ? unidadePreparo : unidadeRendimento.trim() || 'unidades',
        margem_lucro: !preparo && margemPersonalizada ? lerDecimal(margem) : null,
        itens: preenchidas.map((l) => ({
          ingrediente_id: l.origem.startsWith('i') ? Number(l.origem.slice(1)) : null,
          preparo_id: l.origem.startsWith('p') ? Number(l.origem.slice(1)) : null,
          quantidade: lerDecimal(l.quantidade),
          ...lerChaveUnidade(l.unidade, medidas),
        })),
      };
      const salva = editando
        ? await api.receitas.atualizar(Number(id), dadosReceita)
        : await api.receitas.criar(dadosReceita);
      apagarRascunho(chaveRascunho);
      navigate(`${caminhoBase}/${salva.id}`);
    } catch (e) {
      setErro((e as Error).message);
      setSalvando(false);
    }
  }

  if ((carregando && !dados) || (dados && !rascunho.valor)) return <Carregando />;
  if (erroCarga || !dados || !catalogo) return <Alerta>{erroCarga ?? 'Erro ao carregar dados.'}</Alerta>;

  const semIngredientes = dados.ingredientes.length === 0;
  const usados = new Set(linhas.map((l) => l.origem));
  const totalOpcoes = dados.ingredientes.length + preparosDisponiveis.length;

  return (
    <>
      <Cabecalho
        titulo={preparo ? (editando ? 'Editar preparo' : 'Novo preparo') : editando ? 'Editar receita' : 'Nova receita'}
        descricao={
          preparo
            ? 'Massa, recheio, cobertura... Informe os ingredientes de uma fornada e quanto ela rende. O custo por grama é usado nas receitas.'
            : 'Escolha ingredientes e preparos (massas, recheios) e ajuste as quantidades. O preço é calculado em tempo real.'
        }
        acoes={
          <Link to={editando ? `${caminhoBase}/${id}` : caminhoBase} className="btn btn-secundario">
            <ArrowLeft size={18} /> Voltar
          </Link>
        }
      />

      {editando && rascunho.alterado && <AvisoRascunho onDescartar={rascunho.descartar} />}

      {semIngredientes && (
        <Alerta tipo="info">
          Você ainda não tem ingredientes cadastrados. <Link to="/ingredientes/novo">Cadastre um ingrediente</Link> antes de
          montar {preparo ? 'o preparo' : 'a receita'}.
        </Alerta>
      )}

      <form className="layout-receita" onSubmit={salvar}>
        <div className="coluna">
          <div className="card form">
            <h2>{preparo ? 'Dados do preparo' : 'Dados da receita'}</h2>
            <Campo rotulo={preparo ? 'Nome do preparo' : 'Nome da receita'} htmlFor="nome">
              <input
                id="nome"
                value={nome}
                onChange={(e) => setNome(e.target.value)}
                placeholder={preparo ? 'Ex.: Massa de chocolate' : 'Ex.: Bolo de cenoura com cobertura'}
                maxLength={150}
              />
            </Campo>

            {preparo ? (
              <div className="grade-3">
                <Campo rotulo="Rendimento" htmlFor="rendimento" dica="Quanto uma fornada rende de verdade">
                  <input
                    id="rendimento"
                    inputMode="decimal"
                    placeholder="Ex.: 1200"
                    value={rendimento}
                    onChange={(e) => setRendimento(e.target.value)}
                  />
                </Campo>
                <Campo rotulo="Unidade do rendimento" htmlFor="unidadePreparo">
                  <select
                    id="unidadePreparo"
                    value={unidadePreparo}
                    onChange={(e) => setUnidadePreparo(e.target.value as Unidade)}
                  >
                    {LISTA_UNIDADES.map((u) => (
                      <option key={u.sigla} value={u.sigla}>
                        {u.nome}
                      </option>
                    ))}
                  </select>
                </Campo>
              </div>
            ) : (
              <div className="grade-3">
                <Campo rotulo="Categoria" htmlFor="categoria">
                  <select id="categoria" value={categoria} onChange={(e) => setCategoria(e.target.value as Categoria)}>
                    {CATEGORIAS_VENDA.map((c) => (
                      <option key={c} value={c}>
                        {CATEGORIAS[c].nome}
                      </option>
                    ))}
                  </select>
                </Campo>
                <Campo rotulo="Rendimento" htmlFor="rendimento" dica="Quanto a receita rende">
                  <input id="rendimento" inputMode="decimal" value={rendimento} onChange={(e) => setRendimento(e.target.value)} />
                </Campo>
                <Campo rotulo="Unidade do rendimento" htmlFor="unidadeRendimento">
                  <input
                    id="unidadeRendimento"
                    list="sugestoes-rendimento"
                    value={unidadeRendimento}
                    onChange={(e) => setUnidadeRendimento(e.target.value)}
                    maxLength={30}
                  />
                  <datalist id="sugestoes-rendimento">
                    <option value="unidades" />
                    <option value="fatias" />
                    <option value="bolos" />
                    <option value="docinhos" />
                    <option value="bolachas" />
                    <option value="kg" />
                  </datalist>
                </Campo>
              </div>
            )}
          </div>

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
                    return (
                      <tr key={linha.chave} data-linha={linha.chave}>
                        <td>
                          <select
                            value={linha.origem}
                            onChange={(e) => escolherOrigem(linha.chave, e.target.value)}
                            aria-label="Ingrediente ou preparo"
                          >
                            <option value="">Selecione...</option>
                            {preparosDisponiveis.length > 0 && (
                              <optgroup label="Preparos (massas, recheios...)">
                                {preparosDisponiveis.map((p) => {
                                  const chave = `p${p.receita.id}`;
                                  return (
                                    <option key={chave} value={chave} disabled={usados.has(chave) && chave !== linha.origem}>
                                      {p.nome} ({formatarMoedaPrecisa(custoPorUnidadeBase(p, medidas))} / {unidadeBase(p.unidade)})
                                    </option>
                                  );
                                })}
                              </optgroup>
                            )}
                            <optgroup label="Ingredientes">
                              {dados.ingredientes.map((i) => {
                                const chave = `i${i.id}`;
                                return (
                                  <option key={chave} value={chave} disabled={usados.has(chave) && chave !== linha.origem}>
                                    {i.nome} ({formatarMoeda(i.preco)} / {formatarQuantidade(i.quantidade_padrao, i, medidas)})
                                  </option>
                                );
                              })}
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
                              ? opcoesUnidade(dados.listaMedidas, origem.unidade)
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
                onClick={() => {
                  const linha = novaLinha();
                  setLinhas((atual) => [...atual, linha]);
                  setFocarLinha(linha.chave);
                }}
                disabled={semIngredientes || linhas.length >= totalOpcoes}
              >
                <Plus size={18} /> Adicionar {preparo ? 'ingrediente' : 'item'}
              </button>
            </div>
          </div>

          <div className="card form">
            <h2>Modo de preparo</h2>
            <textarea
              rows={8}
              value={modoPreparo}
              onChange={(e) => setModoPreparo(e.target.value)}
              placeholder={'1. Bata os ovos com o açúcar...\n2. Acrescente a farinha...\n3. Asse por 40 minutos a 180 °C...'}
            />
          </div>
        </div>

        <aside className="coluna-lateral">
          {preparo ? (
            <ResumoPreparo custo={preco.custoIngredientes} rendimento={rendimentoNum > 0 ? rendimentoNum : 0} unidade={unidadePreparo} />
          ) : (
            <>
              <div className="card form">
                <h2>Margem de lucro</h2>
                <label className="check">
                  <input type="checkbox" checked={margemPersonalizada} onChange={(e) => setMargemPersonalizada(e.target.checked)} />
                  Usar margem personalizada nesta receita
                </label>
                {margemPersonalizada ? (
                  <Campo rotulo="Margem (%)" htmlFor="margem">
                    <input id="margem" inputMode="decimal" value={margem} onChange={(e) => setMargem(e.target.value)} />
                  </Campo>
                ) : (
                  <p className="dica">
                    Usando a margem padrão de <strong>{formatarNumero(dados.configuracoes.margem_lucro, 2)}%</strong>. Altere em{' '}
                    <Link to="/custos">Gastos gerais e margem</Link>.
                  </p>
                )}
              </div>

              <ResumoPreco
                preco={preco}
                rendimento={rendimentoNum > 0 ? rendimentoNum : 1}
                unidadeRendimento={unidadeRendimento || 'unidades'}
              />
            </>
          )}

          {erro && <Alerta>{erro}</Alerta>}
          <div className="acoes-empilhadas">
            <button type="submit" className="btn btn-primario largo" disabled={salvando || semIngredientes}>
              <Save size={18} /> {salvando ? 'Salvando...' : preparo ? 'Salvar preparo' : 'Salvar receita'}
            </button>
            {!editando && (
              <BotaoLimpar
                onLimpar={() => {
                  rascunho.descartar();
                  setErro(null);
                }}
                desabilitado={!rascunho.alterado}
              />
            )}
          </div>
        </aside>
      </form>
    </>
  );
}
