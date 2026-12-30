import { useEffect, useId, useRef } from 'react';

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

const SELETOR_FOCAVEIS =
  'button:not([disabled]), [tabindex]:not([tabindex="-1"])';

/**
 * Modal acessivel de confirmacao explicita para arquivamento de historia ou regeracao de backlog.
 */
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
  const processandoRef = useRef(processando);
  const onCancelarRef = useRef(onCancelar);

  useEffect(() => {
    processandoRef.current = processando;
  }, [processando]);

  useEffect(() => {
    onCancelarRef.current = onCancelar;
  }, [onCancelar]);

  useEffect(() => {
    const focoAnterior = document.activeElement as HTMLElement | null;
    btnCancelarRef.current?.focus();

    function aoPressionarTecla(evento: KeyboardEvent) {
      if (evento.key === 'Escape' && !processandoRef.current) {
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
      focoAnterior?.focus();
    };
  }, []);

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
