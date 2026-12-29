import type { ModoExecucaoIa } from '../../infrastructure/types/orquestracao-ia.ts';

export type StatusDiscovery = 'EM_ANDAMENTO' | 'CONCLUIDA' | 'CANCELADA';

export type PapelMensagem = 'USUARIO' | 'ASSISTENTE';

export type StatusBlocoCompletude = 'PENDENTE' | 'EM_ABERTO' | 'COMPLETO';

export type ChaveBlocoCompletude =
  | 'problema'
  | 'personas'
  | 'requisitosFuncionais'
  | 'requisitosNaoFuncionais'
  | 'regrasNegocio';

export interface MapaCompletudeDiscovery {
  percentualGeral: number;
  problema: string;
  personas: string;
  requisitosFuncionais: string;
  requisitosNaoFuncionais: string;
  regrasNegocio: string;
}

export interface MensagemDiscoveryResponse {
  id: number;
  papel: PapelMensagem;
  conteudo: string;
  ordem: number;
  criadoEm: string;
}

export interface SessaoDiscoveryResponse {
  id: number;
  projetoId: number;
  modoExecucao: ModoExecucaoIa;
  status: StatusDiscovery;
  totalTurnos: number;
  mapaCompletude: MapaCompletudeDiscovery;
  mensagens: MensagemDiscoveryResponse[];
  criadoEm: string;
  atualizadoEm: string;
}

export interface IniciarSessaoDiscoveryRequest {
  modoExecucao: ModoExecucaoIa;
  contextoInicial: string;
}

export interface ResponderTurnoDiscoveryRequest {
  respostaUsuario: string | null;
  jsonExternoValidado: string | null;
}

export interface BlocoCompletudeDefinicao {
  chave: ChaveBlocoCompletude;
  rotulo: string;
}
