import { beforeEach, describe, expect, it } from 'vitest';
import { api, criar, dadosPreparo, dadosReceita, ingrediente, linhaIngrediente, linhaPreparo } from './ajuda.js';

let farinha: { id: number };
let chocolate: { id: number };
let leite: { id: number };

beforeEach(async () => {
  farinha = await ingrediente('Farinha', 1, 'kg', 6);
  chocolate = await ingrediente('Chocolate', 1000, 'g', 40);
  leite = await ingrediente('Leite', 1, 'l', 5);
});

describe('receitas', () => {
  it('cria e devolve a receita com os itens', async () => {
    const r = await criar('/receitas', dadosReceita('Bolo simples', [linhaIngrediente(farinha.id, 500, 'g')]));
    expect(r).toMatchObject({ nome: 'Bolo simples', categoria: 'bolo', margem_lucro: null });
    expect(r.itens).toEqual([
      { id: expect.any(Number), ingrediente_id: farinha.id, preparo_id: null, quantidade: 500, unidade: 'g', medida_id: null },
    ]);
  });

  it('precisa de pelo menos um item', async () => {
    const res = await api.post('/api/receitas').send(dadosReceita('Vazia', []));
    expect(res.status).toBe(400);
    expect(res.body.erro).toMatch(/pelo menos um ingrediente/);
  });

  it.each([
    [{ nome: '' }, /Nome/],
    [{ categoria: 'torta' }, /Categoria/],
    [{ rendimento: 0 }, /Rendimento/],
    [{ margem_lucro: -1 }, /Margem/],
  ])('valida os dados: %o', async (mudanca, erro) => {
    const res = await api.post('/api/receitas').send({ ...dadosReceita('Bolo', [linhaIngrediente(farinha.id, 1, 'kg')]), ...mudanca });
    expect(res.status).toBe(400);
    expect(res.body.erro).toMatch(erro);
  });

  it('recusa unidade de outro tipo (farinha em ml)', async () => {
    const res = await api.post('/api/receitas').send(dadosReceita('Bolo', [linhaIngrediente(farinha.id, 100, 'ml')]));
    expect(res.status).toBe(400);
    expect(res.body.erro).toMatch(/não é compatível com "Farinha"/);
  });

  it('a mensagem mostra o litro como "L" maiúsculo', async () => {
    const res = await api.post('/api/receitas').send(dadosReceita('Pudim', [linhaIngrediente(leite.id, 100, 'g')]));
    expect(res.body.erro).toBe('A unidade "g" não é compatível com "Leite" (medido em L).');
  });

  it('aceita unidade do mesmo tipo (leite comprado em l, usado em ml)', async () => {
    const r = await criar('/receitas', dadosReceita('Pudim', [linhaIngrediente(leite.id, 300, 'ml')]));
    expect(r.itens[0].unidade).toBe('ml');
  });

  it('recusa ingrediente que não existe', async () => {
    const res = await api.post('/api/receitas').send(dadosReceita('Bolo', [linhaIngrediente(999, 1, 'g')]));
    expect(res.status).toBe(400);
    expect(res.body.erro).toMatch(/#999 não existe/);
  });

  it('cada linha precisa de um ingrediente OU um preparo (não os dois, nem nenhum)', async () => {
    const preparo = await criar('/receitas', dadosPreparo('Massa', 1000, 'g', [linhaIngrediente(farinha.id, 1, 'kg')]));
    for (const linha of [
      { ingrediente_id: farinha.id, preparo_id: preparo.id, quantidade: 1, unidade: 'g' },
      { quantidade: 1, unidade: 'g' },
    ]) {
      const res = await api.post('/api/receitas').send(dadosReceita('Bolo', [linha]));
      expect(res.status).toBe(400);
      expect(res.body.erro).toMatch(/escolha um ingrediente ou um preparo/);
    }
  });

  it('guarda a margem personalizada', async () => {
    const r = await criar('/receitas', dadosReceita('Bolo', [linhaIngrediente(farinha.id, 1, 'kg')], { margem_lucro: 45 }));
    expect(r.margem_lucro).toBe(45);
  });

  it('editar troca a lista de itens inteira', async () => {
    const r = await criar('/receitas', dadosReceita('Bolo', [linhaIngrediente(farinha.id, 1, 'kg')]));
    const res = await api
      .put(`/api/receitas/${r.id}`)
      .send(dadosReceita('Bolo de chocolate', [linhaIngrediente(chocolate.id, 200, 'g'), linhaIngrediente(leite.id, 100, 'ml')]));
    expect(res.status).toBe(200);
    expect(res.body.nome).toBe('Bolo de chocolate');
    expect(res.body.itens.map((i: { ingrediente_id: number }) => i.ingrediente_id)).toEqual([chocolate.id, leite.id]);
  });

  it('um erro na edição não apaga os itens antigos (tudo ou nada)', async () => {
    const r = await criar('/receitas', dadosReceita('Bolo', [linhaIngrediente(farinha.id, 1, 'kg')]));
    const res = await api.put(`/api/receitas/${r.id}`).send(dadosReceita('Bolo', [linhaIngrediente(farinha.id, 1, 'ml')]));
    expect(res.status).toBe(400);
    const depois = await api.get(`/api/receitas/${r.id}`);
    expect(depois.body.itens).toHaveLength(1);
    expect(depois.body.itens[0].unidade).toBe('kg');
  });

  it('excluir remove a receita', async () => {
    const r = await criar('/receitas', dadosReceita('Bolo', [linhaIngrediente(farinha.id, 1, 'kg')]));
    expect((await api.delete(`/api/receitas/${r.id}`)).status).toBe(204);
    expect((await api.get(`/api/receitas/${r.id}`)).status).toBe(404);
  });

  it('404 para receita que não existe', async () => {
    expect((await api.get('/api/receitas/999')).status).toBe(404);
    expect((await api.put('/api/receitas/999').send(dadosReceita('X', [linhaIngrediente(farinha.id, 1, 'g')]))).status).toBe(404);
    expect((await api.delete('/api/receitas/999')).status).toBe(404);
  });
});

describe('preparos (massas, recheios)', () => {
  const massa = () => criar('/receitas', dadosPreparo('Massa', 1200, 'g', [linhaIngrediente(farinha.id, 1, 'kg')]));

  it('cria um preparo com rendimento em g', async () => {
    const p = await massa();
    expect(p).toMatchObject({ categoria: 'preparo', rendimento: 1200, unidade_rendimento: 'g' });
  });

  it('preparo ignora margem de lucro', async () => {
    const p = await criar('/receitas', dadosPreparo('Massa', 1200, 'g', [linhaIngrediente(farinha.id, 1, 'kg')], { margem_lucro: 50 }));
    expect(p.margem_lucro).toBeNull();
  });

  it('rendimento do preparo precisa ser uma unidade (g, kg, ml, l ou un)', async () => {
    const res = await api.post('/api/receitas').send(dadosPreparo('Massa', 10, 'fatias', [linhaIngrediente(farinha.id, 1, 'kg')]));
    expect(res.status).toBe(400);
    expect(res.body.erro).toMatch(/Unidade do rendimento/);
  });

  it('receita usa parte do preparo', async () => {
    const p = await massa();
    const bolo = await criar('/receitas', dadosReceita('Bolo', [linhaPreparo(p.id, 500, 'g'), linhaIngrediente(chocolate.id, 100, 'g')]));
    expect(bolo.itens[0]).toMatchObject({ ingrediente_id: null, preparo_id: p.id, quantidade: 500, unidade: 'g' });
  });

  it('receita pode usar o preparo em kg se ele rende em g', async () => {
    const p = await massa();
    const bolo = await criar('/receitas', dadosReceita('Bolo', [linhaPreparo(p.id, 0.5, 'kg')]));
    expect(bolo.itens[0].unidade).toBe('kg');
  });

  it('recusa usar o preparo numa unidade de outro tipo', async () => {
    const p = await massa();
    const res = await api.post('/api/receitas').send(dadosReceita('Bolo', [linhaPreparo(p.id, 100, 'ml')]));
    expect(res.status).toBe(400);
    expect(res.body.erro).toMatch(/não é compatível com "Massa"/);
  });

  it('preparo não pode usar outro preparo', async () => {
    const p = await massa();
    const res = await api.post('/api/receitas').send(dadosPreparo('Recheio', 500, 'g', [linhaPreparo(p.id, 100, 'g')]));
    expect(res.status).toBe(400);
    expect(res.body.erro).toMatch(/só pode usar ingredientes/);
  });

  it('uma receita comum não pode ser usada como preparo', async () => {
    const bolo = await criar('/receitas', dadosReceita('Bolo', [linhaIngrediente(farinha.id, 1, 'kg')]));
    const res = await api.post('/api/receitas').send(dadosReceita('Torta', [linhaPreparo(bolo.id, 100, 'g')]));
    expect(res.status).toBe(400);
    expect(res.body.erro).toMatch(/preparo #\d+ não existe/);
  });

  it('preparo em uso não pode ser excluído', async () => {
    const p = await massa();
    await criar('/receitas', dadosReceita('Bolo de chocolate', [linhaPreparo(p.id, 500, 'g')]));
    const res = await api.delete(`/api/receitas/${p.id}`);
    expect(res.status).toBe(409);
    expect(res.body.erro).toMatch(/usado nas receitas "Bolo de chocolate"/);
  });

  it('preparo sem uso pode ser excluído', async () => {
    const p = await massa();
    expect((await api.delete(`/api/receitas/${p.id}`)).status).toBe(204);
  });

  it('preparo em uso não pode virar receita comum', async () => {
    const p = await massa();
    await criar('/receitas', dadosReceita('Bolo', [linhaPreparo(p.id, 500, 'g')]));
    const res = await api.put(`/api/receitas/${p.id}`).send(dadosReceita('Massa', [linhaIngrediente(farinha.id, 1, 'kg')]));
    expect(res.status).toBe(409);
    expect(res.body.erro).toMatch(/mudar a categoria/);
  });

  it('preparo em uso não pode trocar o rendimento para outro tipo de unidade (g → ml)', async () => {
    const p = await massa();
    await criar('/receitas', dadosReceita('Bolo', [linhaPreparo(p.id, 500, 'g')]));
    const res = await api.put(`/api/receitas/${p.id}`).send(dadosPreparo('Massa', 1, 'ml', [linhaIngrediente(farinha.id, 1, 'kg')]));
    expect(res.status).toBe(409);
    expect(res.body.erro).toMatch(/unidade de outro tipo/);
  });

  it('preparo em uso pode trocar o rendimento para unidade do mesmo tipo (g → kg)', async () => {
    const p = await massa();
    await criar('/receitas', dadosReceita('Bolo', [linhaPreparo(p.id, 500, 'g')]));
    const res = await api.put(`/api/receitas/${p.id}`).send(dadosPreparo('Massa', 1.2, 'kg', [linhaIngrediente(farinha.id, 1, 'kg')]));
    expect(res.status).toBe(200);
    expect(res.body.unidade_rendimento).toBe('kg');
  });

  it('receita que usa preparos não pode virar preparo', async () => {
    const p = await massa();
    const bolo = await criar('/receitas', dadosReceita('Bolo', [linhaPreparo(p.id, 500, 'g')]));
    const res = await api.put(`/api/receitas/${bolo.id}`).send(dadosPreparo('Bolo', 1, 'un', [linhaPreparo(p.id, 500, 'g')]));
    expect(res.status).toBe(400);
    expect(res.body.erro).toMatch(/só pode usar ingredientes/);
  });

  it('ingrediente usado só num preparo também fica protegido contra exclusão', async () => {
    await massa();
    const res = await api.delete(`/api/ingredientes/${farinha.id}`);
    expect(res.status).toBe(409);
    expect(res.body.erro).toMatch(/"Massa"/);
  });
});
