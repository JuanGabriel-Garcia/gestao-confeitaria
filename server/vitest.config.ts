import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['test/**/*.test.ts'],
    // Cria o esquema de testes no banco antes de tudo e apaga no final
    globalSetup: ['test/preparacaoGlobal.ts'],
    // Aponta a API para o esquema de testes (nunca para os dados reais)
    setupFiles: ['test/preparacao.ts'],
    // Os arquivos compartilham o mesmo banco de testes: um de cada vez
    fileParallelism: false,
  },
});
