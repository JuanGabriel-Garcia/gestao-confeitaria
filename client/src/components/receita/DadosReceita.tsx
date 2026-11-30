import type { FormReceita } from '../../lib/formReceita';
import type { Categoria, Unidade } from '../../lib/types';
import { CATEGORIAS, CATEGORIAS_VENDA, LISTA_UNIDADES } from '../../lib/unidades';
import { Campo } from '../ui';

interface Props {
  form: FormReceita;
  alterar: (mudanca: Partial<FormReceita>) => void;
  preparo: boolean;
}

/** Card "Dados da receita / do preparo": nome, categoria e rendimento. */
export function DadosReceita({ form, alterar, preparo }: Props) {
  return (
    <div className="card form">
      <h2>{preparo ? 'Dados do preparo' : 'Dados da receita'}</h2>
      <Campo rotulo={preparo ? 'Nome do preparo' : 'Nome da receita'} htmlFor="nome">
        <input
          id="nome"
          value={form.nome}
          onChange={(e) => alterar({ nome: e.target.value })}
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
              value={form.rendimento}
              onChange={(e) => alterar({ rendimento: e.target.value })}
            />
          </Campo>
          <Campo rotulo="Unidade do rendimento" htmlFor="unidadePreparo">
            <select
              id="unidadePreparo"
              value={form.unidadePreparo}
              onChange={(e) => alterar({ unidadePreparo: e.target.value as Unidade })}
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
            <select id="categoria" value={form.categoria} onChange={(e) => alterar({ categoria: e.target.value as Categoria })}>
              {CATEGORIAS_VENDA.map((c) => (
                <option key={c} value={c}>
                  {CATEGORIAS[c].nome}
                </option>
              ))}
            </select>
          </Campo>
          <Campo rotulo="Rendimento" htmlFor="rendimento" dica="Quanto a receita rende">
            <input
              id="rendimento"
              inputMode="decimal"
              value={form.rendimento}
              onChange={(e) => alterar({ rendimento: e.target.value })}
            />
          </Campo>
          <Campo rotulo="Unidade do rendimento" htmlFor="unidadeRendimento">
            <input
              id="unidadeRendimento"
              list="sugestoes-rendimento"
              value={form.unidadeRendimento}
              onChange={(e) => alterar({ unidadeRendimento: e.target.value })}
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
  );
}
