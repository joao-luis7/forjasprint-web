/**
 * Contratos tipados para respostas de erro padronizadas (ErrorResponse) da API REST ForjaSprint.
 */
export interface ErroCampoApi {
  campo: string;
  mensagem: string;
}

export interface ErrorResponseApi {
  timestamp?: string;
  status: number;
  erro: string;
  mensagem: string;
  campos?: ErroCampoApi[];
}
