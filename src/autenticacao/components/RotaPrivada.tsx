import type { ReactNode } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useSessao } from '../services/contexto-sessao.ts';
import '../assets/css/autenticacao.css';

interface RotaPrivadaProps {
  children: ReactNode;
}

/**
 * Guarda de rota privada que exige sessao JWT valida antes de renderizar o conteudo protegido.
 */
export default function RotaPrivada({ children }: RotaPrivadaProps) {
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
