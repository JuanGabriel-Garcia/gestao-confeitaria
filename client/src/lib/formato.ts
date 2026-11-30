const moeda = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });

export function formatarMoeda(valor: number): string {
  return moeda.format(Number.isFinite(valor) ? valor : 0);
}

/** Para valores muito pequenos (ex.: custo por grama), mostra mais casas decimais. */
export function formatarMoedaPrecisa(valor: number): string {
  if (!Number.isFinite(valor)) return moeda.format(0);
  const casas = valor !== 0 && Math.abs(valor) < 0.1 ? 4 : 2;
  return new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL',
    minimumFractionDigits: casas,
    maximumFractionDigits: casas,
  }).format(valor);
}

export function formatarNumero(valor: number, maxCasas = 3): string {
  return new Intl.NumberFormat('pt-BR', { maximumFractionDigits: maxCasas }).format(valor);
}

export function formatarData(iso: string): string {
  return new Date(iso).toLocaleDateString('pt-BR');
}

/**
 * Converte texto digitado em número. Retorna NaN se inválido.
 *   "12,5" → 12,5      "1.234,56" → 1234,56      "R$ 7,90" → 7,9
 *   "1.200" → 1200 e "12.000" → 12000 (ponto separando milhar, como se escreve no Brasil)
 *   "12.5" → 12,5 e "0.250" → 0,25 (ponto que não forma grupos de 3 dígitos é decimal)
 */
export function lerDecimal(texto: string): number {
  let t = texto.trim().replace(/\s/g, '').replace(/^R\$/, '');
  if (!t) return NaN;
  if (t.includes(',')) t = t.replace(/\./g, '').replace(',', '.');
  else if (/^-?[1-9]\d{0,2}(\.\d{3})+$/.test(t)) t = t.replace(/\./g, '');
  return /^-?\d*\.?\d+$/.test(t) ? Number(t) : NaN;
}

/** Converte número para o formato de edição em campos de texto ("12,5"). */
export function paraCampo(valor: number | null | undefined): string {
  if (valor === null || valor === undefined || !Number.isFinite(valor)) return '';
  return String(valor).replace('.', ',');
}
