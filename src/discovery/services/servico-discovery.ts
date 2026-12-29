import { requisitarApi } from '../../infrastructure/api/cliente-http.ts';
import type {
  IniciarSessaoDiscoveryRequest,
  ResponderTurnoDiscoveryRequest,
  SessaoDiscoveryResponse,
} from '../types/discovery.ts';

function caminhoSessoes(projetoId: number): string {
  return `/projetos/${projetoId}/discovery/sessoes`;
}

/**
 * Busca a sessao de Discovery EM_ANDAMENTO do projeto, ou null quando a API retorna 204 No Content.
 */
export function buscarSessaoDiscoveryAtiva(
  projetoId: number
): Promise<SessaoDiscoveryResponse | null> {
  return requisitarApi<SessaoDiscoveryResponse | null>(`${caminhoSessoes(projetoId)}/ativa`, {
    metodo: 'GET',
  });
}

/**
 * Lista o historico de sessoes de Discovery do projeto ordenadas da mais recente para a mais antiga.
 */
export function listarHistoricoDiscovery(
  projetoId: number
): Promise<SessaoDiscoveryResponse[]> {
  return requisitarApi<SessaoDiscoveryResponse[]>(caminhoSessoes(projetoId), {
    metodo: 'GET',
  });
}

/**
 * Inicia uma nova sessao adaptativa de Discovery (BYOK_API ou ZERO_API_MANUAL).
 */
export function iniciarSessaoDiscovery(
  projetoId: number,
  dados: IniciarSessaoDiscoveryRequest
): Promise<SessaoDiscoveryResponse> {
  return requisitarApi<SessaoDiscoveryResponse>(caminhoSessoes(projetoId), {
    metodo: 'POST',
    corpo: dados,
  });
}

/**
 * Registra um novo turno na sessao ativa (resposta do usuario e/ou JSON validado no Modo Zero-API).
 */
export function registrarTurnoDiscovery(
  projetoId: number,
  sessaoId: number,
  dados: ResponderTurnoDiscoveryRequest
): Promise<SessaoDiscoveryResponse> {
  return requisitarApi<SessaoDiscoveryResponse>(
    `${caminhoSessoes(projetoId)}/${sessaoId}/turnos`,
    {
      metodo: 'POST',
      corpo: dados,
    }
  );
}

/**
 * Cancela a sessao de Discovery ativa (transicao imutavel para CANCELADA).
 */
export function cancelarSessaoDiscovery(
  projetoId: number,
  sessaoId: number
): Promise<SessaoDiscoveryResponse> {
  return requisitarApi<SessaoDiscoveryResponse>(
    `${caminhoSessoes(projetoId)}/${sessaoId}/cancelar`,
    {
      metodo: 'POST',
    }
  );
}
