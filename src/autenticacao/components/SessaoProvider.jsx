import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ErroApi,
  limparTokenSessao,
  obterTokenSessao,
  requisitarApi,
  salvarTokenSessao,
} from '../../infrastructure/api/cliente-http.js';
import { ContextoSessao } from '../services/contexto-sessao.js';
import { normalizarEmail } from '../services/validacao-autenticacao.js';

function usuarioValido(usuario) {
  return Boolean(usuario && typeof usuario === 'object' && usuario.id != null);
}

export default function SessaoProvider({ children }) {
  const [usuario, setUsuario] = useState(null);
  const [carregandoSessao, setCarregandoSessao] = useState(() => Boolean(obterTokenSessao()));
  const versaoSessaoRef = useRef(0);

  useEffect(() => {
    const token = obterTokenSessao();
    if (!token) {
      return undefined;
    }

    let ativo = true;
    const versaoInicial = versaoSessaoRef.current;

    requisitarApi('/autenticacao/eu', { autenticado: true })
      .then((perfil) => {
        if (!ativo || versaoSessaoRef.current !== versaoInicial) {
          return;
        }
        if (!usuarioValido(perfil)) {
          limparTokenSessao();
          setUsuario(null);
          return;
        }
        setUsuario(perfil);
      })
      .catch((erro) => {
        if (!ativo || versaoSessaoRef.current !== versaoInicial) {
          return;
        }
        if (erro instanceof ErroApi && erro.status === 401) {
          limparTokenSessao();
        }
        setUsuario(null);
      })
      .finally(() => {
        if (ativo && versaoSessaoRef.current === versaoInicial) {
          setCarregandoSessao(false);
        }
      });

    return () => {
      ativo = false;
    };
  }, []);

  const entrar = useCallback(async ({ email, senha }) => {
    const resposta = await requisitarApi('/autenticacao/login', {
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

  const cadastrar = useCallback(async ({ nome, email, senha }) => {
    return requisitarApi('/autenticacao/cadastrar', {
      metodo: 'POST',
      autenticado: false,
      corpo: {
        nome: nome.trim(),
        email: normalizarEmail(email),
        senha,
      },
    });
  }, []);

  const sair = useCallback(() => {
    versaoSessaoRef.current += 1;
    limparTokenSessao();
    setUsuario(null);
    setCarregandoSessao(false);
  }, []);

  const valor = useMemo(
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

  return <ContextoSessao.Provider value={valor}>{children}</ContextoSessao.Provider>;
}
