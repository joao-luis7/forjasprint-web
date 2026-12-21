import { ErroApi } from '../../infrastructure/api/cliente-http.js';

const REGEX_EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function normalizarEmail(email) {
  return (email ?? '').trim().toLowerCase();
}

export function validarLogin({ email, senha }) {
  const erros = {};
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

export function validarCadastro({ nome, email, senha }) {
  const erros = {};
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

export function mapearErrosCamposApi(campos, camposPermitidos = []) {
  const erros = {};
  const naoMapeados = [];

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

function ehErroRede(erro) {
  return (
    erro instanceof TypeError &&
    /fetch|network|load failed/i.test(erro.message || '')
  );
}

export function obterMensagemErroAutenticacao(erro, mensagemPadrao) {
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
