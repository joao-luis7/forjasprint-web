import { ErroApi } from '../../infrastructure/api/cliente-http.ts';
import type {
  BlocoCompletudeDefinicao,
  StatusBlocoCompletude,
} from '../types/discovery.ts';

export const LIMITE_CARACTERES_MENSAGEM_DISCOVERY = 8_000;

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
    return `${nomeCampo} deve ter no máximo ${LIMITE_CARACTERES_MENSAGEM_DISCOVERY} caracteres.`;
  }
  return null;
}

/**
 * Normaliza status retornado pela API para o conjunto estrito esperado pela UI.
 */
export function normalizarStatusBloco(valor: string): StatusBlocoCompletude {
  const normalizado = valor.trim().toUpperCase();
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
 * Traduz erros da API de Discovery em mensagens claras e acionaveis para o usuario.
 */
export function obterMensagemErroDiscovery(erro: unknown, mensagemPadrao: string): string {
  if (erro instanceof ErroApi) {
    if (erro.status === 409) {
      return (
        erro.message ||
        'Já existe uma sessão de Discovery em andamento para este projeto.'
      );
    }
    if (erro.status === 502) {
      return (
        erro.message ||
        'O provedor de IA não respondeu no schema esperado após as retentativas automáticas. Tente novamente ou use o Modo Zero-API.'
      );
    }
    if (erro.status === 404) {
      return erro.message || 'Projeto ou sessão de Discovery não encontrada.';
    }
    if (erro.campos.length > 0 && erro.campos[0]?.mensagem) {
      return erro.campos[0].mensagem;
    }
    return erro.message || mensagemPadrao;
  }

  return mensagemPadrao;
}
