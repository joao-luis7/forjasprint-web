import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import {
  ErroApi,
  limparTokenSessao,
  obterTokenSessao,
  requisitarApi,
  salvarTokenSessao,
} from '../../infrastructure/api/cliente-http.ts';
import { ContextoSessao } from '../services/contexto-sessao.ts';
import { normalizarEmail } from '../services/validacao-autenticacao.ts';
import type {
  CadastroRequest,
  ContextoSessaoValor,
  LoginRequest,
  LoginResponse,
  UsuarioPerfil,
} from '../types/autenticacao.ts';

interface SessaoProviderProps {
  children: ReactNode;
}

function usuarioValido(usuario: unknown): usuario is UsuarioPerfil {
  return Boolean(
    usuario &&
      typeof usuario === 'object' &&
      'id' in usuario &&
      (usuario as UsuarioPerfil).id != null
  );
}

/**
 * Provedor global de sessao JWT responsavel por hidratar /autenticacao/eu, login, cadastro e logout.
 */
export default function SessaoProvider({ children }: SessaoProviderProps) {
  const [usuario, setUsuario] = useState<UsuarioPerfil | null>(null);
  const [carregandoSessao, setCarregandoSessao] = useState<boolean>(() => Boolean(obterTokenSessao()));
  const [erroHidratacao, setErroHidratacao] = useState<string | null>(null);
  const [tentativaHidratacao, setTentativaHidratacao] = useState(0);
  // Contador monotonico incrementado em login/logout para descartar respostas atrasadas da
  // hidratacao inicial (/autenticacao/eu) e evitar que sobrescrevam uma sessao mais recente.
  const versaoSessaoRef = useRef<number>(0);

  useEffect(() => {
    const token = obterTokenSessao();
    if (!token) {
      return undefined;
    }

    let ativo = true;
    const versaoInicial = versaoSessaoRef.current;

    requisitarApi<UsuarioPerfil>('/autenticacao/eu', { autenticado: true })
      .then((perfil) => {
        if (!ativo || versaoSessaoRef.current !== versaoInicial) {
          return;
        }
        if (!usuarioValido(perfil)) {
          limparTokenSessao();
          setUsuario(null);
          return;
        }
        setErroHidratacao(null);
        setUsuario(perfil);
      })
      .catch((erro: unknown) => {
        if (!ativo || versaoSessaoRef.current !== versaoInicial) {
          return;
        }
        // Limpa o token apenas em 401 (token invalido/expirado). Em falhas temporarias de rede
        // ou 5xx, mantem o token e exibe tela de retry em vez de redirecionar para /login.
        if (erro instanceof ErroApi && erro.status === 401) {
          limparTokenSessao();
          setUsuario(null);
          setErroHidratacao(null);
          return;
        }
        setErroHidratacao('Não foi possível conectar ao servidor para validar sua sessão.');
      })
      .finally(() => {
        if (ativo && versaoSessaoRef.current === versaoInicial) {
          setCarregandoSessao(false);
        }
      });

    return () => {
      ativo = false;
    };
  }, [tentativaHidratacao]);

  const entrar = useCallback(async ({ email, senha }: LoginRequest): Promise<UsuarioPerfil> => {
    const resposta = await requisitarApi<LoginResponse>('/autenticacao/login', {
      metodo: 'POST',
      autenticado: false,
      corpo: {
        email: normalizarEmail(email),
        senha,
      },
    });

    if (
      typeof resposta?.token !== 'string' ||
      resposta.token.length === 0 ||
      !usuarioValido(resposta?.usuario)
    ) {
      throw new Error('Resposta de autenticação inválida recebida do servidor.');
    }

    versaoSessaoRef.current += 1;
    salvarTokenSessao(resposta.token);
    setUsuario(resposta.usuario);
    setCarregandoSessao(false);
    return resposta.usuario;
  }, []);

  const cadastrar = useCallback(async ({ nome, email, senha }: CadastroRequest): Promise<UsuarioPerfil> => {
    return requisitarApi<UsuarioPerfil>('/autenticacao/cadastrar', {
      metodo: 'POST',
      autenticado: false,
      corpo: {
        nome: nome.trim(),
        email: normalizarEmail(email),
        senha,
      },
    });
  }, []);

  const sair = useCallback((): void => {
    versaoSessaoRef.current += 1;
    limparTokenSessao();
    setUsuario(null);
    setErroHidratacao(null);
    setCarregandoSessao(false);
  }, []);

  const valor = useMemo<ContextoSessaoValor>(
    () => ({
      usuario,
      autenticado: Boolean(usuario),
      carregandoSessao,
      entrar,
      cadastrar,
      sair,
    }),
    [usuario, carregandoSessao, entrar, cadastrar, sair]
  );

  if (erroHidratacao) {
    return (
      <ContextoSessao.Provider value={valor}>
        <div className="estado-carregamento-sessao" role="alert">
          <p>{erroHidratacao}</p>
          <div style={{ display: 'flex', gap: '8px', marginTop: '12px' }}>
            <button
              type="button"
              className="botao-primario"
              onClick={() => {
                setErroHidratacao(null);
                setCarregandoSessao(true);
                setTentativaHidratacao((atual) => atual + 1);
              }}
            >
              Tentar novamente
            </button>
            <button type="button" className="botao-secundario" onClick={sair}>
              Ir para login
            </button>
          </div>
        </div>
      </ContextoSessao.Provider>
    );
  }

  return <ContextoSessao.Provider value={valor}>{children}</ContextoSessao.Provider>;
}
