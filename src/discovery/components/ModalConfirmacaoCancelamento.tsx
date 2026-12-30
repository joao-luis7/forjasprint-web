import { useEffect, useRef } from 'react';

interface ModalConfirmacaoCancelamentoProps {
  cancelando: boolean;
  onCancelar: () => void;
  onConfirmar: () => void;
}

const SELETOR_FOCAVEIS =
  'button:not([disabled]), input:not([disabled]), [tabindex]:not([tabindex="-1"])';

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
  const cancelandoRef = useRef(false);
  const onCancelarRef = useRef(onCancelar);

  useEffect(() => {
    cancelandoRef.current = cancelando;
  }, [cancelando]);

  useEffect(() => {
    onCancelarRef.current = onCancelar;
  }, [onCancelar]);

  useEffect(() => {
    const focoAnterior = document.activeElement as HTMLElement | null;
    botaoVoltarRef.current?.focus();

    function aoPressionarTecla(evento: KeyboardEvent) {
      if (evento.key === 'Escape' && !cancelandoRef.current) {
        onCancelarRef.current();
        return;
      }

      if (evento.key !== 'Tab' || !dialogRef.current) {
        return;
      }

      const focaveis = Array.from(
        dialogRef.current.querySelectorAll<HTMLElement>(SELETOR_FOCAVEIS)
      ).filter((el) => el.offsetParent !== null);

      if (focaveis.length === 0) {
        evento.preventDefault();
        return;
      }

      const primeiro = focaveis[0];
      const ultimo = focaveis[focaveis.length - 1];

      if (evento.shiftKey && document.activeElement === primeiro) {
        evento.preventDefault();
        ultimo.focus();
      } else if (!evento.shiftKey && document.activeElement === ultimo) {
        evento.preventDefault();
        primeiro.focus();
      }
    }

    document.addEventListener('keydown', aoPressionarTecla);
    return () => {
      document.removeEventListener('keydown', aoPressionarTecla);
      if (focoAnterior?.isConnected) {
        focoAnterior.focus();
      }
    };
  }, []);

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
