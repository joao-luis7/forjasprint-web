import { ErroApi } from '../../infrastructure/api/cliente-http.ts';
import type {
  BlocoCompletudeDefinicao,
  SessaoDiscoveryResponse,
  StatusBlocoCompletude,
} from '../types/discovery.ts';

export const LIMITE_CARACTERES_MENSAGEM_DISCOVERY = 8_000;
const LIMITE_CARACTERES_CONTEXTO_PROMPT = 2_000;

/**
 * Definicao ordenada dos 5 blocos do mapa de completude do PRD exibidos no Discovery.
 */
export const BLOCOS_COMPLETUDE_PRD: readonly BlocoCompletudeDefinicao[] = [
  { chave: 'problema', rotulo: 'Problema e Dor' },
  { chave: 'personas', rotulo: 'Personas' },
  { chave: 'requisitosFuncionais', rotulo: 'Requisitos Funcionais' },
  { chave: 'requisitosNaoFuncionais', rotulo: 'RNFs Verificáveis' },
  { chave: 'regrasNegocio', rotulo: 'Regras de Negócio' },
] as const;

/**
 * Valida texto de contexto inicial ou resposta de turno contra obrigatoriedade e limite da API.
 */
export function validarTextoDiscovery(texto: string, nomeCampo: string): string | null {
  const limpo = texto.trim();
  if (!limpo) {
    return `Informe ${nomeCampo} antes de enviar.`;
  }
  if (limpo.length > LIMITE_CARACTERES_MENSAGEM_DISCOVERY) {
    const campoCapitalizado = nomeCampo.charAt(0).toUpperCase() + nomeCampo.slice(1);
    return `${campoCapitalizado} deve ter no máximo ${LIMITE_CARACTERES_MENSAGEM_DISCOVERY} caracteres.`;
  }
  return null;
}

/**
 * Normaliza status retornado pela API para o conjunto estrito esperado pela UI.
 */
export function normalizarStatusBloco(valor?: string | null): StatusBlocoCompletude {
  const normalizado = (valor ?? '').trim().toUpperCase();
  if (normalizado === 'COMPLETO') {
    return 'COMPLETO';
  }
  if (normalizado === 'EM_ABERTO') {
    return 'EM_ABERTO';
  }
  return 'PENDENTE';
}

/**
 * Converte o status tecnico do bloco em rotulo amigavel em Portugues.
 */
export function obterRotuloStatusBloco(status: StatusBlocoCompletude): string {
  switch (status) {
    case 'COMPLETO':
      return 'Completo';
    case 'EM_ABERTO':
      return 'Em aberto';
    case 'PENDENTE':
      return 'Pendente';
  }
}

/**
 * Extrai ate duas iniciais do nome do usuario para exibicao em avatar circular.
 */
export function obterIniciaisNome(nome?: string): string {
  const limpo = (nome ?? '').trim();
  if (!limpo) {
    return 'CR';
  }
  const partes = limpo.split(/\s+/).filter(Boolean);
  if (partes.length === 1) {
    return partes[0].slice(0, 2).toUpperCase();
  }
  return `${partes[0][0]}${partes[partes.length - 1][0]}`.toUpperCase();
}

/**
 * Monta um resumo compacto da sessao (mapa de completude + historico recente) dentro do
 * limite de 2000 caracteres do endpoint de prompts oficiais do Modo Zero-API.
 */
export function montarContextoPromptZeroApi(sessao: SessaoDiscoveryResponse): string {
  const m = sessao.mapaCompletude;
  const cabecalho = [
    `Turno ${sessao.totalTurnos}.`,
    `Mapa atual (${m.percentualGeral}%):`,
    `problema=${m.problema},`,
    `personas=${m.personas},`,
    `requisitosFuncionais=${m.requisitosFuncionais},`,
    `requisitosNaoFuncionais=${m.requisitosNaoFuncionais},`,
    `regrasNegocio=${m.regrasNegocio}.`,
    'Histórico recente:',
  ].join(' ');

  const ordenadas = [...sessao.mensagens].sort((a, b) => a.ordem - b.ordem || a.id - b.id);
  const linhasSelecionadas: string[] = [];
  let tamanhoAtual = cabecalho.length + 1;

  for (let i = ordenadas.length - 1; i >= 0; i--) {
    const msg = ordenadas[i];
    const papel = msg.papel === 'ASSISTENTE' ? 'IA' : 'USUARIO';
    const texto = msg.conteudo.replace(/\s+/g, ' ').trim();
    const linha = `${papel}: ${texto}`;

    if (tamanhoAtual + linha.length + 1 > LIMITE_CARACTERES_CONTEXTO_PROMPT) {
      const espacoRestante = LIMITE_CARACTERES_CONTEXTO_PROMPT - tamanhoAtual - 4;
      if (linhasSelecionadas.length === 0 && espacoRestante > 20) {
        linhasSelecionadas.unshift(`${linha.slice(0, espacoRestante)}...`);
      }
      break;
    }

    linhasSelecionadas.unshift(linha);
    tamanhoAtual += linha.length + 1;
  }

  return [cabecalho, ...linhasSelecionadas].join('\n').slice(0, LIMITE_CARACTERES_CONTEXTO_PROMPT);
}

/**
 * Traduz erros da API de Discovery ou falha de rede em mensagens claras e acionaveis.
 */
export function obterMensagemErroDiscovery(erro: unknown, mensagemPadrao: string): string {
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

    if (erro.status === 409) {
      return 'Já existe uma sessão de Discovery em andamento para este projeto.';
    }
    if (erro.status === 502) {
      return 'O provedor de IA não respondeu no schema esperado após as retentativas automáticas. Tente novamente ou use o Modo Zero-API.';
    }
    if (erro.status === 404) {
      return 'Projeto ou sessão de Discovery não encontrada.';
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
