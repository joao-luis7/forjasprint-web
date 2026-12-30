import { Link, NavLink } from 'react-router-dom';
import './sidebar-workspace.css';
import './sidebar-projeto.css';

export interface UsuarioResumoSidebarProjeto {
  nome: string;
  email: string;
}

export interface StatusIaSidebarProjeto {
  conectado: boolean;
  rotulo: string;
}

export interface SidebarProjetoProps {
  projetoId: number | null;
  nomeProjeto: string;
  badgeRelease: string | null;
  secaoAtiva: 'discovery' | 'escopo-prd' | 'backlog';
  prdAprovado?: boolean;
  totalHistoriasBacklog?: number | null;
  statusIa: StatusIaSidebarProjeto;
  usuario: UsuarioResumoSidebarProjeto | null;
  onSair: () => void;
}

function obterIniciaisUsuario(nome?: string): string {
  const limpo = (nome ?? '').trim();
  if (!limpo) {
    return 'CR';
  }
  const partes = limpo.split(/\s+/).filter(Boolean);
  if (partes.length === 1) {
    return partes[0].slice(0, 2).toUpperCase();
  }
  return `${partes[0][0]}${partes[partes.length - 1][0]}`.toUpperCase();
}

/**
 * Sidebar Adaptativa Nivel 2 (Contextual de Projeto - 220px, #111315).
 * Desacoplada de modulos de dominio: recebe resumo do projeto, status de IA e sessao via props.
 */
export default function SidebarProjeto({
  projetoId,
  nomeProjeto,
  badgeRelease,
  secaoAtiva,
  prdAprovado = false,
  totalHistoriasBacklog = null,
  statusIa,
  usuario,
  onSair,
}: SidebarProjetoProps) {
  const iniciais = obterIniciaisUsuario(usuario?.nome);

  return (
    <aside className="sidebar-workspace sidebar-projeto" aria-label="Menu do projeto">
      <div className="sidebar-projeto-topo">
        <Link to="/projetos" className="sidebar-projeto-voltar">
          <span aria-hidden="true">←</span>
          <span>Todos os Projetos</span>
        </Link>

        <div className="sidebar-projeto-identidade">
          <h2 className="sidebar-projeto-nome" title={nomeProjeto}>
            {nomeProjeto}
          </h2>
          {badgeRelease ? (
            <span className="sidebar-projeto-release codigo-mono">{badgeRelease}</span>
          ) : null}
        </div>
      </div>

      <nav className="sidebar-projeto-grupos" aria-label="Navegação do projeto">
        <div className="sidebar-projeto-grupo">
          <span className="sidebar-projeto-grupo-titulo">PLANEJAMENTO</span>

          {projetoId !== null ? (
            <NavLink
              to={`/projetos/${projetoId}/discovery`}
              className={`sidebar-item${secaoAtiva === 'discovery' ? ' sidebar-item-ativo' : ''}`}
              aria-current={secaoAtiva === 'discovery' ? 'page' : undefined}
            >
              <span
                className={`sidebar-projeto-ponto${
                  secaoAtiva === 'discovery' ? ' sidebar-projeto-ponto-ativo' : ''
                }`}
                aria-hidden="true"
              />
              <span>Discovery</span>
            </NavLink>
          ) : (
            <span className="sidebar-item sidebar-item-desabilitado" aria-disabled="true">
              <span className="sidebar-projeto-ponto" aria-hidden="true" />
              <span>Discovery</span>
            </span>
          )}

          {projetoId !== null ? (
            <NavLink
              to={`/projetos/${projetoId}/escopo-prd`}
              className={`sidebar-item${secaoAtiva === 'escopo-prd' ? ' sidebar-item-ativo' : ''}`}
              aria-current={secaoAtiva === 'escopo-prd' ? 'page' : undefined}
            >
              <span
                className={`sidebar-projeto-ponto${
                  secaoAtiva === 'escopo-prd' ? ' sidebar-projeto-ponto-ativo' : ''
                }`}
                aria-hidden="true"
              />
              <span>Escopo / PRD</span>
              {prdAprovado ? (
                <span className="sidebar-selo-aprovado" aria-label="Aprovado" title="PRD Aprovado">
                  ✓
                </span>
              ) : null}
            </NavLink>
          ) : (
            <span className="sidebar-item sidebar-item-desabilitado" aria-disabled="true">
              <span className="sidebar-projeto-ponto" aria-hidden="true" />
              <span>Escopo / PRD</span>
            </span>
          )}

          {projetoId !== null ? (
            <NavLink
              to={`/projetos/${projetoId}/backlog`}
              className={`sidebar-item${secaoAtiva === 'backlog' ? ' sidebar-item-ativo' : ''}`}
              aria-current={secaoAtiva === 'backlog' ? 'page' : undefined}
            >
              <span
                className={`sidebar-projeto-ponto${
                  secaoAtiva === 'backlog' ? ' sidebar-projeto-ponto-ativo' : ''
                }`}
                aria-hidden="true"
              />
              <span>Backlog Macro</span>
              {typeof totalHistoriasBacklog === 'number' && totalHistoriasBacklog > 0 ? (
                <span className="sidebar-contador-badge codigo-mono">
                  {totalHistoriasBacklog}
                </span>
              ) : null}
            </NavLink>
          ) : (
            <span className="sidebar-item sidebar-item-desabilitado" aria-disabled="true">
              <span className="sidebar-projeto-ponto" aria-hidden="true" />
              <span>Backlog Macro</span>
            </span>
          )}
        </div>

        <div className="sidebar-projeto-grupo">
          <span className="sidebar-projeto-grupo-titulo">EXECUÇÃO</span>

          <button
            type="button"
            disabled
            className="sidebar-item sidebar-item-desabilitado"
            title="Disponível na Sprint 3 (PB-08)"
          >
            <span>Board Kanban</span>
            <span className="sidebar-etiqueta-breve">Em breve</span>
          </button>

          <button
            type="button"
            disabled
            className="sidebar-item sidebar-item-desabilitado"
            title="Disponível na Faixa 2 (Dia 2 Pós-MVP)"
          >
            <span>Triagem (Inbox)</span>
            <span className="sidebar-etiqueta-breve">Em breve</span>
          </button>
        </div>
      </nav>

      <div className="sidebar-rodape sidebar-projeto-rodape">
        <Link
          to="/configuracoes-ia"
          className="sidebar-projeto-status-ia"
          title="Abrir configurações de IA (BYOK)"
        >
          <span
            className={`sidebar-projeto-ponto${
              statusIa.conectado ? ' sidebar-projeto-ponto-ativo' : ''
            }`}
            aria-hidden="true"
          />
          <span className="sidebar-projeto-status-ia-texto codigo-mono">
            {statusIa.rotulo}
          </span>
        </Link>

        <div className="sidebar-projeto-usuario-linha">
          <div className="sidebar-projeto-avatar" aria-hidden="true">
            {iniciais}
          </div>
          <span className="sidebar-usuario-nome">{usuario?.nome ?? 'Criador'}</span>
          <button
            type="button"
            className="sidebar-projeto-btn-sair"
            onClick={onSair}
            aria-label="Sair da conta"
            title="Sair"
          >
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
          </button>
        </div>
      </div>
    </aside>
  );
}
