import { describe, expect, it } from 'vitest';
import { inicializarBanco, pool } from '../src/db.js';
import { api, criar, ingrediente } from './ajuda.js';

const historico = async (id: number) => (await api.get(`/api/ingredientes/${id}/precos`)).body as Array<Record<string, any>>;
const editar = (id: number, dados: object) => api.put(`/api/ingredientes/${id}`).send(dados);

describe('histórico de preços dos ingredientes', () => {
  it('cadastrar registra o primeiro preço, já com o custo por grama', async () => {
    const farinha = await ingrediente('Farinha', 1, 'kg', 6);
    const h = await historico(farinha.id);
    expect(h).toHaveLength(1);
    expect(h[0]).toMatchObject({ preco: 6, quantidade_padrao: 1, unidade: 'kg', custo_base: 0.006 });
  });

  it('mudar o preço cria um registro novo; o mais recente vem primeiro', async () => {
    const farinha = await ingrediente('Farinha', 1, 'kg', 6);
    await editar(farinha.id, { nome: 'Farinha', quantidade_padrao: 1, unidade: 'kg', preco: 7.5 });
    const h = await historico(farinha.id);
    expect(h.map((r) => r.preco)).toEqual([7.5, 6]);
  });

  it('editar sem mudar o preço (só o nome) não cria registro', async () => {
    const farinha = await ingrediente('Farinha', 1, 'kg', 6);
    await editar(farinha.id, { nome: 'Farinha de trigo', quantidade_padrao: 1, unidade: 'kg', preco: 6 });
    expect(await historico(farinha.id)).toHaveLength(1);
  });

  it('mudar a embalagem (5 kg por R$ 25) cria registro com o novo custo por grama', async () => {
    const farinha = await ingrediente('Farinha', 1, 'kg', 6);
    await editar(farinha.id, { nome: 'Farinha', quantidade_padrao: 5, unidade: 'kg', preco: 25 });
    const h = await historico(farinha.id);
    expect(h).toHaveLength(2);
    expect(h[0].custo_base).toBe(0.005);
  });

  it('ingrediente comprado em medida personalizada guarda o custo por ml', async () => {
    const caixa = await criar('/medidas', { nome: 'Caixa', sigla: 'cx', quantidade: 240, unidade: 'ml' });
    const creme = await ingrediente('Creme', 1, 'un', 4.8, { medida_id: caixa.id });
    expect((await historico(creme.id))[0].custo_base).toBe(0.02);
  });

  it('mudar o tamanho da medida registra o novo custo dos ingredientes comprados nela', async () => {
    const caixa = await criar('/medidas', { nome: 'Caixa', sigla: 'cx', quantidade: 240, unidade: 'ml' });
    const creme = await ingrediente('Creme', 1, 'un', 4.8, { medida_id: caixa.id });
    await api.put(`/api/medidas/${caixa.id}`).send({ nome: 'Caixa', sigla: 'cx', quantidade: 200, unidade: 'ml' });
    const h = await historico(creme.id);
    expect(h).toHaveLength(2);
    expect(h[0].custo_base).toBe(0.024);
  });

  it('mudar só o nome da medida não registra nada', async () => {
    const caixa = await criar('/medidas', { nome: 'Caixa', sigla: 'cx', quantidade: 240, unidade: 'ml' });
    const creme = await ingrediente('Creme', 1, 'un', 4.8, { medida_id: caixa.id });
    await api.put(`/api/medidas/${caixa.id}`).send({ nome: 'Caixinha', sigla: 'cx', quantidade: 240, unidade: 'ml' });
    expect(await historico(creme.id)).toHaveLength(1);
  });

  it('a lista de ingredientes informa o último reajuste e o custo anterior', async () => {
    const farinha = await ingrediente('Farinha', 1, 'kg', 6);
    let lista = (await api.get('/api/ingredientes')).body;
    expect(lista[0].custo_base_anterior).toBeNull();
    await editar(farinha.id, { nome: 'Farinha', quantidade_padrao: 1, unidade: 'kg', preco: 7.5 });
    lista = (await api.get('/api/ingredientes')).body;
    expect(lista[0].custo_base_anterior).toBe(0.006);
    expect(new Date(lista[0].preco_alterado_em).getTime()).toBeGreaterThan(0);
  });

  it('lista todo o histórico (para calcular a variação das receitas)', async () => {
    const farinha = await ingrediente('Farinha', 1, 'kg', 6);
    const chocolate = await ingrediente('Chocolate', 1000, 'g', 40);
    await editar(farinha.id, { nome: 'Farinha', quantidade_padrao: 1, unidade: 'kg', preco: 7 });
    const todos = (await api.get('/api/ingredientes/precos')).body;
    expect(todos.map((r: any) => [r.ingrediente_id, r.preco])).toEqual([
      [farinha.id, 6],
      [farinha.id, 7],
      [chocolate.id, 40],
    ]);
  });

  it('excluir o ingrediente apaga o histórico dele', async () => {
    const farinha = await ingrediente('Farinha', 1, 'kg', 6);
    await api.delete(`/api/ingredientes/${farinha.id}`);
    expect((await api.get('/api/ingredientes/precos')).body).toHaveLength(0);
    expect((await api.get(`/api/ingredientes/${farinha.id}/precos`)).status).toBe(404);
  });

  it('ingredientes que já existiam antes do histórico ganham o preço atual como primeiro registro', async () => {
    await pool.query(
      `INSERT INTO ingredientes (nome, unidade, quantidade_padrao, preco, atualizado_em)
       VALUES ('Antigo', 'l', 1, 5, '2026-01-15T12:00:00Z')`,
    );
    await inicializarBanco(); // o que acontece quando a API inicia
    await inicializarBanco(); // rodar de novo não duplica
    const { rows } = await pool.query('SELECT custo_base, registrado_em FROM ingrediente_precos');
    expect(rows).toHaveLength(1);
    expect(Number(rows[0].custo_base)).toBe(0.005);
    expect(new Date(rows[0].registrado_em).toISOString()).toBe('2026-01-15T12:00:00.000Z');
  });
});
