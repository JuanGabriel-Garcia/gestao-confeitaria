import { Link } from 'react-router-dom';
import { formatarNumero, paraCampo } from '../../lib/formato';
import type { FormReceita } from '../../lib/formReceita';
import { Campo } from '../ui';

interface Props {
  form: FormReceita;
  alterar: (mudanca: Partial<FormReceita>) => void;
  margemPadrao: number;
}

/** Card "Margem de lucro": padrão das configurações ou personalizada na receita. */
export function MargemReceita({ form, alterar, margemPadrao }: Props) {
  return (
    <div className="card form">
      <h2>Margem de lucro</h2>
      <label className="check">
        <input
          type="checkbox"
          checked={form.margemPersonalizada}
          // Ao marcar, já sugere a margem padrão
          onChange={(e) => alterar({ margemPersonalizada: e.target.checked, margem: form.margem || paraCampo(margemPadrao) })}
        />
        Usar margem personalizada nesta receita
      </label>
      {form.margemPersonalizada ? (
        <Campo rotulo="Margem (%)" htmlFor="margem">
          <input id="margem" inputMode="decimal" value={form.margem} onChange={(e) => alterar({ margem: e.target.value })} />
        </Campo>
      ) : (
        <p className="dica">
          Usando a margem padrão de <strong>{formatarNumero(margemPadrao, 2)}%</strong>. Altere em{' '}
          <Link to="/custos">Gastos gerais e margem</Link>.
        </p>
      )}
    </div>
  );
}
