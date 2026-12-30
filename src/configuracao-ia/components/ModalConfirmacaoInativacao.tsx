import { useEffect, useRef } from 'react';
import {
  MAPA_PROVEDORES_IA,
  type ConfiguracaoIaResponse,
} from '../types/configuracao-ia.ts';

interface ModalConfirmacaoInativacaoProps {
  configuracao: ConfiguracaoIaResponse;
  inativando: boolean;
  onCancelar: () => void;
  onConfirmar: () => void;
}

const SELETOR_FOCAVEIS =
  'button:not([disabled]), input:not([disabled]), [tabindex]:not([tabindex="-1"])';

/**
 * Modal de confirmacao explicita antes de inativar uma configuracao de IA.
 */
export default function ModalConfirmacaoInativacao({
  configuracao,
  inativando,
  onCancelar,
  onConfirmar,
}: ModalConfirmacaoInativacaoProps) {
  const metadados = MAPA_PROVEDORES_IA[configuracao.provedor];
  const dialogRef = useRef<HTMLElement>(null);
  const botaoCancelarRef = useRef<HTMLButtonElement>(null);
  const inativandoRef = useRef(false);
  const onCancelarRef = useRef(onCancelar);

  useEffect(() => {
    inativandoRef.current = inativando;
  }, [inativando]);

  useEffect(() => {
    onCancelarRef.current = onCancelar;
  }, [onCancelar]);

  useEffect(() => {
    const focoAnterior = document.activeElement as HTMLElement | null;
    botaoCancelarRef.current?.focus();

    function aoPressionarTecla(evento: KeyboardEvent) {
      if (evento.key === 'Escape' && !inativandoRef.current) {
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
      className="byok-modal-backdrop"
      onClick={(evento) => {
        if (evento.target === evento.currentTarget && !inativando) {
          onCancelar();
        }
      }}
    >
      <section
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="byok-inativar-titulo"
        className="byok-modal"
      >
        <header className="byok-modal-cabecalho">
          <h2 id="byok-inativar-titulo" className="byok-modal-titulo">
            Inativar provedor
          </h2>
          <button
            type="button"
            className="byok-btn-icone"
            aria-label="Fechar modal"
            disabled={inativando}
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

        <p className="byok-modal-texto">
          Deseja inativar <strong>{metadados.nomeExibicao}</strong> (
          <span className="codigo-mono">{configuracao.modeloPadrao}</span>)? Ele será removido da
          lista ativa do seu workspace, mas o histórico será preservado.
        </p>

        <footer className="byok-modal-rodape">
          <button
            ref={botaoCancelarRef}
            type="button"
            className="byok-btn-secundario byok-btn-modal-secundario"
            disabled={inativando}
            onClick={onCancelar}
          >
            Cancelar
          </button>
          <button
            type="button"
            className="byok-btn-perigo"
            disabled={inativando}
            onClick={onConfirmar}
          >
            {inativando ? 'Inativando...' : 'Inativar'}
          </button>
        </footer>
      </section>
    </div>
  );
}
