import { createContext, useContext } from 'react';

export const ContextoSessao = createContext(null);

export function useSessao() {
  const contexto = useContext(ContextoSessao);
  if (!contexto) {
    throw new Error('useSessao deve ser utilizado dentro de um SessaoProvider.');
  }
  return contexto;
}
