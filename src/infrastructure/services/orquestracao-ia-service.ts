import { ErroApi, requisitarApi } from '../api/cliente-http.ts';
import type {
  EtapaGeracaoIa,
  GerarPromptOficialRequest,
  PromptOficialResponse,
  ResultadoValidacaoJsonResponse,
  ValidarJsonExternoRequest,
} from '../types/orquestracao-ia.ts';

const ETAPAS_VALIDAS: ReadonlySet<string> = new Set<EtapaGeracaoIa>([
  'DISCOVERY_TURNO',
  'ESCOPO_PRD',
  'BACKLOG_MACRO',
  'SPRINT',
]);

/**
 * Type guard para identificar respostas 400 estruturadas de validacao JSON Schema
 * (ResultadoValidacaoJsonResponseDTO), distintas do ErrorResponse padrao.
 */
function ehResultadoValidacaoJson(valor: unknown): valor is ResultadoValidacaoJsonResponse {
  if (typeof valor !== 'object' || valor === null) {
    return false;
  }

  const candidato = valor as Record<string, unknown>;
  return (
    typeof candidato.valido === 'boolean' &&
    typeof candidato.etapa === 'string' &&
    ETAPAS_VALIDAS.has(candidato.etapa) &&
    Array.isArray(candidato.errosValidacao) &&
    candidato.errosValidacao.every((item) => typeof item === 'string') &&
    (candidato.promptCorrecao === null || typeof candidato.promptCorrecao === 'string')
  );
}

/**
 * Solicita o prompt oficial contextualizado com JSON Schema embutido para a etapa informada.
 */
export async function gerarPromptOficial(
  projetoId: number,
  payload: GerarPromptOficialRequest
): Promise<PromptOficialResponse> {
  return requisitarApi<PromptOficialResponse>(`/projetos/${projetoId}/ia/prompts-oficiais`, {
    metodo: 'POST',
    corpo: payload,
  });
}

/**
 * Envia o JSON bruto colado pelo usuario para validacao no back-end contra o schema oficial.
 * Quando a API retorna HTTP 400 com errosValidacao/promptCorrecao, devolve o objeto estruturado
 * em vez de lancar excecao para permitir exibicao acionavel na interface.
 */
export async function validarJsonExterno(
  projetoId: number,
  payload: ValidarJsonExternoRequest
): Promise<ResultadoValidacaoJsonResponse> {
  try {
    return await requisitarApi<ResultadoValidacaoJsonResponse>(
      `/projetos/${projetoId}/ia/validar-json`,
      {
        metodo: 'POST',
        corpo: payload,
      }
    );
  } catch (erro) {
    if (
      erro instanceof ErroApi &&
      erro.status === 400 &&
      ehResultadoValidacaoJson(erro.dados) &&
      !erro.dados.valido
    ) {
      return erro.dados;
    }
    throw erro;
  }
}

/**
 * Copia texto para a area de transferencia usando Clipboard API com fallback seguro para
 * ambientes sem suporte assincrono. Retorna true quando a copia foi concluida.
 */
export async function copiarTextoParaAreaTransferencia(texto: string): Promise<boolean> {
  if (!texto) {
    return false;
  }

  try {
    if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
      await navigator.clipboard.writeText(texto);
      return true;
    }
  } catch {
    // Fallback abaixo tenta copiar via execCommand quando clipboard assincrono e bloqueado.
  }

  try {
    const elementoFocadoAnterior =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const areaTemporaria = document.createElement('textarea');
    areaTemporaria.value = texto;
    areaTemporaria.setAttribute('readonly', 'true');
    areaTemporaria.style.position = 'fixed';
    areaTemporaria.style.opacity = '0';
    areaTemporaria.style.pointerEvents = 'none';
    document.body.appendChild(areaTemporaria);
    areaTemporaria.focus();
    areaTemporaria.select();
    areaTemporaria.setSelectionRange(0, texto.length);
    const copiado = document.execCommand('copy');
    document.body.removeChild(areaTemporaria);
    elementoFocadoAnterior?.focus();
    return copiado;
  } catch {
    return false;
  }
}

/**
 * Converte erros de requisicao em mensagem amigavel para exibicao na interface Zero-API.
 */
export function extrairMensagemErroOrquestracao(erro: unknown, fallback: string): string {
  if (erro instanceof ErroApi) {
    if (erro.status === 401) {
      return 'Sua sessão expirou. Faça login novamente.';
    }
    if (erro.status === 404) {
      return 'Projeto não encontrado ou sem permissão de acesso.';
    }
    if (erro.campos.length > 0) {
      return erro.campos.map((campo) => campo.mensagem).join(' ');
    }
    return erro.message || fallback;
  }
  return fallback;
}
