import { useState, type FormEvent } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { ErroApi } from '../../infrastructure/api/cliente-http.ts';
import PainelMarca from '../components/PainelMarca.tsx';
import { useSessao } from '../services/contexto-sessao.ts';
import {
  mapearErrosCamposApi,
  normalizarEmail,
  obterMensagemErroAutenticacao,
  validarLogin,
  type MapaErrosCampos,
} from '../services/validacao-autenticacao.ts';
import type { EstadoNavegacaoLogin, OrigemRota } from '../types/autenticacao.ts';
import '../assets/css/autenticacao.css';

const CAMPOS_LOGIN = ['email', 'senha'] as const;

function possuiCaractereControle(texto: string): boolean {
  for (let i = 0; i < texto.length; i += 1) {
    const codigo = texto.charCodeAt(i);
    if (codigo <= 31 || codigo === 127) {
      return true;
    }
  }
  return false;
}

function obterDestinoSeguro(origem?: OrigemRota): string {
  const caminho = origem?.pathname;
  if (
    typeof caminho === 'string' &&
    caminho.startsWith('/') &&
    !caminho.startsWith('//') &&
    !caminho.startsWith('/\\') &&
    !possuiCaractereControle(caminho) &&
    !/^\/(login|cadastro)(\/|$)/.test(caminho)
  ) {
    const busca = typeof origem?.search === 'string' ? origem.search : '';
    const ancora = typeof origem?.hash === 'string' ? origem.hash : '';
    return `${caminho}${busca}${ancora}`;
  }
  return '/';
}

