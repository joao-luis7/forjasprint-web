import { ErroApi } from '../../infrastructure/api/cliente-http.ts';
import type { ErroCampoApi } from '../../infrastructure/types/erro-api.ts';
import type { CadastroRequest, LoginRequest } from '../types/autenticacao.ts';

const REGEX_EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export type MapaErrosCampos = Record<string, string | undefined>;

export interface ResultadoMapeamentoErros {
  erros: MapaErrosCampos;
  naoMapeados: string[];
}

/**
 * Normaliza e-mail removendo espacos laterais e convertendo para minusculas.
 */
export function normalizarEmail(email?: string): string {
  return (email ?? '').trim().toLowerCase();
}

/**
 * Valida credenciais de login antes do envio HTTP.
 */
export function validarLogin({ email, senha }: LoginRequest): MapaErrosCampos {
  const erros: MapaErrosCampos = {};
  const emailNormalizado = normalizarEmail(email);

  if (!emailNormalizado) {
    erros.email = 'E-mail é obrigatório.';
  } else if (!REGEX_EMAIL.test(emailNormalizado)) {
    erros.email = 'Informe um e-mail válido.';
  }

  if (!senha) {
    erros.senha = 'Senha é obrigatória.';
  }

  return erros;
}

/**
 * Valida dados de cadastro de novo criador (incluindo limite de 72 caracteres/bytes BCrypt).
 */
export function validarCadastro({ nome, email, senha }: CadastroRequest): MapaErrosCampos {
  const erros: MapaErrosCampos = {};
  const nomeNormalizado = (nome ?? '').trim();
  const emailNormalizado = normalizarEmail(email);

  if (!nomeNormalizado) {
    erros.nome = 'Nome é obrigatório.';
  } else if (nomeNormalizado.length > 120) {
    erros.nome = 'Nome deve ter no máximo 120 caracteres.';
  }

  if (!emailNormalizado) {
    erros.email = 'E-mail é obrigatório.';
  } else if (!REGEX_EMAIL.test(emailNormalizado)) {
    erros.email = 'Informe um e-mail válido.';
  } else if (emailNormalizado.length > 255) {
    erros.email = 'E-mail deve ter no máximo 255 caracteres.';
  }

  if (!senha) {
    erros.senha = 'Senha é obrigatória.';
  } else if (senha.length < 8) {
    erros.senha = 'Senha deve ter no mínimo 8 caracteres.';
  } else if (senha.length > 72) {
    erros.senha = 'Senha deve ter no máximo 72 caracteres.';
  }

  return erros;
}

/**
 * Mapeia erros de validacao por campo vindos da API para o estado inline do formulario.
 */
export function mapearErrosCamposApi(
  campos: ErroCampoApi[] | undefined,
  camposPermitidos: readonly string[] = []
): ResultadoMapeamentoErros {
  const erros: MapaErrosCampos = {};
  const naoMapeados: string[] = [];

  if (!Array.isArray(campos)) {
    return { erros, naoMapeados };
  }

  const permitidos = new Set(camposPermitidos);

  for (const item of campos) {
    if (!item?.mensagem) {
      continue;
    }
    if (item.campo && (permitidos.size === 0 || permitidos.has(item.campo))) {
      if (!erros[item.campo]) {
        erros[item.campo] = item.mensagem;
      }
    } else {
      naoMapeados.push(item.mensagem);
    }
  }

  return { erros, naoMapeados };
}

function ehErroRede(erro: unknown): boolean {
  return (
    erro instanceof TypeError &&
    /fetch|network|load failed/i.test(erro.message || '')
  );
}

/**
 * Extrai mensagem amigavel para erros de autenticacao ou indisponibilidade da API.
 */
export function obterMensagemErroAutenticacao(erro: unknown, mensagemPadrao: string): string {
  if (erro instanceof ErroApi) {
    return erro.message || mensagemPadrao;
  }
  if (ehErroRede(erro)) {
    return 'Não foi possível conectar ao servidor. Verifique se a API está em execução e tente novamente.';
  }
  if (erro instanceof Error && erro.message) {
    return erro.message;
  }
  return mensagemPadrao;
}
