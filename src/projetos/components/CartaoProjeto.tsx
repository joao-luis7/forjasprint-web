import { useEffect, useRef, useState, type KeyboardEvent as ReactKeyboardEvent } from 'react';
import {
  formatarBadgeRelease,
  formatarDataCriacao,
  formatarStackResumo,
} from '../services/validacao-projeto.ts';
import type { ProjetoResponse } from '../types/projeto.ts';

interface CartaoProjetoProps {
  projeto: ProjetoResponse;
  onAbrir: (projeto: ProjetoResponse) => void;
  onEditar: (projeto: ProjetoResponse) => void;
  onSolicitarArquivamento: (projeto: ProjetoResponse) => void;
}

/**
 * Card enxuto de projeto no dashboard (max. 5 metadados visiveis - Lei de Miller).
 * Projetos arquivados sao exibidos em modo somente leitura (sem menu de acoes nem navegacao).
 */
export default function CartaoProjeto({
  projeto,
  onAbrir,
  onEditar,
  onSolicitarArquivamento,
}: CartaoProjetoProps) {
  const [menuAberto, setMenuAberto] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const botaoMenuRef = useRef<HTMLButtonElement>(null);
  const popoverRef = useRef<HTMLDivElement>(null);

  const ehArquivado = projeto.status === 'ARQUIVADO';
  const textoBadge = ehArquivado
    ? 'Arquivado'
    : formatarBadgeRelease(projeto.releaseAtiva);

  useEffect(() => {
    if (!menuAberto) {
      return;
    }

    const primeiroItem = popoverRef.current?.querySelector<HTMLButtonElement>('[role="menuitem"]');
    primeiroItem?.focus();

    function aoClicarFora(evento: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(evento.target as Node)) {
        setMenuAberto(false);
      }
    }

    function aoPressionarTecla(evento: KeyboardEvent) {
      if (evento.key === 'Escape') {
        setMenuAberto(false);
        botaoMenuRef.current?.focus();
      }
    }

    document.addEventListener('mousedown', aoClicarFora);
    document.addEventListener('keydown', aoPressionarTecla);
    return () => {
      document.removeEventListener('mousedown', aoClicarFora);
      document.removeEventListener('keydown', aoPressionarTecla);
    };
  }, [menuAberto]);

  function aoNavegarNoMenu(evento: ReactKeyboardEvent<HTMLDivElement>) {
    if (evento.key !== 'ArrowDown' && evento.key !== 'ArrowUp') {
      return;
    }
    const itens = Array.from(
      popoverRef.current?.querySelectorAll<HTMLButtonElement>('[role="menuitem"]') ?? []
    );
    if (itens.length === 0) {
      return;
    }
    evento.preventDefault();
    const indiceAtual = itens.indexOf(document.activeElement as HTMLButtonElement);
    const proximoIndice =
      evento.key === 'ArrowDown'
        ? (indiceAtual + 1) % itens.length
        : (indiceAtual - 1 + itens.length) % itens.length;
    itens[proximoIndice]?.focus();
  }

  function aoPressionarCard(evento: ReactKeyboardEvent<HTMLElement>) {
    if (ehArquivado) {
      return;
    }
    if (evento.target !== evento.currentTarget) {
      return;
    }
    if (evento.key === 'Enter' || evento.key === ' ') {
      evento.preventDefault();
      onAbrir(projeto);
    }
  }

  return (
    <article
      className={`projetos-card${
        ehArquivado ? ' projetos-card-arquivado' : ' projetos-card-clicavel'
      }`}
      role={!ehArquivado ? 'button' : undefined}
      tabIndex={!ehArquivado ? 0 : undefined}
      aria-label={!ehArquivado ? `Abrir projeto ${projeto.nome}` : undefined}
      onClick={!ehArquivado ? () => onAbrir(projeto) : undefined}
      onKeyDown={aoPressionarCard}
    >
      <div className="projetos-card-corpo">
        <div className="projetos-card-topo">
          <h2 className="projetos-card-titulo">{projeto.nome}</h2>

          {!ehArquivado ? (
            <div
              className="projetos-menu-container"
              ref={menuRef}
              onClick={(evento) => evento.stopPropagation()}
              onKeyDown={(evento) => evento.stopPropagation()}
              onBlur={(evento) => {
                if (
                  menuAberto &&
                  !menuRef.current?.contains(evento.relatedTarget as Node | null)
                ) {
                  setMenuAberto(false);
                }
              }}
            >
              <button
                ref={botaoMenuRef}
                type="button"
                className="projetos-btn-icone"
                aria-label={`Opções de ${projeto.nome}`}
                aria-haspopup="menu"
                aria-expanded={menuAberto}
                onClick={() => setMenuAberto((aberto) => !aberto)}
              >
                <svg
                  width="18"
                  height="18"
                  viewBox="0 0 24 24"
                  fill="currentColor"
                  aria-hidden="true"
                >
                  <circle cx="5" cy="12" r="1.8" />
                  <circle cx="12" cy="12" r="1.8" />
                  <circle cx="19" cy="12" r="1.8" />
                </svg>
              </button>

              {menuAberto ? (
                <div
                  ref={popoverRef}
                  className="projetos-menu-popover"
                  role="menu"
                  aria-label={`Ações para ${projeto.nome}`}
                  onKeyDown={aoNavegarNoMenu}
                >
                  <button
                    type="button"
                    role="menuitem"
                    className="projetos-menu-item"
                    onClick={() => {
                      setMenuAberto(false);
                      onEditar(projeto);
                    }}
                  >
                    <svg
                      width="15"
                      height="15"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="1.8"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      aria-hidden="true"
                    >
                      <path d="M12 20h9" />
                      <path d="M16.5 3.5a2.12 2.12 0 1 1 3 3L7 19l-4 1 1-4Z" />
                    </svg>
                    <span>Editar projeto</span>
                  </button>

                  <button
                    type="button"
                    role="menuitem"
                    className="projetos-menu-item projetos-menu-item-perigo"
                    onClick={() => {
                      setMenuAberto(false);
                      onSolicitarArquivamento(projeto);
                    }}
                  >
                    <svg
                      width="15"
                      height="15"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="1.8"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      aria-hidden="true"
                    >
                      <rect x="3" y="4" width="18" height="4" rx="1" />
                      <path d="M5 8v10a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8" />
                      <path d="M10 12h4" />
                    </svg>
                    <span>Arquivar projeto</span>
                  </button>
                </div>
              ) : null}
            </div>
          ) : null}
        </div>

        <p className="projetos-card-descricao">
          {projeto.descricao || 'Sem descrição cadastrada.'}
        </p>

        <span
          className={`projetos-badge-release${
            ehArquivado ? ' projetos-badge-arquivado' : ''
          }`}
        >
          {textoBadge}
        </span>

        <p className="projetos-card-stack">
          {formatarStackResumo(projeto.stackDeclarada)}
        </p>
      </div>

      <footer className="projetos-card-rodape">
        <span className="projetos-card-data">
          Criado em {formatarDataCriacao(projeto.criadoEm)}
        </span>
      </footer>
    </article>
  );
}
