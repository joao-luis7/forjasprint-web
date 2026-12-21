import { NavLink } from 'react-router-dom';
import './sidebar-workspace.css';

interface UsuarioResumoSidebar {
  nome: string;
  email: string;
}

interface StatusByokSidebar {
  conectado: boolean;
  descricao?: string;
}

interface SidebarWorkspaceProps {
  rotaAtiva: 'configuracoes-ia' | 'projetos' | 'mcp';
  usuario: UsuarioResumoSidebar | null;
  onSair: () => void;
  statusByok?: StatusByokSidebar;
}

/**
 * Sidebar compartilhada do workspace autenticado (Design System Carvao Neutro + Menta Eletrica).
 * Componente desacoplado de modulos de dominio: recebe usuario, status opcional BYOK e acao de saida via props.
 */
export default function SidebarWorkspace({
  rotaAtiva,
  usuario,
  onSair,
  statusByok,
}: SidebarWorkspaceProps) {
  return (
    <aside className="sidebar-workspace" aria-label="Menu do workspace">
      <div className="sidebar-cabecalho">
        <div className="sidebar-marca">
          <svg className="sidebar-logo" viewBox="0 0 32 32" fill="none" aria-hidden="true">
            <rect width="32" height="32" rx="6" fill="#00F6AC" />
            <path d="M9 10H23V13.5H12.5V15.5H20V19H12.5V23H9V10Z" fill="#050707" />
            <rect x="19" y="19" width="4" height="4" rx="1" fill="#111315" />
          </svg>
          <span className="sidebar-nome-marca">ForjaSprint</span>
        </div>
      </div>

      <nav className="sidebar-navegacao" aria-label="Navegação principal">
        <NavLink
          to="/projetos"
          className={`sidebar-item${rotaAtiva === 'projetos' ? ' sidebar-item-ativo' : ''}`}
          aria-current={rotaAtiva === 'projetos' ? 'page' : undefined}
        >
          <svg
            className="sidebar-icone"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.75"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7Z" />
          </svg>
          <span>Projetos</span>
        </NavLink>

        <NavLink
          to="/configuracoes-ia"
          className={`sidebar-item${rotaAtiva === 'configuracoes-ia' ? ' sidebar-item-ativo' : ''}`}
          aria-current={rotaAtiva === 'configuracoes-ia' ? 'page' : undefined}
        >
          <svg
            className="sidebar-icone"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.75"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="M21 2l-2 2m-7.61 7.61a5.5 5.5 0 1 1-7.778 7.778 5.5 5.5 0 0 1 7.777-7.777Zm0 0L15.5 7.5m0 0l3 3L22 7l-3-3m-3.5 3.5L19 4" />
          </svg>
          <span>IA (BYOK)</span>
          {statusByok?.conectado ? (
            <span
              className="sidebar-indicador-byok"
              role="img"
              title={statusByok.descricao ?? 'Provedor BYOK conectado'}
              aria-label={statusByok.descricao ?? 'Provedor BYOK conectado'}
            />
          ) : null}
        </NavLink>

        <button
          type="button"
          disabled
          className={`sidebar-item sidebar-item-desabilitado${
            rotaAtiva === 'mcp' ? ' sidebar-item-ativo' : ''
          }`}
          title="Disponível na Faixa 2 (Servidor MCP)"
        >
          <svg
            className="sidebar-icone"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.75"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <circle cx="12" cy="5" r="2.5" />
            <circle cx="5" cy="19" r="2.5" />
            <circle cx="19" cy="19" r="2.5" />
            <path d="M12 7.5v4.5M12 12l-5.5 5M12 12l5.5 5" />
          </svg>
          <span>MCP</span>
          <span className="sidebar-etiqueta-breve">Breve</span>
        </button>
      </nav>

      <div className="sidebar-rodape">
        <div className="sidebar-usuario">
          <span className="sidebar-usuario-nome">{usuario?.nome ?? 'Criador'}</span>
          <span className="sidebar-usuario-email">{usuario?.email ?? ''}</span>
        </div>
        <button type="button" className="sidebar-botao-sair" onClick={onSair}>
          <svg
            width="14"
            height="14"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
            <polyline points="16 17 21 12 16 7" />
            <line x1="21" y1="12" x2="9" y2="12" />
          </svg>
          <span>Sair</span>
        </button>
      </div>
    </aside>
  );
}
