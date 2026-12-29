import { ErroApi, requisitarApi } from '../api/cliente-http.ts';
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
  if (erro instanceof ErroApi) {
    const ehFallbackGenericoCliente = erro.message === 'Nao foi possivel concluir a operacao.';

    if (erro.campos.length > 0) {
      const mensagensCampos = erro.campos
        .map((item) => item?.mensagem?.trim())
        .filter((msg): msg is string => Boolean(msg));
      if (mensagensCampos.length > 0) {
        return mensagensCampos.join(' ');
      }
    }

    if (!ehFallbackGenericoCliente && erro.message) {
      return erro.message;
    }

    if (erro.status === 422) {
      return 'A resposta da IA não atendeu ao schema oficial do PRD após as retentativas automáticas. Sua sessão de Discovery foi preservada; tente novamente ou use o Modo Zero-API.';
    }
    if (erro.status === 502) {
      return 'O provedor de IA configurado falhou ao gerar o PRD. Sua sessão de Discovery foi preservada; tente novamente ou use o Modo Zero-API.';
    }
    if (erro.status === 404) {
      return 'Projeto ou versão de Escopo/PRD não encontrada.';
    }
    return mensagemPadrao;
  }

  if (erro instanceof TypeError) {
    return 'Não foi possível conectar ao servidor. Verifique se a API está em execução.';
  }

  if (erro instanceof Error && erro.message) {
    return erro.message;
  }

  return mensagemPadrao;
}
