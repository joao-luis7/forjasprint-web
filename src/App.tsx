import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import RotaPrivada from './autenticacao/components/RotaPrivada.tsx';
import SessaoProvider from './autenticacao/components/SessaoProvider.tsx';
import { useSessao } from './autenticacao/services/contexto-sessao.ts';
import CadastroPage from './autenticacao/pages/CadastroPage.tsx';
import LoginPage from './autenticacao/pages/LoginPage.tsx';
import './autenticacao/assets/css/autenticacao.css';

function PaginaInicialAutenticada() {
  const { usuario, sair } = useSessao();

  return (
    <main className="tela-workspace-inicial">
      <section className="cartao-workspace-inicial" aria-labelledby="titulo-workspace">
        <header className="workspace-topo">
          <div className="marca-cabecalho">
            <svg className="marca-logo" viewBox="0 0 32 32" fill="none" aria-hidden="true">
              <rect width="32" height="32" rx="6" fill="#00F6AC" />
              <path d="M9 10H23V13.5H12.5V15.5H20V19H12.5V23H9V10Z" fill="#050707" />
              <rect x="19" y="19" width="4" height="4" rx="1" fill="#111315" />
            </svg>
            <span className="marca-nome">ForjaSprint</span>
          </div>
          <button type="button" className="botao-secundario" onClick={sair}>
            Sair
          </button>
        </header>

        <div className="workspace-usuario">
          <h1 id="titulo-workspace" className="cartao-titulo">
            Olá, {usuario?.nome}
          </h1>
          <span className="workspace-email">{usuario?.email}</span>
        </div>

        <p className="cartao-subtitulo">
          Sessão JWT autenticada e isolada no seu workspace. Próximas entregas: Cofre BYOK (
          <span className="codigo-mono">PB-02</span>) e Projetos (
          <span className="codigo-mono">PB-03</span>).
        </p>
      </section>
    </main>
  );
}

/**
 * Definicao central de rotas SPA da aplicacao ForjaSprint.
 */
export default function App() {
  return (
    <SessaoProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/cadastro" element={<CadastroPage />} />
          <Route
            path="/"
            element={
              <RotaPrivada>
                <PaginaInicialAutenticada />
              </RotaPrivada>
            }
          />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </SessaoProvider>
  );
}
