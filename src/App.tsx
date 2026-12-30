import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import RotaPrivada from './autenticacao/components/RotaPrivada.tsx';
import SessaoProvider from './autenticacao/components/SessaoProvider.tsx';
import CadastroPage from './autenticacao/pages/CadastroPage.tsx';
import LoginPage from './autenticacao/pages/LoginPage.tsx';
import ConfiguracoesIaPage from './configuracao-ia/pages/ConfiguracoesIaPage.tsx';
import BacklogMacroPage from './backlog/pages/BacklogMacroPage.tsx';
import DiscoveryPage from './discovery/pages/DiscoveryPage.tsx';
import EscopoPrdPage from './escopo-prd/pages/EscopoPrdPage.tsx';
import ProjetosPage from './projetos/pages/ProjetosPage.tsx';
import './autenticacao/assets/css/autenticacao.css';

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
            path="/projetos"
            element={
              <RotaPrivada>
                <ProjetosPage />
              </RotaPrivada>
            }
          />
          <Route
            path="/projetos/:projetoId/discovery"
            element={
              <RotaPrivada>
                <DiscoveryPage />
              </RotaPrivada>
            }
          />
          <Route
            path="/projetos/:projetoId/escopo-prd"
            element={
              <RotaPrivada>
                <EscopoPrdPage />
              </RotaPrivada>
            }
          />
          <Route
            path="/projetos/:projetoId/backlog"
            element={
              <RotaPrivada>
                <BacklogMacroPage />
              </RotaPrivada>
            }
          />
          <Route
            path="/configuracoes-ia"
            element={
              <RotaPrivada>
                <ConfiguracoesIaPage />
              </RotaPrivada>
            }
          />
          <Route
            path="/"
            element={
              <RotaPrivada>
                <Navigate to="/projetos" replace />
              </RotaPrivada>
            }
          />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </SessaoProvider>
  );
}
