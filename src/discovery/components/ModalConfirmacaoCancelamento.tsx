import { useRef } from 'react';
import { useModalFoco } from '../../infrastructure/services/use-modal-foco.ts';

interface ModalConfirmacaoCancelamentoProps {
  cancelando: boolean;
  onCancelar: () => void;
  onConfirmar: () => void;
}

/**
 * Modal de confirmacao explicita antes de cancelar uma sessao ativa de Discovery (transicao imutavel).
 */
export default function ModalConfirmacaoCancelamento({
  cancelando,
  onCancelar,
  onConfirmar,
}: ModalConfirmacaoCancelamentoProps) {
  const dialogRef = useRef<HTMLElement>(null);
  const botaoVoltarRef = useRef<HTMLButtonElement>(null);

  useModalFoco({
    dialogRef,
    focoInicialRef: botaoVoltarRef,
    bloqueado: cancelando,
    onFechar: onCancelar,
  });

  return (
    <div
      className="discovery-modal-backdrop"
      onClick={(evento) => {
        if (evento.target === evento.currentTarget && !cancelando) {
          onCancelar();
        }
      }}
    >
      <section
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="discovery-cancelar-titulo"
        className="discovery-modal"
      >
        <header className="discovery-modal-cabecalho">
          <h2 id="discovery-cancelar-titulo" className="discovery-modal-titulo">
            Cancelar sessão de Discovery
          </h2>
          <button
            type="button"
            className="discovery-btn-icone"
            aria-label="Fechar modal"
            disabled={cancelando}
            onClick={onCancelar}
          >
            <svg
              width="18"
              height="18"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="M18 6 6 18" />
              <path d="m6 6 12 12" />
            </svg>
          </button>
        </header>

        <p className="discovery-modal-texto">
          Deseja cancelar a entrevista atual? O histórico ficará preservado como{' '}
          <strong>cancelado</strong> e você poderá iniciar uma nova sessão (inclusive em
          outro modo de execução).
        </p>

        <footer className="discovery-modal-rodape">
          <button
            ref={botaoVoltarRef}
            type="button"
            className="discovery-btn-secundario"
            disabled={cancelando}
            onClick={onCancelar}
          >
            Continuar Entrevista
          </button>
          <button
            type="button"
            className="discovery-btn-perigo"
            disabled={cancelando}
            onClick={onConfirmar}
          >
            {cancelando ? 'Cancelando...' : 'Confirmar Cancelamento'}
          </button>
        </footer>
      </section>
    </div>
  );
}
