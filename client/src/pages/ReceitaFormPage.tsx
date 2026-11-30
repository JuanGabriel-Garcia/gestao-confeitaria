import { ArrowLeft, Save } from 'lucide-react';
import { useMemo, useState, type FormEvent } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { AvisoRascunho, BotaoLimpar } from '../components/Rascunho';
import { DadosReceita } from '../components/receita/DadosReceita';
import { MargemReceita } from '../components/receita/MargemReceita';
import { TabelaItens } from '../components/receita/TabelaItens';
import { ResumoPreco } from '../components/ResumoPreco';
import { ResumoPreparo } from '../components/ResumoPreparo';
import { Alerta, Cabecalho, Carregando } from '../components/ui';
import { useCarregar } from '../hooks/useCarregar';
import { apagarRascunho, useRascunho } from '../hooks/useRascunho';
import { api, carregarDadosDePreco } from '../lib/api';
import { lerDecimal } from '../lib/formato';
import {
  formDaReceita,
  formVazio,
  lerOrigem,
  paraEnvio,
  validarForm,
  type FormReceita,
  type LinhaForm,
} from '../lib/formReceita';
import { precificar } from '../lib/precificacao';
import { lerChaveUnidade, type MapaMedidas } from '../lib/unidades';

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
  const alterar = (mudanca: Partial<FormReceita>) => rascunho.setValor((f) => (f ? { ...f, ...mudanca } : f));
  const setLinhas = (fn: (atual: LinhaForm[]) => LinhaForm[]) =>
    rascunho.setValor((f) => (f ? { ...f, linhas: fn(f.linhas) } : f));

  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  const catalogo = dados?.catalogo;
  const medidas: MapaMedidas = useMemo(() => dados?.medidas ?? new Map(), [dados]);

  // Preparos que podem entrar nesta receita (um preparo não usa outros preparos)
  const preparosDisponiveis = useMemo(
    () => (preparo || !catalogo ? [] : [...catalogo.preparos.values()].sort((a, b) => a.nome.localeCompare(b.nome))),
    [catalogo, preparo],
  );

  const margemEfetiva = form.margemPersonalizada ? lerDecimal(form.margem) : (dados?.configuracoes.margem_lucro ?? 30);
  const rendimentoNum = lerDecimal(form.rendimento);

  const preco = useMemo(
    () =>
      precificar(
        form.linhas.map((l) => ({
          origem: lerOrigem(l.origem, catalogo),
          quantidade: lerDecimal(l.quantidade),
          ...lerChaveUnidade(l.unidade, medidas),
        })),
        preparo ? [] : (dados?.gastos ?? []),
        preparo ? 0 : Number.isFinite(margemEfetiva) ? margemEfetiva : 0,
        rendimentoNum,
        medidas,
      ),
    [form.linhas, catalogo, dados, medidas, margemEfetiva, rendimentoNum, preparo],
  );

  async function salvar(e: FormEvent) {
    e.preventDefault();
    const problema = validarForm(form, preparo, catalogo);
    setErro(problema);
    if (problema) return;

    setSalvando(true);
    try {
      const dadosReceita = paraEnvio(form, preparo, medidas);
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
          <DadosReceita form={form} alterar={alterar} preparo={preparo} />

          <TabelaItens
            linhas={form.linhas}
            setLinhas={setLinhas}
            catalogo={catalogo}
            ingredientes={dados.ingredientes}
            preparos={preparosDisponiveis}
            listaMedidas={dados.listaMedidas}
            medidas={medidas}
            preparo={preparo}
          />

          <div className="card form">
            <h2>Modo de preparo</h2>
            <textarea
              rows={8}
              value={form.modoPreparo}
              onChange={(e) => alterar({ modoPreparo: e.target.value })}
              placeholder={'1. Bata os ovos com o açúcar...\n2. Acrescente a farinha...\n3. Asse por 40 minutos a 180 °C...'}
            />
          </div>
        </div>

        <aside className="coluna-lateral">
          {preparo ? (
            <ResumoPreparo
              custo={preco.custoIngredientes}
              rendimento={rendimentoNum > 0 ? rendimentoNum : 0}
              unidade={form.unidadePreparo}
            />
          ) : (
            <>
              <MargemReceita form={form} alterar={alterar} margemPadrao={dados.configuracoes.margem_lucro} />
              <ResumoPreco
                preco={preco}
                rendimento={rendimentoNum > 0 ? rendimentoNum : 1}
                unidadeRendimento={form.unidadeRendimento || 'unidades'}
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
