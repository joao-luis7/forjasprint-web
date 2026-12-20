import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ErroApi,
  limparTokenSessao,
  obterTokenSessao,
  requisitarApi,
  salvarTokenSessao,
} from '../../infrastructure/api/clienteHttp.js';
import { ContextoSessao } from './contextoSessao.js';
import { normalizarEmail } from './validacaoAutenticacao.js';

export default function SessaoProvider({ children }) {
  const [usuario, setUsuario] = useState(null);
  const [carregandoSessao, setCarregandoSessao] = useState(() => Boolean(obterTokenSessao()));

  useEffect(() => {
    const token = obterTokenSessao();
    if (!token) {
      return undefined;
    }

    let ativo = true;

    requisitarApi('/autenticacao/eu', { autenticado: true })
      .then((perfil) => {
        if (ativo) {
          setUsuario(perfil);
        }
      })
      .catch((erro) => {
        if (!ativo) {
          return;
        }
        if (erro instanceof ErroApi && erro.status === 401) {
          limparTokenSessao();
        }
        setUsuario(null);
      })
      .finally(() => {
        if (ativo) {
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

    salvarTokenSessao(resposta.token);
    setUsuario(resposta.usuario);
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
    limparTokenSessao();
    setUsuario(null);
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
