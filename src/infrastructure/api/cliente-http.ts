import type { ErroCampoApi, ErrorResponseApi } from '../types/erro-api.ts';

const URL_BASE_API: string = import.meta.env?.VITE_API_URL || 'http://localhost:8080/api/v1';
const CHAVE_TOKEN_SESSAO = 'forjasprint_token_jwt';

export interface OpcoesRequisicaoApi {
  metodo?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  corpo?: unknown;
  headers?: Record<string, string>;
  autenticado?: boolean;
}

/**
 * Retorna o token JWT salvo na sessao atual do navegador.
 */
export function obterTokenSessao(): string | null {
  return sessionStorage.getItem(CHAVE_TOKEN_SESSAO);
}

/**
 * Persiste o token JWT em sessionStorage (em vez de localStorage) para encerrar a sessao ao fechar
 * a aba e reduzir a janela de exposicao em caso de XSS.
 */
export function salvarTokenSessao(token: string): void {
  sessionStorage.setItem(CHAVE_TOKEN_SESSAO, token);
}

/**
 * Remove o token JWT da sessao atual.
 */
export function limparTokenSessao(): void {
  sessionStorage.removeItem(CHAVE_TOKEN_SESSAO);
}

/**
 * Erro tipado disparado quando a API retorna status HTTP >= 400.
 */
export class ErroApi extends Error {
  readonly status: number;
  readonly erro: string;
  readonly campos: ErroCampoApi[];
  readonly dados?: unknown;

  constructor(
    status: number,
    erro: string,
    mensagem: string,
    campos: ErroCampoApi[] = [],
    dados?: unknown
  ) {
    super(mensagem || 'Erro ao comunicar com o servidor.');
    this.name = 'ErroApi';
    this.status = status;
    this.erro = erro;
    this.campos = campos;
    this.dados = dados;
  }
}

/**
 * Cliente HTTP centralizado para chamadas REST da aplicacao, com suporte a Bearer token e ErrorResponse.
 */
export async function requisitarApi<T = unknown>(
  caminho: string,
  opcoes: OpcoesRequisicaoApi = {}
): Promise<T> {
  const { metodo = 'GET', corpo, headers = {}, autenticado = true } = opcoes;
  const cabecalhos: Record<string, string> = {
    Accept: 'application/json',
    ...headers,
  };

  if (corpo !== undefined) {
    cabecalhos['Content-Type'] = 'application/json';
  }

  if (autenticado) {
    const token = obterTokenSessao();
    if (token) {
      cabecalhos.Authorization = `Bearer ${token}`;
    }
  }

  const resposta = await fetch(`${URL_BASE_API}${caminho}`, {
    method: metodo,
    headers: cabecalhos,
    body: corpo !== undefined ? JSON.stringify(corpo) : undefined,
  });

  // 204 No Content nao possui corpo; chamar resposta.json() lancaria SyntaxError.
  if (resposta.status === 204) {
    return null as T;
  }

  // Fallback para null evita crash quando um proxy/gateway retorna erro em HTML ou corpo vazio.
  const dados = (await resposta.json().catch(() => null)) as ErrorResponseApi | T | null;

  if (!resposta.ok) {
    const erroApi = dados as ErrorResponseApi | null;
    throw new ErroApi(
      resposta.status,
      erroApi?.erro || 'ERRO_REQUISICAO',
      erroApi?.mensagem || 'Nao foi possivel concluir a operacao.',
      erroApi?.campos || [],
      dados ?? undefined
    );
  }

  return dados as T;
}

const FALLBACK_GENERICO_CLIENTE = 'Nao foi possivel concluir a operacao.';

/**
 * Extrai mensagem amigavel e acionavel de ErroApi, falhas de rede (TypeError) ou erros genericos.
 * Modulos passam apenas o mapa de mensagens especificas por status HTTP.
 */
export function extrairMensagemErroApi(
  erro: unknown,
  mensagemPadrao: string,
  mensagensPorStatus: Readonly<Record<number, string>> = {}
): string {
  if (erro instanceof ErroApi) {
    if (erro.campos.length > 0) {
      const mensagensCampos = erro.campos
        .map((item) => item?.mensagem?.trim())
        .filter((msg): msg is string => Boolean(msg));
      if (mensagensCampos.length > 0) {
        return mensagensCampos.join(' ');
      }
    }

    if (erro.message && erro.message !== FALLBACK_GENERICO_CLIENTE) {
      return erro.message;
    }

    const mensagemStatus = mensagensPorStatus[erro.status];
    if (mensagemStatus) {
      return mensagemStatus;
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
