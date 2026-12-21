import { useEffect, useRef, useState, type KeyboardEvent as ReactKeyboardEvent } from 'react';
import {
  MAPA_PROVEDORES_IA,
  type ConfiguracaoIaResponse,
  type ResultadoTesteCard,
} from '../types/configuracao-ia.ts';

interface CartaoProvedorIaProps {
  configuracao: ConfiguracaoIaResponse;
  testando: boolean;
  definindoPadrao: boolean;
  resultadoTeste?: ResultadoTesteCard;
  onTestar: (id: number) => void;
  onDefinirPadrao: (id: number) => void;
  onEditar: (configuracao: ConfiguracaoIaResponse) => void;
  onSolicitarInativacao: (configuracao: ConfiguracaoIaResponse) => void;
}

/**
 * Card plano de provedor configurado no Cofre BYOK (max. 5 metadados visiveis - Lei de Miller).
 */
export default function CartaoProvedorIa({
  configuracao,
  testando,
  definindoPadrao,
  resultadoTeste,
  onTestar,
  onDefinirPadrao,
  onEditar,
  onSolicitarInativacao,
}: CartaoProvedorIaProps) {
  const [menuAberto, setMenuAberto] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const botaoMenuRef = useRef<HTMLButtonElement>(null);
  const popoverRef = useRef<HTMLDivElement>(null);

  const metadados = MAPA_PROVEDORES_IA[configuracao.provedor];
  const credencialExibida =
    configuracao.provedor === 'OLLAMA'
      ? configuracao.urlBase ?? configuracao.mascaraChave
      : configuracao.mascaraChave;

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

  return (
    <article className="byok-card">
      <div className="byok-card-info">
        <h2 className="byok-card-nome">{metadados.nomeExibicao}</h2>
        <span className="byok-card-meta">{configuracao.modeloPadrao}</span>
        {credencialExibida ? (
          <span className="byok-card-meta">{credencialExibida}</span>
        ) : null}
        {configuracao.padraoWorkspace ? (
          <span className="byok-badge-padrao">Padrão</span>
        ) : null}
      </div>

      <div className="byok-card-acoes">
        {resultadoTeste ? (
          <span
            className={`byok-status-teste ${
              resultadoTeste.status === 'sucesso' ? 'byok-status-sucesso' : 'byok-status-erro'
            }`}
            role="status"
            title={resultadoTeste.mensagem}
          >
            <span
              className={`byok-status-ponto${
                resultadoTeste.status === 'erro' ? ' byok-status-ponto-erro' : ''
              }`}
              aria-hidden="true"
            />
            <span className="byok-status-texto">
              {resultadoTeste.status === 'sucesso'
                ? `${resultadoTeste.latenciaMs ?? 0}ms • Conectado`
                : resultadoTeste.mensagem}
            </span>
          </span>
        ) : null}

        {!configuracao.padraoWorkspace ? (
          <button
            type="button"
            className="byok-btn-fantasma"
            disabled={definindoPadrao}
            onClick={() => onDefinirPadrao(configuracao.id)}
          >
            {definindoPadrao ? 'Definindo...' : 'Definir padrão'}
          </button>
        ) : null}

        <button
          type="button"
          className="byok-btn-secundario"
          disabled={testando}
          onClick={() => onTestar(configuracao.id)}
        >
          {testando ? 'Testando...' : 'Testar Conexão'}
        </button>

        <div className="byok-menu-container" ref={menuRef}>
          <button
            ref={botaoMenuRef}
            type="button"
            className="byok-btn-icone"
            aria-label={`Mais ações para ${metadados.nomeExibicao}`}
            aria-haspopup="menu"
            aria-expanded={menuAberto}
            onClick={() => setMenuAberto((aberto) => !aberto)}
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
              <circle cx="5" cy="12" r="1.8" />
              <circle cx="12" cy="12" r="1.8" />
              <circle cx="19" cy="12" r="1.8" />
            </svg>
          </button>

          {menuAberto ? (
            <div
              ref={popoverRef}
              className="byok-menu-popover"
              role="menu"
              onKeyDown={aoNavegarNoMenu}
            >
              <button
                type="button"
                role="menuitem"
                className="byok-menu-item"
                onClick={() => {
                  setMenuAberto(false);
                  onEditar(configuracao);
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
                <span>Editar / Rotacionar chave</span>
              </button>

              <button
                type="button"
                role="menuitem"
                className="byok-menu-item byok-menu-item-perigo"
                onClick={() => {
                  setMenuAberto(false);
                  onSolicitarInativacao(configuracao);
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
                  <circle cx="12" cy="12" r="9" />
                  <path d="m15 9-6 6" />
                  <path d="m9 9 6 6" />
                </svg>
                <span>Inativar provedor</span>
              </button>
            </div>
          ) : null}
        </div>
      </div>
    </article>
  );
}
