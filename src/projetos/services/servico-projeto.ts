import { requisitarApi } from '../../infrastructure/api/cliente-http.ts';
import type {
  ProjetoRequest,
  ProjetoResponse,
  StatusProjeto,
} from '../types/projeto.ts';

const RECURSO_PROJETOS = '/projetos';

/**
 * Lista os projetos do usuario autenticado filtrados por status (ATIVO ou ARQUIVADO).
 */
export function listarProjetos(status: StatusProjeto = 'ATIVO'): Promise<ProjetoResponse[]> {
  const parametros = new URLSearchParams({ status });
  return requisitarApi<ProjetoResponse[]>(`${RECURSO_PROJETOS}?${parametros.toString()}`, {
    metodo: 'GET',
  });
}

/**
 * Busca os detalhes de um projeto especifico pertencente ao usuario autenticado.
 */
export function buscarProjetoPorId(id: number): Promise<ProjetoResponse> {
  return requisitarApi<ProjetoResponse>(`${RECURSO_PROJETOS}/${id}`, {
    metodo: 'GET',
  });
}

/**
 * Resolve a rota inicial ao abrir um projeto (atualmente Discovery; evoluira no PB-05 para checar PRD).
 */
export function obterRotaInicialProjeto(projetoId: number): string {
  return `/projetos/${projetoId}/discovery`;
}

/**
 * Cria um novo projeto no workspace (backend gera automaticamente a Release v1.0 - MVP).
 */
export function criarProjeto(dados: ProjetoRequest): Promise<ProjetoResponse> {
  return requisitarApi<ProjetoResponse>(RECURSO_PROJETOS, {
    metodo: 'POST',
    corpo: dados,
  });
}

/**
 * Atualiza os dados editaveis de um projeto existente pertencente ao usuario.
 */
export function atualizarProjeto(
  id: number,
  dados: ProjetoRequest
): Promise<ProjetoResponse> {
  return requisitarApi<ProjetoResponse>(`${RECURSO_PROJETOS}/${id}`, {
    metodo: 'PUT',
    corpo: dados,
  });
}

/**
 * Arquiva logicamente (soft delete) um projeto do usuario sem exclusao fisica.
 */
export function arquivarProjeto(id: number): Promise<ProjetoResponse | null> {
  return requisitarApi<ProjetoResponse | null>(`${RECURSO_PROJETOS}/${id}/arquivar`, {
    metodo: 'PATCH',
  });
}
