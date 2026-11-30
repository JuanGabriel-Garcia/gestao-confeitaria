import { Eraser, Undo2 } from 'lucide-react';
import { useConfirmar } from './Confirmacao';
import { Alerta } from './ui';

/** Botão "Limpar campos" com confirmação, para telas de cadastro novo. */
export function BotaoLimpar({
  onLimpar,
  desabilitado,
  compacto,
  soIcone,
}: {
  onLimpar: () => void;
  desabilitado?: boolean;
  /** Sem ocupar a largura toda */
  compacto?: boolean;
  /** Só o ícone (para linhas de cadastro rápido, com pouco espaço) */
  soIcone?: boolean;
}) {
  const confirmar = useConfirmar();

  async function limpar() {
    const ok = await confirmar({
      titulo: 'Limpar campos?',
      mensagem: 'Tudo o que foi preenchido neste formulário será apagado. Esta ação não pode ser desfeita.',
      textoConfirmar: 'Limpar campos',
    });
    if (ok) onLimpar();
  }

  return (
    <button
      type="button"
      className={`btn btn-secundario ${compacto || soIcone ? '' : 'largo'}`}
      onClick={limpar}
      disabled={desabilitado}
      title="Limpar campos"
      aria-label="Limpar campos"
    >
      <Eraser size={18} />
      {!soIcone && ' Limpar campos'}
    </button>
  );
}

/** Aviso, na tela de edição, de que há alterações guardadas que ainda não foram salvas. */
export function AvisoRascunho({ onDescartar }: { onDescartar: () => void }) {
  const confirmar = useConfirmar();

  async function descartar() {
    const ok = await confirmar({
      titulo: 'Descartar alterações?',
      mensagem: 'Os campos voltam a mostrar o que está salvo. As alterações feitas aqui serão perdidas.',
      textoConfirmar: 'Descartar',
    });
    if (ok) onDescartar();
  }

  return (
    <Alerta tipo="info">
      <div className="aviso-rascunho">
        <span>
          Há alterações <strong>ainda não salvas</strong>. Elas ficam guardadas mesmo se você trocar de tela.
        </span>
        <button type="button" className="btn-link" onClick={descartar}>
          <Undo2 size={15} /> Descartar alterações
        </button>
      </div>
    </Alerta>
  );
}
