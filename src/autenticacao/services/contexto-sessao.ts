import { createContext, useContext } from 'react';
import type { ContextoSessaoValor } from '../types/autenticacao.ts';

/**
 * Contexto React de sessao autenticada (JWT + perfil do criador).
 */
export const ContextoSessao = createContext<ContextoSessaoValor | null>(null);

/**
 * Hook de acesso seguro ao contexto de sessao dentro do SessaoProvider.
 */
export function useSessao(): ContextoSessaoValor {
  const contexto = useContext(ContextoSessao);
  if (!contexto) {
    throw new Error('useSessao deve ser utilizado dentro de um SessaoProvider.');
  }
  return contexto;
}
