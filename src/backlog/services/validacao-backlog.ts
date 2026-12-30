import { ErroApi } from '../../infrastructure/api/cliente-http.ts';
import type {
  CriterioBdd,
  EpicoResponse,
  PrioridadeItem,
  ResultadoParseRascunhoHistoria,
  ResumoPrdAprovadoBacklog,
} from '../types/backlog.ts';

export const LIMITES_BACKLOG = {
  titulo: 200,
  contextoCurto: 2_000,
  descricaoInvest: 4_000,
  cenarioBdd: 200,
  clausulaBdd: 1_000,
  contextoPromptZeroApi: 2_000,
  jsonRascunhoZeroApi: 40_000,
} as const;

export const PRIORIDADES_MOSCOW: readonly PrioridadeItem[] = [
  'MUST',
  'SHOULD',
  'COULD',
  'WONT',
];

const PRIORIDADES_VALIDAS: ReadonlySet<string> = new Set<PrioridadeItem>(PRIORIDADES_MOSCOW);

const CHAVES_PERMITIDAS_RASCUNHO: ReadonlySet<string> = new Set([
  'titulo',
  'descricaoInvest',
  'criteriosBdd',
  'prioridade',
]);

const CHAVES_PERMITIDAS_BDD: ReadonlySet<string> = new Set([
  'cenario',
  'dado',
  'quando',
  'entao',
]);

export function criarCriterioBddVazio(): CriterioBdd {
  return {
    cenario: '',
    dado: '',
    quando: '',
    entao: '',
  };
}

/**
 * Valida campos de criacao ou edicao de Historia conforme Bean Validation do back-end.
 */
export function validarFormularioHistoria(dados: {
  epicoId: number | null;
  titulo: string;
  descricaoInvest: string;
  prioridade: PrioridadeItem;
  criteriosBdd: CriterioBdd[];
}): string | null {
  if (dados.epicoId === null || !Number.isInteger(dados.epicoId) || dados.epicoId <= 0) {
    return 'Selecione o Épico Pai da história.';
  }

  const titulo = dados.titulo.trim();
  if (!titulo) {
    return 'O título da história é obrigatório.';
  }
  if (titulo.length > LIMITES_BACKLOG.titulo) {
    return `O título da história deve ter no máximo ${LIMITES_BACKLOG.titulo} caracteres.`;
  }

  const descricaoInvest = dados.descricaoInvest.trim();
  if (!descricaoInvest) {
    return 'A descrição INVEST da história é obrigatória.';
  }
  if (descricaoInvest.length > LIMITES_BACKLOG.descricaoInvest) {
    return `A descrição INVEST deve ter no máximo ${LIMITES_BACKLOG.descricaoInvest} caracteres.`;
  }

  if (!PRIORIDADES_VALIDAS.has(dados.prioridade)) {
    return 'Selecione uma prioridade MoSCoW válida.';
  }

  if (dados.criteriosBdd.length === 0) {
    return 'Informe ao menos um critério de aceite BDD.';
  }

  for (let i = 0; i < dados.criteriosBdd.length; i++) {
    const criterio = dados.criteriosBdd[i];
    const numero = String(i + 1).padStart(2, '0');
    const cenario = criterio.cenario.trim();
    const dado = criterio.dado.trim();
    const quando = criterio.quando.trim();
    const entao = criterio.entao.trim();

    if (!cenario || cenario.length > LIMITES_BACKLOG.cenarioBdd) {
      return `Cenário ${numero}: informe o título do cenário (máx. ${LIMITES_BACKLOG.cenarioBdd} caracteres).`;
    }
    if (!dado || dado.length > LIMITES_BACKLOG.clausulaBdd) {
      return `Cenário ${numero}: informe a cláusula "Dado que" (máx. ${LIMITES_BACKLOG.clausulaBdd} caracteres).`;
    }
    if (!quando || quando.length > LIMITES_BACKLOG.clausulaBdd) {
      return `Cenário ${numero}: informe a cláusula "Quando" (máx. ${LIMITES_BACKLOG.clausulaBdd} caracteres).`;
    }
    if (!entao || entao.length > LIMITES_BACKLOG.clausulaBdd) {
      return `Cenário ${numero}: informe a cláusula "Então" (máx. ${LIMITES_BACKLOG.clausulaBdd} caracteres).`;
    }
  }

  return null;
}

/**
 * Resume o PRD aprovado em ate 2000 caracteres (limite de GerarPromptOficialRequestDTO.contextoAdicional)
 * para contextualizar o prompt oficial da etapa BACKLOG_MACRO no Modo Zero-API.
 */
