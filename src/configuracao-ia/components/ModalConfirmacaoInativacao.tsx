import { useEffect } from 'react';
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

/**
 * Modal de confirmacao explicita antes de inativar (soft delete) uma configuracao de IA.
 */
export default function ModalConfirmacaoInativacao({
  configuracao,
  inativando,
  onCancelar,
  onConfirmar,
}: ModalConfirmacaoInativacaoProps) {
  const metadados = MAPA_PROVEDORES_IA[configuracao.provedor];

  useEffect(() => {
    function aoPressionarTecla(evento: KeyboardEvent) {
      if (evento.key === 'Escape' && !inativando) {
        onCancelar();
      }
    }

    document.addEventListener('keydown', aoPressionarTecla);
    return () => document.removeEventListener('keydown', aoPressionarTecla);
  }, [inativando, onCancelar]);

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
          lista ativa do seu workspace, preservando o histórico no banco (soft delete).
        </p>

        <footer className="byok-modal-rodape">
          <button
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
