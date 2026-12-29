import { requisitarApi } from '../../infrastructure/api/cliente-http.ts';
import { solicitarGeracaoPrd } from '../../infrastructure/services/servico-resumo-prd.ts';
import type {
  AtualizarEscopoPrdRequest,
  EscopoPrdResponse,
  GerarEscopoPrdRequest,
} from '../types/escopo-prd.ts';

function caminhoPrd(projetoId: number): string {
  return `/projetos/${projetoId}/prd`;
}

/**
 * Busca a versao mais recente do Escopo/PRD do projeto, ou null quando a API retorna 204.
 */
export function buscarPrdMaisRecente(projetoId: number): Promise<EscopoPrdResponse | null> {
  return requisitarApi<EscopoPrdResponse | null>(`${caminhoPrd(projetoId)}/atual`, {
    metodo: 'GET',
  });
}

/**
 * Lista todas as versoes ativas do Escopo/PRD ordenadas da mais recente para a mais antiga.
 */
export function listarHistoricoPrd(projetoId: number): Promise<EscopoPrdResponse[]> {
  return requisitarApi<EscopoPrdResponse[]>(caminhoPrd(projetoId), {
    metodo: 'GET',
  });
}

/**
 * Gera uma nova versao validada do Escopo/PRD (BYOK_API ou ZERO_API_MANUAL) concluindo a sessao de Discovery.
 */
export function gerarEscopoPrd(
  projetoId: number,
  dados: GerarEscopoPrdRequest
): Promise<EscopoPrdResponse> {
  return solicitarGeracaoPrd<EscopoPrdResponse>(projetoId, dados);
}

/**
 * Atualiza manualmente os campos e secoes estruturadas de uma versao do Escopo/PRD.
 */
export function atualizarEscopoPrd(
  projetoId: number,
  prdId: number,
  dados: AtualizarEscopoPrdRequest
): Promise<EscopoPrdResponse> {
  return requisitarApi<EscopoPrdResponse>(`${caminhoPrd(projetoId)}/${prdId}`, {
    metodo: 'PUT',
    corpo: dados,
  });
}

/**
 * Marca a versao do Escopo/PRD como aprovada pelo criador (aprovado = true).
 */
export function aprovarEscopoPrd(
  projetoId: number,
  prdId: number
): Promise<EscopoPrdResponse> {
  return requisitarApi<EscopoPrdResponse>(`${caminhoPrd(projetoId)}/${prdId}/aprovar`, {
    metodo: 'PATCH',
  });
}
