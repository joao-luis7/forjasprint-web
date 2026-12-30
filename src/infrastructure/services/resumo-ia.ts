export interface ConfiguracaoIaResumoEntrada {
  provedor: string;
  modeloPadrao: string;
  ativo: boolean;
  padraoWorkspace: boolean;
}

export interface ResumoIaNavegacao {
  conectado: boolean;
  rotuloSidebar: string;
  rotuloModal: string;
  descricaoSeletor: string;
  descricaoByok: string;
}

export const RESUMO_IA_NAVEGACAO_INICIAL: ResumoIaNavegacao = {
  conectado: false,
  rotuloSidebar: 'Modo Zero-API',
  rotuloModal: 'Modo Zero-API',
  descricaoSeletor:
    'Nenhuma chave BYOK ativa configurada. Configure em IA (BYOK) ou use o Modo Zero-API.',
  descricaoByok: 'Nenhum provedor BYOK configurado',
};

const NOMES_PROVEDORES: Record<string, string> = {
  GEMINI: 'Google Gemini',
  OPENAI: 'OpenAI',
  ANTHROPIC: 'Anthropic Claude',
  OLLAMA: 'Ollama Local',
};

/**
 * Seleciona o provedor BYOK ativo padrao do workspace e formata os rotulos exibidos
 * na Sidebar Nivel 2, no SeletorModoIa, no modal Nova Historia e em Meus Projetos.
 */
export function resumirConfiguracaoIa(
  lista: ConfiguracaoIaResumoEntrada[]
): ResumoIaNavegacao {
  const ativas = lista.filter((item) => item.ativo);
  if (ativas.length === 0) {
    return RESUMO_IA_NAVEGACAO_INICIAL;
  }

  const padrao = ativas.find((item) => item.padraoWorkspace) ?? ativas[0];
  const nome = NOMES_PROVEDORES[padrao.provedor] ?? padrao.provedor;
  return {
    conectado: true,
    rotuloSidebar: `${padrao.modeloPadrao} • OK`,
    rotuloModal: `${padrao.modeloPadrao} • Pronto`,
    descricaoSeletor: `Executar usando ${nome} (${padrao.modeloPadrao})`,
    descricaoByok: `Provedor ativo: ${nome} (${padrao.modeloPadrao})`,
  };
}