export function montarContextoPrdZeroApi(prd: ResumoPrdAprovadoBacklog | null): string | null {
  if (!prd) {
    return null;
  }

  const linhas: string[] = [
    `PRD Aprovado v${prd.versao}`,
    `Problema: ${prd.problema.trim()}`,
    `Necessidade: ${prd.necessidade.trim()}`,
    `Visao: ${prd.visao.trim()}`,
  ];

  if (prd.requisitosFuncionais.length > 0) {
    const rfs = prd.requisitosFuncionais
      .map((rf) => `${rf.codigo} (${rf.faixa}): ${rf.descricao}`)
      .join(' | ');
    linhas.push(`RFs: ${rfs}`);
  }

  if (prd.regrasNegocio.length > 0) {
    const rns = prd.regrasNegocio.map((rn) => `${rn.codigo}: ${rn.descricao}`).join(' | ');
    linhas.push(`RNs: ${rns}`);
  }

  if (prd.foraDoEscopoMvp.length > 0) {
    linhas.push(`Fora do MVP: ${prd.foraDoEscopoMvp.join('; ')}`);
  }

  const completo = linhas.join('\n').trim();
  if (completo.length <= LIMITES_BACKLOG.contextoPromptZeroApi) {
    return completo;
  }
  return `${completo.slice(0, LIMITES_BACKLOG.contextoPromptZeroApi - 3).trimEnd()}...`;
}

/**
 * Gera o prompt pronto para copiar no Modo Zero-API local do modal Nova Historia,
 * espelhando exatamente o contrato de historia-rascunho.schema.json.
 */
export function montarPromptZeroApiHistoria(params: {
  nomeProjeto: string;
  epico: EpicoResponse | null;
  titulo: string;
  contextoCurto: string;
  prioridade: PrioridadeItem;
}): string {
  const tituloInformado = params.titulo.trim() || '(definir título claro a partir do contexto)';
  const contexto = params.contextoCurto.trim();
  const epicoTexto = params.epico
    ? `${params.epico.codigo} - ${params.epico.titulo} (Objetivo: ${params.epico.objetivo})`
    : 'Épico do projeto';

  return [
    'Você é um engenheiro de produto do ForjaSprint.',
    'Estruture UMA História de Usuário no padrão INVEST com critérios de aceite BDD (Dado que / Quando / Então).',
    '',
    `Projeto: ${params.nomeProjeto}`,
    `Épico Pai: ${epicoTexto}`,
    `Título inicial: ${tituloInformado}`,
    `Prioridade sugerida (MoSCoW): ${params.prioridade}`,
    contexto ? `Contexto adicional: ${contexto}` : 'Contexto adicional: não informado.',
    '',
    'REGRAS OBRIGATÓRIAS:',
    '- Responda EXCLUSIVAMENTE com um objeto JSON válido (sem texto extra antes ou depois).',
    '- Não inclua chaves fora do schema abaixo.',
    '- prioridade deve ser exatamente uma de: "MUST", "SHOULD", "COULD", "WONT".',
    '- criteriosBdd deve conter pelo menos 1 cenário completo (cenario, dado, quando, entao).',
    '- Todos os textos devem estar em Português do Brasil.',
    '',
    'CONTRATO JSON ESPERADO:',
    '{',
    '  "titulo": "Título objetivo da história (máx. 200 caracteres)",',
    '  "descricaoInvest": "Como <persona>, quero <ação>, para <benefício verificável>.",',
    `  "prioridade": "${params.prioridade}",`,
    '  "criteriosBdd": [',
    '    {',
    '      "cenario": "Caminho feliz",',
    '      "dado": "que existe o estado inicial necessário",',
    '      "quando": "o usuário executa a ação principal",',
    '      "entao": "o sistema produz o resultado esperado"',
    '    }',
    '  ]',
    '}',
  ].join('\n');
}

function sanitizarJsonBrutoLocal(textoBruto: string): string {
  const aparado = textoBruto.trim();
  const matchBloco = /^```(?:json)?\s*([\s\S]*?)\s*```$/i.exec(aparado);
  return matchBloco ? matchBloco[1].trim() : aparado;
}

function ehObjetoSimples(valor: unknown): valor is Record<string, unknown> {
  return typeof valor === 'object' && valor !== null && !Array.isArray(valor);
}

/**
 * Valida e converte o JSON colado no Modo Zero-API local do modal Nova Historia
 * contra o contrato de historia-rascunho.schema.json (zero uso de any).
 */
