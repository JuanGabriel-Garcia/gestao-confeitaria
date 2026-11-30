import { describe, expect, it } from 'vitest';
import { api, criar } from './ajuda.js';

describe('gastos gerais', () => {
  it('cria gasto fixo e percentual, ativos por padrão', async () => {
    const gas = await criar('/gastos', { nome: 'Gás', tipo: 'fixo', valor: 2.5 });
    const luz = await criar('/gastos', { nome: 'Luz', tipo: 'percentual', valor: 5 });
    expect(gas).toMatchObject({ tipo: 'fixo', valor: 2.5, ativo: true });
    expect(luz).toMatchObject({ tipo: 'percentual', valor: 5, ativo: true });
  });

  it('lista em ordem alfabética', async () => {
    await criar('/gastos', { nome: 'Luz', tipo: 'percentual', valor: 5 });
    await criar('/gastos', { nome: 'Água', tipo: 'fixo', valor: 1 });
    const nomes = (await api.get('/api/gastos')).body.map((g: { nome: string }) => g.nome);
    expect(nomes).toEqual(['Água', 'Luz']);
  });

  it.each([
    [{ nome: '' }, /Nome/],
    [{ tipo: 'mensal' }, /Tipo/],
    [{ valor: -1 }, /Valor/],
    [{ tipo: 'percentual', valor: 1001 }, /no máximo 1000%/],
  ])('valida os dados: %o', async (mudanca, erro) => {
    const res = await api.post('/api/gastos').send({ nome: 'Gás', tipo: 'fixo', valor: 2, ...mudanca });
    expect(res.status).toBe(400);
    expect(res.body.erro).toMatch(erro);
  });

  it('pode ser desativado e editado', async () => {
    const g = await criar('/gastos', { nome: 'Gás', tipo: 'fixo', valor: 2.5 });
    const res = await api.put(`/api/gastos/${g.id}`).send({ nome: 'Gás', tipo: 'fixo', valor: 3, ativo: false });
    expect(res.body).toMatchObject({ valor: 3, ativo: false });
  });

  it('exclui', async () => {
    const g = await criar('/gastos', { nome: 'Gás', tipo: 'fixo', valor: 2.5 });
    expect((await api.delete(`/api/gastos/${g.id}`)).status).toBe(204);
    expect((await api.delete(`/api/gastos/${g.id}`)).status).toBe(404);
  });
});

describe('margem de lucro padrão', () => {
  it('começa em 30%', async () => {
    expect((await api.get('/api/configuracoes')).body).toEqual({ margem_lucro: 30 });
  });

  it('pode ser alterada', async () => {
    const res = await api.put('/api/configuracoes').send({ margem_lucro: 45.5 });
    expect(res.body).toEqual({ margem_lucro: 45.5 });
    expect((await api.get('/api/configuracoes')).body).toEqual({ margem_lucro: 45.5 });
  });

  it.each([-1, 1001, 'abc'])('recusa margem inválida: %s', async (margem) => {
    expect((await api.put('/api/configuracoes').send({ margem_lucro: margem })).status).toBe(400);
  });
});

describe('API em geral', () => {
  it('health check informa banco conectado', async () => {
    expect((await api.get('/api/health')).body).toEqual({ ok: true, banco: 'conectado' });
  });

  it('rota inexistente dá 404 em JSON', async () => {
    const res = await api.get('/api/nao-existe');
    expect(res.status).toBe(404);
    expect(res.body.erro).toMatch(/não encontrada/);
  });

  it('JSON malformado dá 400', async () => {
    const res = await api.post('/api/gastos').set('Content-Type', 'application/json').send('{ quebrado');
    expect(res.status).toBe(400);
    expect(res.body.erro).toMatch(/JSON inválido/);
  });
});
