export default function PainelMarca() {
  return (
    <aside className="painel-marca">
      <header className="marca-cabecalho">
        <svg className="marca-logo" viewBox="0 0 32 32" fill="none" aria-hidden="true">
          <rect width="32" height="32" rx="6" fill="#00F6AC" />
          <path d="M9 10H23V13.5H12.5V15.5H20V19H12.5V23H9V10Z" fill="#050707" />
          <rect x="19" y="19" width="4" height="4" rx="1" fill="#111315" />
        </svg>
        <span className="marca-nome">ForjaSprint</span>
      </header>

      <div className="marca-conteudo">
        <h1 className="marca-titulo">Do Discovery ao Kanban com Contratos JSON prontos</h1>
        <p className="marca-descricao">
          Engenharia de produto assistida por IA para times técnicos: entrevistas adaptativas de
          requisitos, backlogs INVEST/BDD e contratos de API fechados antes do primeiro commit.
        </p>

        <div className="marca-selos">
          <span className="selo-tecnico">
            <span className="selo-ponto" aria-hidden="true" />
            BYOK Multi-IA
          </span>
          <span className="selo-tecnico">
            <svg className="selo-icone" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
              <path d="M9 5H7a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2h-2" />
              <rect x="9" y="3" width="6" height="4" rx="1" />
            </svg>
            Modo Zero-API
          </span>
          <span className="selo-tecnico">
            <svg className="selo-icone" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
              <circle cx="12" cy="12" r="3" />
              <circle cx="12" cy="4" r="2" />
              <circle cx="5" cy="18" r="2" />
              <circle cx="19" cy="18" r="2" />
              <path d="M12 6v3M9.5 13.5 6.5 16.5M14.5 13.5l3 3" />
            </svg>
            MCP Ready
          </span>
        </div>
      </div>

      <footer className="marca-rodape">
        <span className="marca-rodape-mono">v1.0-mvp • AES-256-GCM Vault</span>
        <span className="marca-rodape-texto">ForjaSprint Engenharia de Produto</span>
      </footer>
    </aside>
  );
}
