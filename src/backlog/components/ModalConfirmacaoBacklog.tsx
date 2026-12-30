import { useId, useRef } from 'react';
import { useModalFoco } from '../../infrastructure/services/use-modal-foco.ts';

interface ModalConfirmacaoBacklogProps {
  titulo: string;
  descricao: string;
  rotuloConfirmar: string;
  varianteDestrutiva?: boolean;
  processando: boolean;
  erro: string | null;
  onCancelar: () => void;
  onConfirmar: () => Promise<void>;
}

export default function ModalConfirmacaoBacklog({
  titulo,
  descricao,
  rotuloConfirmar,
  varianteDestrutiva = true,
  processando,
  erro,
  onCancelar,
  onConfirmar,
}: ModalConfirmacaoBacklogProps) {
  const idTitulo = useId();
  const dialogRef = useRef<HTMLElement>(null);
  const btnCancelarRef = useRef<HTMLButtonElement>(null);

  useModalFoco({
    dialogRef,
    focoInicialRef: btnCancelarRef,
    bloqueado: processando,
    onFechar: onCancelar,
  });

  return (
    <div
      className="backlog-modal-overlay"
      role="presentation"
      onClick={(evento) => {
        if (evento.target === evento.currentTarget && !processando) {
          onCancelar();
        }
      }}
    >
      <section
        ref={dialogRef}
        className="backlog-modal backlog-modal-confirmacao"
        role="alertdialog"
        aria-modal="true"
        aria-labelledby={idTitulo}
      >
        <div className="backlog-modal-confirmacao-corpo">
          <h2 id={idTitulo} className="backlog-modal-titulo">
            {titulo}
          </h2>
          <p className="backlog-modal-confirmacao-texto">{descricao}</p>

          {erro ? (
            <div className="backlog-alerta-erro" role="alert">
              {erro}
            </div>
          ) : null}
        </div>

        <footer className="backlog-modal-rodape backlog-modal-rodape-direita">
          <button
            ref={btnCancelarRef}
            type="button"
            className="backlog-btn-secundario"
            disabled={processando}
            onClick={onCancelar}
          >
            Cancelar
          </button>
          <button
            type="button"
            className={varianteDestrutiva ? 'backlog-btn-perigo' : 'backlog-btn-primario'}
            disabled={processando}
            onClick={() => void onConfirmar()}
          >
            {processando ? 'Processando...' : rotuloConfirmar}
          </button>
        </footer>
      </section>
    </div>
  );
}
