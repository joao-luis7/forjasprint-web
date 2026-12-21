/**
 * Contratos TypeScript de entrada, saida e estado de sessao do modulo de autenticacao (PB-01).
 */
export interface UsuarioPerfil {
  id: number;
  nome: string;
  email: string;
  criadoEm?: string;
}

export interface LoginRequest {
  email: string;
  senha: string;
}

export interface CadastroRequest {
  nome: string;
  email: string;
  senha: string;
}

export interface LoginResponse {
  token: string;
  tipo: string;
  expiraEmSegundos: number;
  usuario: UsuarioPerfil;
}

export interface ContextoSessaoValor {
  usuario: UsuarioPerfil | null;
  autenticado: boolean;
  carregandoSessao: boolean;
  entrar: (credenciais: LoginRequest) => Promise<UsuarioPerfil>;
  cadastrar: (dados: CadastroRequest) => Promise<UsuarioPerfil>;
  sair: () => void;
}

export interface OrigemRota {
  pathname?: string;
  search?: string;
  hash?: string;
}

export interface EstadoNavegacaoLogin {
  emailCadastrado?: string;
  mensagemSucesso?: string;
  origem?: OrigemRota;
}
