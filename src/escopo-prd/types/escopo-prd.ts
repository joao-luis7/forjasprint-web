import type { ModoExecucaoIa } from '../../infrastructure/types/orquestracao-ia.ts';

export interface PersonaPrd {
  nome: string;
  dorPrincipal: string;
}

export interface RequisitoFuncionalPrd {
  codigo: string;
  descricao: string;
  faixa: string;
}

export interface RequisitoNaoFuncionalPrd {
  codigo: string;
  categoria: string;
  metrica: string;
}

export interface RegraNegocioPrd {
  codigo: string;
  descricao: string;
}

export interface ConteudoEstruturadoPrd {
  personas: PersonaPrd[];
  requisitosFuncionais: RequisitoFuncionalPrd[];
  requisitosNaoFuncionais: RequisitoNaoFuncionalPrd[];
  regrasNegocio: RegraNegocioPrd[];
  foraDoEscopoMvp: string[];
  premissasEmAberto: string[];
}

export interface EscopoPrdResponse {
  id: number;
  projetoId: number;
  sessaoDiscoveryId: number | null;
  versao: number;
  origemGeracao: ModoExecucaoIa;
  aprovado: boolean;
  problema: string;
  necessidade: string;
  visao: string;
  conteudoEstruturado: ConteudoEstruturadoPrd;
  criadoEm: string;
  atualizadoEm: string;
}

export interface GerarEscopoPrdRequest {
  sessaoDiscoveryId: number;
  modoExecucao: ModoExecucaoIa;
  jsonExternoValidado: string | null;
}

export interface AtualizarEscopoPrdRequest {
  problema: string;
  necessidade: string;
  visao: string;
  conteudoEstruturado: ConteudoEstruturadoPrd;
}

export type SecaoEditavelPrd =
  | 'cadeiaValor'
  | 'personas'
  | 'requisitosFuncionais'
  | 'requisitosNaoFuncionais'
  | 'regrasNegocio'
  | 'foraDoEscopoMvp'
  | 'premissasEmAberto';
