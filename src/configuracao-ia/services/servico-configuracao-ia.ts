import { requisitarApi } from '../../infrastructure/api/cliente-http.ts';
import type {
  ConfiguracaoIaRequest,
  ConfiguracaoIaResponse,
  TesteConexaoIaResponse,
} from '../types/configuracao-ia.ts';

const RECURSO_CONFIGURACOES_IA = '/configuracoes-ia';

/**
 * Lista todas as configuracoes de IA ativas pertencentes ao usuario autenticado.
 */
export function listarConfiguracoesIa(): Promise<ConfiguracaoIaResponse[]> {
  return requisitarApi<ConfiguracaoIaResponse[]>(RECURSO_CONFIGURACOES_IA, {
    metodo: 'GET',
  });
}

/**
 * Cadastra uma nova configuracao de provedor de IA no Cofre BYOK.
 */
export function criarConfiguracaoIa(
  dados: ConfiguracaoIaRequest
): Promise<ConfiguracaoIaResponse> {
  return requisitarApi<ConfiguracaoIaResponse>(RECURSO_CONFIGURACOES_IA, {
    metodo: 'POST',
    corpo: dados,
  });
}

/**
 * Atualiza modelo/URL/padrao e opcionalmente rotaciona a chave de API cifrada.
 */
export function atualizarConfiguracaoIa(
  id: number,
  dados: ConfiguracaoIaRequest
): Promise<ConfiguracaoIaResponse> {
  return requisitarApi<ConfiguracaoIaResponse>(`${RECURSO_CONFIGURACOES_IA}/${id}`, {
    metodo: 'PUT',
    corpo: dados,
  });
}

/**
 * Define uma configuracao de IA como provedor padrao do workspace.
 */
export function definirConfiguracaoIaPadrao(id: number): Promise<ConfiguracaoIaResponse> {
  return requisitarApi<ConfiguracaoIaResponse>(`${RECURSO_CONFIGURACOES_IA}/${id}/padrao`, {
    metodo: 'PATCH',
  });
}

/**
 * Inativa logicamente (soft delete) uma configuracao de IA do usuario.
 */
export function inativarConfiguracaoIa(id: number): Promise<null> {
  return requisitarApi<null>(`${RECURSO_CONFIGURACOES_IA}/${id}/inativar`, {
    metodo: 'PATCH',
  });
}

/**
 * Dispara o teste real de conectividade com o provedor configurado.
 */
export function testarConfiguracaoIa(id: number): Promise<TesteConexaoIaResponse> {
  return requisitarApi<TesteConexaoIaResponse>(`${RECURSO_CONFIGURACOES_IA}/${id}/testar`, {
    metodo: 'POST',
  });
}