export default function LoginPage() {
  const { autenticado, carregandoSessao, entrar } = useSessao();
  const navigate = useNavigate();
  const location = useLocation();
  const estadoNavegacao = (location.state as EstadoNavegacaoLogin | null) ?? null;

  const [email, setEmail] = useState<string>(() => estadoNavegacao?.emailCadastrado || '');
  const [senha, setSenha] = useState<string>('');
  const [mostrarSenha, setMostrarSenha] = useState<boolean>(false);
  const [errosCampos, setErrosCampos] = useState<MapaErrosCampos>({});
  const [erroGeral, setErroGeral] = useState<string>('');
  const [mensagemSucesso, setMensagemSucesso] = useState<string>(
    () => estadoNavegacao?.mensagemSucesso || ''
  );
  const [enviando, setEnviando] = useState<boolean>(false);

  const destino = obterDestinoSeguro(estadoNavegacao?.origem);

  if (carregandoSessao) {
    return (
      <div className="estado-carregamento-sessao" role="status" aria-live="polite">
        <span className="indicador-carregamento" aria-hidden="true" />
        <span>Validando sessão...</span>
      </div>
    );
  }

  if (autenticado) {
    return <Navigate to={destino} replace />;
  }

  function limparErroCampo(campo: string): void {
    if (errosCampos[campo]) {
      setErrosCampos((anterior) => ({ ...anterior, [campo]: undefined }));
    }
    if (erroGeral) {
      setErroGeral('');
    }
  }

  async function lidarComSubmissao(evento: FormEvent<HTMLFormElement>): Promise<void> {
    evento.preventDefault();
    if (enviando) {
      return;
    }
    setErroGeral('');
    setMensagemSucesso('');

    const errosValidacao = validarLogin({ email, senha });
    if (Object.keys(errosValidacao).length > 0) {
      setErrosCampos(errosValidacao);
      return;
    }

    setErrosCampos({});
    setEnviando(true);

    try {
      await entrar({ email: normalizarEmail(email), senha });
      navigate(destino, { replace: true });
    } catch (erro) {
      if (erro instanceof ErroApi && erro.status === 400 && Array.isArray(erro.campos)) {
        const { erros, naoMapeados } = mapearErrosCamposApi(erro.campos, CAMPOS_LOGIN);
        setErrosCampos(erros);
        if (naoMapeados.length > 0) {
          setErroGeral(naoMapeados.join(' '));
        } else if (Object.keys(erros).length === 0) {
          setErroGeral(obterMensagemErroAutenticacao(erro, 'Dados de acesso inválidos.'));
        }
      } else {
        setErroGeral(
          obterMensagemErroAutenticacao(erro, 'E-mail ou senha inválidos.')
        );
      }
    } finally {
      setEnviando(false);
    }
  }

  return (
    <div className="tela-autenticacao">
      <PainelMarca />

      <main className="painel-formulario">
        <section className="cartao-autenticacao" aria-labelledby="titulo-login">
          <header className="cartao-cabecalho">
            <h2 id="titulo-login" className="cartao-titulo">
              Entrar no ForjaSprint
            </h2>
            <p className="cartao-subtitulo">Acesse seu workspace de engenharia e sprints.</p>
          </header>

          {mensagemSucesso ? (
            <div className="alerta-autenticacao alerta-sucesso" role="status">
              {mensagemSucesso}
            </div>
          ) : null}

          {erroGeral ? (
            <div className="alerta-autenticacao alerta-erro" role="alert">
              {erroGeral}
            </div>
          ) : null}

          <form className="formulario-autenticacao" onSubmit={lidarComSubmissao} noValidate>
            <div className="campo-grupo">
              <label htmlFor="login-email" className="campo-rotulo">
                E-mail
              </label>
              <div className="campo-controle">
                <svg
                  className="campo-icone"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.8"
                  aria-hidden="true"
                >
                  <rect x="3" y="5" width="18" height="14" rx="2" />
                  <path d="m3 7 9 6 9-6" />
                </svg>
                <input
                  id="login-email"
                  name="email"
                  type="email"
                  inputMode="email"
                  autoComplete="email"
                  placeholder="voce@empresa.com.br"
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    limparErroCampo('email');
                  }}
                  aria-invalid={Boolean(errosCampos.email)}
                  aria-describedby={errosCampos.email ? 'login-email-erro' : undefined}
                  className={`campo-input campo-input-com-icone${
                    errosCampos.email ? ' campo-input-erro' : ''
                  }`}
                />
              </div>
              {errosCampos.email ? (
                <span id="login-email-erro" className="campo-mensagem-erro" role="alert">
                  {errosCampos.email}
                </span>
              ) : null}
            </div>

            <div className="campo-grupo">
              <label htmlFor="login-senha" className="campo-rotulo">
                Senha
              </label>
              <div className="campo-controle">
                <svg
                  className="campo-icone"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.8"
                  aria-hidden="true"
                >
                  <rect x="4" y="11" width="16" height="9" rx="2" />
                  <path d="M8 11V7a4 4 0 0 1 8 0v4" />
                </svg>
                <input
                  id="login-senha"
                  name="senha"
                  type={mostrarSenha ? 'text' : 'password'}
                  autoComplete="current-password"
                  placeholder="Digite sua senha"
                  value={senha}
                  onChange={(e) => {
                    setSenha(e.target.value);
                    limparErroCampo('senha');
                  }}
                  aria-invalid={Boolean(errosCampos.senha)}
                  aria-describedby={errosCampos.senha ? 'login-senha-erro' : undefined}
                  className={`campo-input campo-input-com-icone campo-input-com-acao${
                    errosCampos.senha ? ' campo-input-erro' : ''
                  }`}
                />
                <button
                  type="button"
                  className="botao-alternar-senha"
                  onClick={() => setMostrarSenha((atual) => !atual)}
                  aria-label={mostrarSenha ? 'Ocultar senha' : 'Mostrar senha'}
                  aria-pressed={mostrarSenha}
                >
                  {mostrarSenha ? (
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
                      <path d="M3 3l18 18" />
                      <path d="M10.6 10.6a2 2 0 0 0 2.8 2.8" />
                      <path d="M9.9 5.1A10.9 10.9 0 0 1 12 5c6 0 9.5 7 9.5 7a16.5 16.5 0 0 1-3.1 4.1" />
                      <path d="M6.2 6.2A16.5 16.5 0 0 0 2.5 12s3.5 7 9.5 7a9.7 9.7 0 0 0 4.2-.9" />
                    </svg>
                  ) : (
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
                      <path d="M2.5 12s3.5-7 9.5-7 9.5 7 9.5 7-3.5 7-9.5 7-9.5-7-9.5-7Z" />
                      <circle cx="12" cy="12" r="3" />
                    </svg>
                  )}
                </button>
              </div>
              {errosCampos.senha ? (
                <span id="login-senha-erro" className="campo-mensagem-erro" role="alert">
                  {errosCampos.senha}
                </span>
              ) : null}
            </div>

            <button type="submit" className="botao-primario" disabled={enviando}>
              {enviando ? 'Entrando...' : 'Entrar'}
            </button>
          </form>

          <footer className="cartao-rodape">
            <span className="cartao-rodape-texto">Ainda não possui workspace?</span>
            <Link to="/cadastro" className="link-acao">
              Criar Conta
            </Link>
          </footer>
        </section>
      </main>
    </div>
  );
}
