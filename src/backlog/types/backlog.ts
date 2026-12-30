import type { ModoExecucaoIa } from '../../infrastructure/types/orquestracao-ia.ts';

export type PrioridadeItem = 'MUST' | 'SHOULD' | 'COULD' | 'WONT';

export type StatusEpico = 'ABERTO' | 'EM_ANDAMENTO' | 'CONCLUIDO' | 'ARQUIVADO';

export interface CriterioBdd {
  cenario: string;
  dado: string;
  quando: string;
  entao: string;
}

export interface HistoriaResponse {
  id: number;
  epicoId: number | null;
  codigo: string;
  titulo: string;
  descricaoInvest: string;
  criteriosBdd: CriterioBdd[];
  prioridade: PrioridadeItem;
  aprovada: boolean;
}

export interface EpicoResponse {
  id: number;
  codigo: string;
  titulo: string;
  objetivo: string;
  prioridade: PrioridadeItem;
  status: StatusEpico;
  historias: HistoriaResponse[];
}

export interface BacklogMacroResponse {
  projetoId: number;
  totalEpicos: number;
  totalHistorias: number;
  totalHistoriasAprovadas: number;
  epicos: EpicoResponse[];
}

export interface GerarBacklogMacroRequest {
  escopoPrdId: number | null;
  modoExecucao: ModoExecucaoIa;
  jsonExternoValidado: string | null;
}

export interface HistoriaRequest {
  epicoId: number;
  titulo: string;
  descricaoInvest: string;
  criteriosBdd: CriterioBdd[];
  prioridade: PrioridadeItem;
}

export interface EstruturarHistoriaIaRequest {
  epicoId: number;
  titulo: string;
  contextoCurto: string | null;
}

export interface RascunhoHistoriaResponse {
  epicoId: number;
  titulo: string;
  descricaoInvest: string;
  criteriosBdd: CriterioBdd[];
  prioridade: PrioridadeItem;
}

export interface AprovarHistoriasRequest {
  historiaIds: number[];
}

export interface ResumoPrdAprovadoBacklog {
  id: number;
  versao: number;
  problema: string;
  necessidade: string;
  visao: string;
  requisitosFuncionais: Array<{ codigo: string; descricao: string; faixa: string }>;
  regrasNegocio: Array<{ codigo: string; descricao: string }>;
  foraDoEscopoMvp: string[];
}

export type ResultadoParseRascunhoHistoria =
  | {
      valido: true;
      rascunho: Omit<RascunhoHistoriaResponse, 'epicoId'>;
    }
  | {
      valido: false;
      erros: string[];
    };
