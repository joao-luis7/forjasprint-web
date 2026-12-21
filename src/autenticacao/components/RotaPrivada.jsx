import { Navigate, useLocation } from 'react-router-dom';
import { useSessao } from '../services/contexto-sessao.js';
import '../assets/css/autenticacao.css';

export default function RotaPrivada({ children }) {
  const { autenticado, carregandoSessao } = useSessao();
  const location = useLocation();

  if (carregandoSessao) {
    return (
      <div className="estado-carregamento-sessao" role="status" aria-live="polite">
        <span className="indicador-carregamento" aria-hidden="true" />
        <span>Validando sessão...</span>
      </div>
    );
  }

  if (!autenticado) {
    const origem = {
      pathname: location.pathname,
      search: location.search,
      hash: location.hash,
    };
    return <Navigate to="/login" replace state={{ origem }} />;
  }

  return children;
}