export function validarEParsearRascunhoHistoriaZeroApi(
  jsonBruto: string
): ResultadoParseRascunhoHistoria {
  const limpo = sanitizarJsonBrutoLocal(jsonBruto);
  if (!limpo) {
    return {
      valido: false,
      erros: ['Cole o JSON retornado pela IA web antes de aplicar.'],
    };
  }
  if (limpo.length > LIMITES_BACKLOG.jsonRascunhoZeroApi) {
    return {
      valido: false,
      erros: [`O JSON excede o limite de ${LIMITES_BACKLOG.jsonRascunhoZeroApi} caracteres.`],
    };
  }

  let parseado: unknown;
  try {
    parseado = JSON.parse(limpo);
  } catch {
    return {
      valido: false,
      erros: ['JSON inválido: verifique vírgulas, aspas e chaves fechadas.'],
    };
  }

  if (!ehObjetoSimples(parseado)) {
    return {
      valido: false,
      erros: ['A raiz do JSON deve ser um objeto com titulo, descricaoInvest, prioridade e criteriosBdd.'],
    };
  }

  const erros: string[] = [];

  for (const chave of Object.keys(parseado)) {
    if (!CHAVES_PERMITIDAS_RASCUNHO.has(chave)) {
      erros.push(`Campo não permitido pelo schema: "${chave}".`);
    }
  }

  const tituloBruto = parseado.titulo;
  const titulo = typeof tituloBruto === 'string' ? tituloBruto.trim() : '';
  if (!titulo) {
    erros.push('Campo obrigatório ausente ou vazio: "titulo".');
  } else if (titulo.length > LIMITES_BACKLOG.titulo) {
    erros.push(`Campo "titulo" excede ${LIMITES_BACKLOG.titulo} caracteres.`);
  }

  const investBruto = parseado.descricaoInvest;
  const descricaoInvest = typeof investBruto === 'string' ? investBruto.trim() : '';
  if (!descricaoInvest) {
    erros.push('Campo obrigatório ausente ou vazio: "descricaoInvest".');
  } else if (descricaoInvest.length > LIMITES_BACKLOG.descricaoInvest) {
    erros.push(`Campo "descricaoInvest" excede ${LIMITES_BACKLOG.descricaoInvest} caracteres.`);
  }

  const prioridadeBruta = parseado.prioridade;
  const prioridadeValida =
    typeof prioridadeBruta === 'string' && PRIORIDADES_VALIDAS.has(prioridadeBruta)
      ? (prioridadeBruta as PrioridadeItem)
      : null;
  if (!prioridadeValida) {
    erros.push('Campo "prioridade" deve ser exatamente MUST, SHOULD, COULD ou WONT.');
  }

  const criteriosBrutos = parseado.criteriosBdd;
  const criteriosValidos: CriterioBdd[] = [];
  if (!Array.isArray(criteriosBrutos) || criteriosBrutos.length === 0) {
    erros.push('Campo "criteriosBdd" deve ser uma lista com pelo menos 1 cenário BDD.');
  } else {
    criteriosBrutos.forEach((item, indice) => {
      const num = indice + 1;
      if (!ehObjetoSimples(item)) {
        erros.push(`criteriosBdd[${num}] deve ser um objeto com cenario, dado, quando e entao.`);
        return;
      }

      for (const chaveItem of Object.keys(item)) {
        if (!CHAVES_PERMITIDAS_BDD.has(chaveItem)) {
          erros.push(`criteriosBdd[${num}] contém campo não permitido: "${chaveItem}".`);
        }
      }

      const cenario = typeof item.cenario === 'string' ? item.cenario.trim() : '';
      const dado = typeof item.dado === 'string' ? item.dado.trim() : '';
      const quando = typeof item.quando === 'string' ? item.quando.trim() : '';
      const entao = typeof item.entao === 'string' ? item.entao.trim() : '';

      if (!cenario || cenario.length > LIMITES_BACKLOG.cenarioBdd) {
        erros.push(`criteriosBdd[${num}].cenario obrigatório (máx. ${LIMITES_BACKLOG.cenarioBdd} chars).`);
      }
      if (!dado || dado.length > LIMITES_BACKLOG.clausulaBdd) {
        erros.push(`criteriosBdd[${num}].dado obrigatório (máx. ${LIMITES_BACKLOG.clausulaBdd} chars).`);
      }
      if (!quando || quando.length > LIMITES_BACKLOG.clausulaBdd) {
        erros.push(`criteriosBdd[${num}].quando obrigatório (máx. ${LIMITES_BACKLOG.clausulaBdd} chars).`);
      }
      if (!entao || entao.length > LIMITES_BACKLOG.clausulaBdd) {
        erros.push(`criteriosBdd[${num}].entao obrigatório (máx. ${LIMITES_BACKLOG.clausulaBdd} chars).`);
      }

      criteriosValidos.push({ cenario, dado, quando, entao });
    });
  }

  if (erros.length > 0 || !prioridadeValida) {
    return { valido: false, erros };
  }

  return {
    valido: true,
    rascunho: {
      titulo,
      descricaoInvest,
      prioridade: prioridadeValida,
      criteriosBdd: criteriosValidos,
    },
  };
}

/**
 * Traduz erros da API de Backlog Macro ou falhas de rede em mensagens acionaveis ao criador.
 */
export function obterMensagemErroBacklog(erro: unknown, mensagemPadrao: string): string {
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
      return 'A resposta da IA não atendeu ao schema oficial após as 2 retentativas automáticas. Tente novamente ou utilize o Modo Zero-API.';
    }
    if (erro.status === 502) {
      return 'O provedor de IA configurado falhou ao processar a solicitação. Tente novamente ou utilize o Modo Zero-API.';
    }
    if (erro.status === 409) {
      return 'Conflito concorrente ao salvar no Backlog Macro. Atualize a tela e tente novamente.';
    }
    if (erro.status === 404) {
      return 'Projeto, épico ou história não encontrado.';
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
