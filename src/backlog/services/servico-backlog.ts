import { requisitarApi } from '../../infrastructure/api/cliente-http.ts';
import type {
  AprovarHistoriasRequest,
  BacklogMacroResponse,
  EstruturarHistoriaIaRequest,
  GerarBacklogMacroRequest,
  HistoriaRequest,
  HistoriaResponse,
  RascunhoHistoriaResponse,
} from '../types/backlog.ts';

function caminhoBacklog(projetoId: number): string {
  return `/projetos/${projetoId}/backlog`;
}

/**
 * Carrega o Backlog Macro ativo do projeto agrupado por Epicos e Historias.
 */
export function obterBacklogMacro(projetoId: number): Promise<BacklogMacroResponse> {
  return requisitarApi<BacklogMacroResponse>(caminhoBacklog(projetoId), {
    metodo: 'GET',
  });
}

/**
 * Gera o Backlog Macro via BYOK_API ou ZERO_API_MANUAL substituindo logicamente o lote anterior.
 */
export function gerarBacklogMacro(
  projetoId: number,
  dados: GerarBacklogMacroRequest
): Promise<BacklogMacroResponse> {
  return requisitarApi<BacklogMacroResponse>(`${caminhoBacklog(projetoId)}/gerar`, {
    metodo: 'POST',
    corpo: dados,
  });
}

/**
 * Solicita rascunho editavel INVEST + BDD via BYOK sem persistir no banco.
 */
export function estruturarHistoriaComIa(
  projetoId: number,
  dados: EstruturarHistoriaIaRequest
): Promise<RascunhoHistoriaResponse> {
  return requisitarApi<RascunhoHistoriaResponse>(
    `${caminhoBacklog(projetoId)}/historias/estruturar-ia`,
    {
      metodo: 'POST',
      corpo: dados,
    }
  );
}

/**
 * Cria manualmente (ou a partir de rascunho revisado) uma nova Historia vinculada a um Epico.
 */
export function criarHistoria(
  projetoId: number,
  dados: HistoriaRequest
): Promise<HistoriaResponse> {
  return requisitarApi<HistoriaResponse>(`${caminhoBacklog(projetoId)}/historias`, {
    metodo: 'POST',
    corpo: dados,
  });
}

/**
 * Atualiza detalhes de uma Historia existente (retorna aprovada = false para nova revisao).
 */
export function atualizarHistoria(
  projetoId: number,
  historiaId: number,
  dados: HistoriaRequest
): Promise<HistoriaResponse> {
  return requisitarApi<HistoriaResponse>(
    `${caminhoBacklog(projetoId)}/historias/${historiaId}`,
    {
      metodo: 'PUT',
      corpo: dados,
    }
  );
}

/**
 * Aprova uma ou mais historias em lote liberando selecao para Montagem de Sprint (DOM-04).
 */
export function aprovarHistorias(
  projetoId: number,
  dados: AprovarHistoriasRequest
): Promise<BacklogMacroResponse> {
  return requisitarApi<BacklogMacroResponse>(`${caminhoBacklog(projetoId)}/aprovar`, {
    metodo: 'PATCH',
    corpo: dados,
  });
}

/**
 * Arquiva logicamente (soft delete) uma Historia preservando historico (DOM-02).
 */
export function arquivarHistoria(projetoId: number, historiaId: number): Promise<null> {
  return requisitarApi<null>(`${caminhoBacklog(projetoId)}/historias/${historiaId}`, {
    metodo: 'DELETE',
  });
}
