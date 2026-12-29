/**
 * Contratos tipados para orquestracao de IA e Modo Zero-API (espelhando os records da API).
 */
export type EtapaGeracaoIa = 'DISCOVERY_TURNO' | 'ESCOPO_PRD' | 'BACKLOG_MACRO' | 'SPRINT';

export type ModoExecucaoIa = 'BYOK_API' | 'ZERO_API_MANUAL';

export interface GerarPromptOficialRequest {
  etapa: EtapaGeracaoIa;
  sessaoDiscoveryId?: number | null;
  contextoAdicional?: string | null;
}

export interface PromptOficialResponse {
  etapa: EtapaGeracaoIa;
  versaoSchema: string;
  promptProntoParaCopiar: string;
  schemaJson: Record<string, unknown>;
}

export interface ValidarJsonExternoRequest {
  etapa: EtapaGeracaoIa;
  jsonBruto: string;
}

export interface ResultadoValidacaoJsonResponse {
  valido: boolean;
  etapa: EtapaGeracaoIa;
  errosValidacao: string[];
  promptCorrecao: string | null;
}

export interface SeletorModoIaProps {
  modo: ModoExecucaoIa;
  onChange: (novoModo: ModoExecucaoIa) => void;
  byokDisponivel?: boolean;
  descricaoByok?: string;
  desabilitado?: boolean;
}

export interface PainelModoZeroApiProps {
  projetoId: number;
  etapa: EtapaGeracaoIa;
  sessaoDiscoveryId?: number | null;
  contextoAdicional?: string | null;
  onJsonValidado: (
    jsonBruto: string,
    resultado: ResultadoValidacaoJsonResponse
  ) => void | Promise<void>;
  onSessaoExpirada?: () => void;
  textoBotaoValidar?: string;
  placeholderJson?: string;
}
