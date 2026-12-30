import { useRef } from 'react';
import { useModalFoco } from '../../infrastructure/services/use-modal-foco.ts';
import type { ProjetoResponse } from '../types/projeto.ts';

interface ModalConfirmacaoArquivamentoProps {
  projeto: ProjetoResponse;
  arquivando: boolean;
  onCancelar: () => void;
  onConfirmar: () => void;
}

/**
 * Modal de confirmacao explicita antes de arquivar logicamente um projeto (soft delete).
 */
export default function ModalConfirmacaoArquivamento({
  projeto,
  arquivando,
  onCancelar,
  onConfirmar,
}: ModalConfirmacaoArquivamentoProps) {
  const dialogRef = useRef<HTMLElement>(null);
  const botaoCancelarRef = useRef<HTMLButtonElement>(null);

  useModalFoco({
    dialogRef,
    focoInicialRef: botaoCancelarRef,
    bloqueado: arquivando,
    onFechar: onCancelar,
  });

  return (
    <div
      className="projetos-modal-backdrop"
      onClick={(evento) => {
        if (evento.target === evento.currentTarget && !arquivando) {
          onCancelar();
        }
      }}
    >
      <section
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="projetos-arquivar-titulo"
        className="projetos-modal"
      >
        <header className="projetos-modal-cabecalho">
          <h2 id="projetos-arquivar-titulo" className="projetos-modal-titulo">
            Arquivar projeto
          </h2>
          <button
            type="button"
            className="projetos-btn-icone"
            aria-label="Fechar modal"
            disabled={arquivando}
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

        <p className="projetos-modal-texto">
          Deseja arquivar <strong>{projeto.nome}</strong>? Ele sairá da aba{' '}
          <strong>Ativos</strong> e ficará preservado na aba{' '}
          <strong>Arquivados</strong> sem exclusão do histórico.
        </p>

        <footer className="projetos-modal-rodape">
          <button
            ref={botaoCancelarRef}
            type="button"
            className="projetos-btn-secundario"
            disabled={arquivando}
            onClick={onCancelar}
          >
            Cancelar
          </button>
          <button
            type="button"
            className="projetos-btn-perigo"
            disabled={arquivando}
            onClick={onConfirmar}
          >
            {arquivando ? 'Arquivando...' : 'Arquivar'}
          </button>
        </footer>
      </section>
    </div>
  );
}
