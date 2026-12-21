import { ErroApi } from '../../infrastructure/api/cliente-http.ts';
import type { ErroCampoApi } from '../../infrastructure/types/erro-api.ts';
import type { ConfiguracaoIaRequest, ProvedorIa } from '../types/configuracao-ia.ts';

export type MapaErrosCamposIa = Record<string, string | undefined>;

export interface DadosFormularioProvedorIa {
  provedor: ProvedorIa;
  modeloPadrao: string;
  urlBase: string;
  chaveApi: string;
  padraoWorkspace: boolean;
}

export interface ResultadoMapeamentoErrosIa {
  erros: MapaErrosCamposIa;
  naoMapeados: string[];
}

function ehUrlHttpValida(valor: string): boolean {
  try {
    const url = new URL(valor);
    return (url.protocol === 'http:' || url.protocol === 'https:') && Boolean(url.hostname);
  } catch {
    return false;
  }
}

/**
 * Valida os campos do formulario adaptativo de provedor de IA antes da requisicao HTTP.
 */
export function validarFormularioProvedorIa(
  dados: DadosFormularioProvedorIa,
  chaveObrigatoria: boolean
): MapaErrosCamposIa {
  const erros: MapaErrosCamposIa = {};
  const modeloNormalizado = dados.modeloPadrao.trim();
  const urlNormalizada = dados.urlBase.trim();
  const chaveNormalizada = dados.chaveApi.trim();

  if (!modeloNormalizado) {
    erros.modeloPadrao = 'Modelo padrão é obrigatório.';
  } else if (modeloNormalizado.length > 120) {
    erros.modeloPadrao = 'Modelo padrão deve ter no máximo 120 caracteres.';
  }

  if (dados.provedor === 'OLLAMA') {
    if (!urlNormalizada) {
      erros.urlBase = 'URL base é obrigatória para Ollama.';
    } else if (!ehUrlHttpValida(urlNormalizada)) {
      erros.urlBase = 'Informe uma URL válida iniciando com http:// ou https://.';
    } else if (urlNormalizada.length > 500) {
      erros.urlBase = 'URL base deve ter no máximo 500 caracteres.';
    }
  } else if (chaveObrigatoria && !chaveNormalizada) {
    erros.chaveApi = 'Chave de API é obrigatória para este provedor.';
  }

  return erros;
}

/**
 * Monta o payload estrito de envio respeitando regras de Ollama e rotacao opcional na edicao.
 */
export function montarPayloadConfiguracaoIa(
  dados: DadosFormularioProvedorIa
): ConfiguracaoIaRequest {
  const ehOllama = dados.provedor === 'OLLAMA';
  const urlLimpa = dados.urlBase.trim();
  const chaveLimpa = dados.chaveApi.trim();

  return {
    provedor: dados.provedor,
    modeloPadrao: dados.modeloPadrao.trim(),
    urlBase: ehOllama && urlLimpa ? urlLimpa : null,
    chaveApi: chaveLimpa ? chaveLimpa : null,
    padraoWorkspace: dados.padraoWorkspace,
  };
}

/**
 * Mapeia erros de validacao por campo retornados pelo ErrorResponse da API.
 */
export function mapearErrosCamposApiIa(
  campos: ErroCampoApi[] | undefined,
  camposPermitidos: readonly string[] = ['provedor', 'modeloPadrao', 'urlBase', 'chaveApi']
): ResultadoMapeamentoErrosIa {
  const erros: MapaErrosCamposIa = {};
  const naoMapeados: string[] = [];

  if (!Array.isArray(campos)) {
    return { erros, naoMapeados };
  }

  const permitidos = new Set(camposPermitidos);

  for (const item of campos) {
    if (!item?.mensagem) {
      continue;
    }
    if (item.campo && permitidos.has(item.campo)) {
      if (!erros[item.campo]) {
        erros[item.campo] = item.mensagem;
      }
    } else {
      naoMapeados.push(item.mensagem);
    }
  }

  return { erros, naoMapeados };
}

/**
 * Extrai mensagem amigavel para erros HTTP (incluindo 422 e 502 do teste) ou falha de rede.
 */
export function obterMensagemErroConfiguracaoIa(erro: unknown, mensagemPadrao: string): string {
  if (erro instanceof ErroApi) {
    return erro.message || mensagemPadrao;
  }
  if (erro instanceof TypeError) {
    return 'Não foi possível conectar ao servidor. Verifique se a API está em execução.';
  }
  if (erro instanceof Error && erro.message) {
    return erro.message;
  }
  return mensagemPadrao;
}
