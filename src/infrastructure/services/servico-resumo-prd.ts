import { extrairMensagemErroApi, requisitarApi } from '../api/cliente-http.ts';
import type { ModoExecucaoIa } from '../types/orquestracao-ia.ts';

export interface SolicitacaoGeracaoPrd {
  sessaoDiscoveryId: number;
  modoExecucao: ModoExecucaoIa;
  jsonExternoValidado: string | null;
}

interface ResumoStatusPrdResponse {
  aprovado: boolean;
}

/**
 * Extrai e valida um identificador numerico de projeto vindo de parametros de rota.
 */
export function extrairProjetoIdValido(valorBruto?: string): number | null {
  if (!valorBruto || !/^\d+$/.test(valorBruto)) {
    return null;
  }
  const numero = Number(valorBruto);
  return Number.isSafeInteger(numero) && numero > 0 ? numero : null;
}

/**
 * Consulta leve do status de aprovacao do Escopo/PRD mais recente para exibicao na Sidebar Nivel 2.
 * Evita dependencia circular entre os modulos irmaos `discovery` e `escopo-prd`.
 */
export async function buscarPrdAprovadoAtual(projetoId: number): Promise<boolean> {
  const resumo = await requisitarApi<ResumoStatusPrdResponse | null>(
    `/projetos/${projetoId}/prd/atual`,
    { metodo: 'GET' }
  );
  return Boolean(resumo?.aprovado);
}

export interface ResumoPrdAprovadoNavegacao {
  id: number;
  versao: number;
  aprovado: boolean;
  problema: string;
  necessidade: string;
  visao: string;
  conteudoEstruturado?: {
    requisitosFuncionais?: Array<{ codigo: string; descricao: string; faixa: string }>;
    regrasNegocio?: Array<{ codigo: string; descricao: string }>;
    foraDoEscopoMvp?: string[];
  };
}

interface ResumoContagemBacklogResponse {
  totalHistorias: number;
}

/**
 * Busca o Escopo/PRD aprovado mais recente do projeto (mesmo que exista rascunho posterior nao aprovado).
 */
export async function buscarPrdAprovadoResumo(
  projetoId: number
): Promise<ResumoPrdAprovadoNavegacao | null> {
  const historico = await requisitarApi<ResumoPrdAprovadoNavegacao[]>(
    `/projetos/${projetoId}/prd`,
    { metodo: 'GET' }
  );
  if (!Array.isArray(historico)) {
    return null;
  }
  return historico.find((item) => item.aprovado) ?? null;
}

/**
 * Consulta leve da quantidade total de historias ativas no Backlog Macro para exibicao na Sidebar Nivel 2.
 */
export async function buscarTotalHistoriasBacklog(projetoId: number): Promise<number> {
  const resumo = await requisitarApi<ResumoContagemBacklogResponse | null>(
    `/projetos/${projetoId}/backlog`,
    { metodo: 'GET' }
  );
  return typeof resumo?.totalHistorias === 'number' ? resumo.totalHistorias : 0;
}

/**
 * Dispara geracao validada do Escopo/PRD a partir de uma sessao de Discovery.
 */
export function solicitarGeracaoPrd<TResponse>(
  projetoId: number,
  dados: SolicitacaoGeracaoPrd
): Promise<TResponse> {
  return requisitarApi<TResponse>(`/projetos/${projetoId}/prd/gerar`, {
    metodo: 'POST',
    corpo: dados,
  });
}

/**
 * Traduz erros HTTP da geracao/consulta de Escopo/PRD em mensagens legiveis ao usuario.
 */
export function obterMensagemErroGeracaoPrd(erro: unknown, mensagemPadrao: string): string {
  return extrairMensagemErroApi(erro, mensagemPadrao, {
    404: 'Projeto ou versão de Escopo/PRD não encontrada.',
    422: 'A resposta da IA não atendeu ao schema oficial do PRD após as retentativas automáticas. Sua sessão de Discovery foi preservada; tente novamente ou use o Modo Zero-API.',
    502: 'O provedor de IA configurado falhou ao gerar o PRD. Sua sessão de Discovery foi preservada; tente novamente ou use o Modo Zero-API.',
  });
}
