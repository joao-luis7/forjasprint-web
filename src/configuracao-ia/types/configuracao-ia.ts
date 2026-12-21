/**
 * Contratos TypeScript de entrada, saida e estado de tela do modulo Cofre BYOK (PB-02).
 */
export type ProvedorIa = 'GEMINI' | 'OPENAI' | 'ANTHROPIC' | 'OLLAMA';

export interface ConfiguracaoIaRequest {
  provedor: ProvedorIa;
  modeloPadrao: string;
  urlBase: string | null;
  chaveApi: string | null;
  padraoWorkspace: boolean;
}

export interface ConfiguracaoIaResponse {
  id: number;
  provedor: ProvedorIa;
  modeloPadrao: string;
  urlBase: string | null;
  mascaraChave: string | null;
  padraoWorkspace: boolean;
  ativo: boolean;
}

export interface TesteConexaoIaResponse {
  sucesso: boolean;
  provedor: ProvedorIa;
  modelo: string;
  latenciaMs: number;
  mensagem: string;
}

export interface ResultadoTesteCard {
  status: 'sucesso' | 'erro';
  latenciaMs?: number;
  mensagem: string;
}

export interface MetadadosProvedorIa {
  id: ProvedorIa;
  nomeCurto: string;
  nomeExibicao: string;
  modeloPlaceholder: string;
  chavePlaceholder: string;
}

export const CATALOGO_PROVEDORES_IA: readonly MetadadosProvedorIa[] = [
  {
    id: 'GEMINI',
    nomeCurto: 'Gemini',
    nomeExibicao: 'Google Gemini',
    modeloPlaceholder: 'gemini-2.5-flash',
    chavePlaceholder: 'AIzaSy...',
  },
  {
    id: 'OPENAI',
    nomeCurto: 'OpenAI',
    nomeExibicao: 'OpenAI',
    modeloPlaceholder: 'gpt-4o-mini',
    chavePlaceholder: 'sk-...',
  },
  {
    id: 'ANTHROPIC',
    nomeCurto: 'Anthropic',
    nomeExibicao: 'Anthropic',
    modeloPlaceholder: 'claude-3-5-sonnet',
    chavePlaceholder: 'sk-ant-...',
  },
  {
    id: 'OLLAMA',
    nomeCurto: 'Ollama',
    nomeExibicao: 'Ollama (Local)',
    modeloPlaceholder: 'qwen2.5-coder',
    chavePlaceholder: 'Opcional (token de proxy)',
  },
] as const;

export const MAPA_PROVEDORES_IA: Record<ProvedorIa, MetadadosProvedorIa> = {
  GEMINI: CATALOGO_PROVEDORES_IA[0],
  OPENAI: CATALOGO_PROVEDORES_IA[1],
  ANTHROPIC: CATALOGO_PROVEDORES_IA[2],
  OLLAMA: CATALOGO_PROVEDORES_IA[3],
};
