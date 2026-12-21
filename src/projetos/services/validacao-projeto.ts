import { ErroApi } from '../../infrastructure/api/cliente-http.ts';
import type { ErroCampoApi } from '../../infrastructure/types/erro-api.ts';
import type { ProjetoRequest, ReleaseResumoResponse } from '../types/projeto.ts';

export type MapaErrosCamposProjeto = Record<string, string | undefined>;

export interface DadosFormularioProjeto {
  nome: string;
  descricao: string;
  stackDeclarada: string;
}

export interface ResultadoMapeamentoErrosProjeto {
  erros: MapaErrosCamposProjeto;
  naoMapeados: string[];
}

/**
 * Valida os campos do formulario de criacao/edicao de projeto antes do envio HTTP.
 */
export function validarFormularioProjeto(
  dados: DadosFormularioProjeto
): MapaErrosCamposProjeto {
  const erros: MapaErrosCamposProjeto = {};
  const nome = dados.nome.trim();
  const descricao = dados.descricao.trim();
  const stack = dados.stackDeclarada.trim();

  if (!nome) {
    erros.nome = 'Nome do projeto é obrigatório.';
  } else if (nome.length > 120) {
    erros.nome = 'Nome do projeto deve ter no máximo 120 caracteres.';
  }

  if (descricao.length > 1000) {
    erros.descricao = 'Descrição deve ter no máximo 1000 caracteres.';
  }

  if (stack.length > 300) {
    erros.stackDeclarada = 'Stack declarada deve ter no máximo 300 caracteres.';
  }

  return erros;
}

/**
 * Monta o payload estrito de ProjetoRequestDTO sem campo id (protecao contra mass assignment).
 * Campos opcionais em branco sao normalizados para null, alinhado ao contrato da API.
 */
export function montarPayloadProjeto(dados: DadosFormularioProjeto): ProjetoRequest {
  const descricao = dados.descricao.trim();
  const stackDeclarada = dados.stackDeclarada.trim();

  return {
    nome: dados.nome.trim(),
    descricao: descricao ? descricao : null,
    stackDeclarada: stackDeclarada ? stackDeclarada : null,
  };
}

/**
 * Mapeia erros de validacao por campo retornados pelo ErrorResponse da API.
 */
export function mapearErrosCamposApiProjeto(
  campos: ErroCampoApi[] | undefined,
  camposPermitidos: readonly string[] = ['nome', 'descricao', 'stackDeclarada']
): ResultadoMapeamentoErrosProjeto {
  const erros: MapaErrosCamposProjeto = {};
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
 * Extrai mensagem amigavel para erros HTTP ou falha de rede.
 */
export function obterMensagemErroProjeto(erro: unknown, mensagemPadrao: string): string {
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

/**
 * Formata a stack declarada separada por virgulas com bullets para leitura limpa em mono.
 */
export function formatarStackResumo(stackDeclarada: string | null): string {
  if (!stackDeclarada) {
    return 'Stack não informada';
  }
  const partes = stackDeclarada
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean);
  return partes.length > 0 ? partes.join(' • ') : 'Stack não informada';
}

/**
 * Formata o rotulo compacto da release ativa (ex.: "v1.0 MVP").
 */
export function formatarBadgeRelease(releaseAtiva: ReleaseResumoResponse | null): string {
  if (!releaseAtiva) {
    return 'Sem release ativa';
  }
  return `${releaseAtiva.versaoSemantica} ${releaseAtiva.nome}`.trim();
}

/**
 * Formata data ISO-8601 no padrao brasileiro DD/MM/AAAA.
 */
export function formatarDataCriacao(iso: string): string {
  const data = new Date(iso);
  if (Number.isNaN(data.getTime())) {
    return 'Data indisponível';
  }
  return new Intl.DateTimeFormat('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  }).format(data);
}
