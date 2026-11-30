import { app } from './app.js';
import { inicializarBanco } from './db.js';

const PORT = Number(process.env.PORT ?? 3001);

try {
  await inicializarBanco();
  console.log('Banco de dados conectado e tabelas verificadas.');
} catch (erro) {
  console.error(
    '\n[AVISO] Não foi possível conectar ao banco de dados:',
    (erro as Error).message,
    '\nA API vai iniciar mesmo assim. Confira server/.env e o GUIA_BANCO_DE_DADOS.md.\n',
  );
}

app.listen(PORT, () => {
  console.log(`API rodando em http://localhost:${PORT}`);
});
