import { ErroApi } from '../../infrastructure/api/cliente-http.ts';
import type { ModoExecucaoIa } from '../../infrastructure/types/orquestracao-ia.ts';
import type {
  PersonaPrd,
  RegraNegocioPrd,
  RequisitoFuncionalPrd,
  RequisitoNaoFuncionalPrd,
} from '../types/escopo-prd.ts';

export const LIMITES_PRD = {
  textoCadeiaValor: 8_000,
  maxPersonas: 50,
  nomePersona: 200,
  dorPersona: 1_000,
  maxItensLista: 100,
  codigoItem: 40,
  descricaoItem: 2_000,
  faixaRf: 60,
  categoriaRnf: 100,
  metricaRnf: 2_000,
  itemForaEscopo: 500,
  itemPremissa: 1_000,
} as const;

export function validarCadeiaValor(
  problema: string,
  necessidade: string,
  visao: string
): string | null {
  const campos: Array<{ rotulo: string; valor: string }> = [
    { rotulo: 'Problema', valor: problema },
    { rotulo: 'Necessidade', valor: necessidade },
    { rotulo: 'Visão do Produto', valor: visao },
  ];

  for (const campo of campos) {
    const limpo = campo.valor.trim();
    if (!limpo) {
      return `O campo ${campo.rotulo} é obrigatório.`;
    }
    if (limpo.length > LIMITES_PRD.textoCadeiaValor) {
      return `${campo.rotulo} não pode exceder ${LIMITES_PRD.textoCadeiaValor} caracteres.`;
    }
  }
  return null;
}

export function validarPersonas(lista: PersonaPrd[]): string | null {
  if (lista.length === 0) {
    return 'Informe ao menos uma persona.';
  }
  if (lista.length > LIMITES_PRD.maxPersonas) {
    return `A lista de personas não pode exceder ${LIMITES_PRD.maxPersonas} itens.`;
  }
  for (let i = 0; i < lista.length; i++) {
    const nome = lista[i].nome.trim();
    const dor = lista[i].dorPrincipal.trim();
    if (!nome) {
      return `Informe o nome da persona #${i + 1}.`;
    }
    if (nome.length > LIMITES_PRD.nomePersona) {
      return `Nome da persona #${i + 1} excede ${LIMITES_PRD.nomePersona} caracteres.`;
    }
    if (!dor) {
      return `Informe a dor principal da persona #${i + 1}.`;
    }
    if (dor.length > LIMITES_PRD.dorPersona) {
      return `Dor principal da persona #${i + 1} excede ${LIMITES_PRD.dorPersona} caracteres.`;
    }
  }
  return null;
}

export function validarRequisitosFuncionais(lista: RequisitoFuncionalPrd[]): string | null {
  if (lista.length === 0) {
    return 'Informe ao menos um requisito funcional.';
  }
  if (lista.length > LIMITES_PRD.maxItensLista) {
    return `A lista de requisitos funcionais não pode exceder ${LIMITES_PRD.maxItensLista} itens.`;
  }
  for (let i = 0; i < lista.length; i++) {
    const codigo = lista[i].codigo.trim();
    const descricao = lista[i].descricao.trim();
    const faixa = lista[i].faixa.trim();
    if (!codigo || codigo.length > LIMITES_PRD.codigoItem) {
      return `Código do RF #${i + 1} é obrigatório (máx. ${LIMITES_PRD.codigoItem} caracteres).`;
    }
    if (!descricao || descricao.length > LIMITES_PRD.descricaoItem) {
      return `Descrição do RF #${i + 1} é obrigatória (máx. ${LIMITES_PRD.descricaoItem} caracteres).`;
    }
    if (!faixa || faixa.length > LIMITES_PRD.faixaRf) {
      return `Faixa do RF #${i + 1} é obrigatória (máx. ${LIMITES_PRD.faixaRf} caracteres).`;
    }
  }
  return null;
}

export function validarRequisitosNaoFuncionais(lista: RequisitoNaoFuncionalPrd[]): string | null {
  if (lista.length === 0) {
    return 'Informe ao menos um requisito não funcional.';
  }
  if (lista.length > LIMITES_PRD.maxItensLista) {
    return `A lista de RNFs não pode exceder ${LIMITES_PRD.maxItensLista} itens.`;
  }
  for (let i = 0; i < lista.length; i++) {
    const codigo = lista[i].codigo.trim();
    const categoria = lista[i].categoria.trim();
    const metrica = lista[i].metrica.trim();
    if (!codigo || codigo.length > LIMITES_PRD.codigoItem) {
      return `Código do RNF #${i + 1} é obrigatório (máx. ${LIMITES_PRD.codigoItem} caracteres).`;
    }
    if (!categoria || categoria.length > LIMITES_PRD.categoriaRnf) {
      return `Categoria do RNF #${i + 1} é obrigatória (máx. ${LIMITES_PRD.categoriaRnf} caracteres).`;
    }
    if (!metrica || metrica.length > LIMITES_PRD.metricaRnf) {
      return `Métrica verificável do RNF #${i + 1} é obrigatória (máx. ${LIMITES_PRD.metricaRnf} caracteres).`;
    }
  }
  return null;
}

export function validarRegrasNegocio(lista: RegraNegocioPrd[]): string | null {
  if (lista.length === 0) {
    return 'Informe ao menos uma regra de negócio.';
  }
  if (lista.length > LIMITES_PRD.maxItensLista) {
    return `A lista de regras de negócio não pode exceder ${LIMITES_PRD.maxItensLista} itens.`;
  }
  for (let i = 0; i < lista.length; i++) {
    const codigo = lista[i].codigo.trim();
    const descricao = lista[i].descricao.trim();
    if (!codigo || codigo.length > LIMITES_PRD.codigoItem) {
      return `Código da RN #${i + 1} é obrigatório (máx. ${LIMITES_PRD.codigoItem} caracteres).`;
    }
    if (!descricao || descricao.length > LIMITES_PRD.descricaoItem) {
      return `Descrição da RN #${i + 1} é obrigatória (máx. ${LIMITES_PRD.descricaoItem} caracteres).`;
    }
  }
  return null;
}

export function validarListaTextoOpcional(
  lista: string[],
  nomeSecao: string,
  limiteCaracteres: number
): string | null {
  if (lista.length > LIMITES_PRD.maxItensLista) {
    return `A lista ${nomeSecao} não pode exceder ${LIMITES_PRD.maxItensLista} itens.`;
  }
  for (let i = 0; i < lista.length; i++) {
    const limpo = lista[i].trim();
    if (!limpo) {
      return `O item #${i + 1} de ${nomeSecao} não pode estar em branco.`;
    }
    if (limpo.length > limiteCaracteres) {
      return `O item #${i + 1} de ${nomeSecao} não pode exceder ${limiteCaracteres} caracteres.`;
    }
  }
  return null;
}

export function obterRotuloOrigemGeracao(origem: ModoExecucaoIa): string {
  switch (origem) {
    case 'BYOK_API':
      return 'BYOK (API)';
    case 'ZERO_API_MANUAL':
      return 'Modo Zero-API';
  }
}

/**
 * Traduz erros da API de Escopo/PRD ou falha de rede em mensagens claras ao usuario.
 */
export function obterMensagemErroPrd(erro: unknown, mensagemPadrao: string): string {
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
