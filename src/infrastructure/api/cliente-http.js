const URL_BASE_API = import.meta.env.VITE_API_URL || 'http://localhost:8080/api/v1';
const CHAVE_TOKEN_SESSAO = 'forjasprint_token_jwt';

export function obterTokenSessao() {
  return sessionStorage.getItem(CHAVE_TOKEN_SESSAO);
}

export function salvarTokenSessao(token) {
  sessionStorage.setItem(CHAVE_TOKEN_SESSAO, token);
}

export function limparTokenSessao() {
  sessionStorage.removeItem(CHAVE_TOKEN_SESSAO);
}

export class ErroApi extends Error {
  constructor(status, erro, mensagem, campos = []) {
    super(mensagem || 'Erro ao comunicar com o servidor.');
    this.name = 'ErroApi';
    this.status = status;
    this.erro = erro;
    this.campos = campos;
  }
}

export async function requisitarApi(caminho, opcoes = {}) {
  const { metodo = 'GET', corpo, headers = {}, autenticado = true } = opcoes;
  const cabecalhos = {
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

  if (resposta.status === 204) {
    return null;
  }

  const dados = await resposta.json().catch(() => null);

  if (!resposta.ok) {
    throw new ErroApi(
      resposta.status,
      dados?.erro || 'ERRO_REQUISICAO',
      dados?.mensagem || 'Nao foi possivel concluir a operacao.',
      dados?.campos || []
    );
  }

  return dados;
}
