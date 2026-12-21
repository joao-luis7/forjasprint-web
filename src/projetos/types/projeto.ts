export type StatusProjeto = 'ATIVO' | 'ARQUIVADO';
export type StatusRelease = 'PLANEJADA' | 'ATIVA' | 'CONCLUIDA';

export interface ReleaseResumoResponse {
  id: number;
  versaoSemantica: string;
  nome: string;
  status: StatusRelease;
}

export interface ProjetoRequest {
  nome: string;
  descricao: string;
  stackDeclarada: string;
}

export interface ProjetoResponse {
  id: number;
  nome: string;
  descricao: string;
  stackDeclarada: string;
  status: StatusProjeto;
  releaseAtiva: ReleaseResumoResponse | null;
  criadoEm: string;
}

export interface StatusByokResumo {
  conectado: boolean;
  descricao?: string;
}
