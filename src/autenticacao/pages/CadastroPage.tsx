import { useState, type FormEvent } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { ErroApi } from '../../infrastructure/api/cliente-http.ts';
import PainelMarca from '../components/PainelMarca.tsx';
import { useSessao } from '../services/contexto-sessao.ts';
import {
  mapearErrosCamposApi,
  normalizarEmail,
  obterMensagemErroAutenticacao,
  validarCadastro,
  type MapaErrosCampos,
} from '../services/validacao-autenticacao.ts';
import '../assets/css/autenticacao.css';

const CAMPOS_CADASTRO = ['nome', 'email', 'senha'] as const;

export default function CadastroPage() {
  const { autenticado, carregandoSessao, cadastrar } = useSessao();
  const navigate = useNavigate();

  const [nome, setNome] = useState<string>('');
  const [email, setEmail] = useState<string>('');
  const [senha, setSenha] = useState<string>('');
  const [mostrarSenha, setMostrarSenha] = useState<boolean>(false);
  const [errosCampos, setErrosCampos] = useState<MapaErrosCampos>({});
  const [erroGeral, setErroGeral] = useState<string>('');
  const [enviando, setEnviando] = useState<boolean>(false);

  if (carregandoSessao) {
    return (
      <div className="estado-carregamento-sessao" role="status" aria-live="polite">
        <span className="indicador-carregamento" aria-hidden="true" />
        <span>Validando sessão...</span>
      </div>
    );
  }

  if (autenticado) {
    return <Navigate to="/" replace />;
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

    const errosValidacao = validarCadastro({ nome, email, senha });
    if (Object.keys(errosValidacao).length > 0) {
      setErrosCampos(errosValidacao);
      return;
    }

    const emailNormalizado = normalizarEmail(email);
    setErrosCampos({});
    setEnviando(true);

    try {
      await cadastrar({ nome: nome.trim(), email: emailNormalizado, senha });
      navigate('/login', {
        replace: true,
        state: {
          emailCadastrado: emailNormalizado,
          mensagemSucesso: 'Conta criada com sucesso. Faça login para acessar seu workspace.',
        },
      });
    } catch (erro) {
      if (erro instanceof ErroApi && erro.status === 409) {
        setErrosCampos({
          email: erro.message || 'Já existe uma conta cadastrada com este e-mail.',
        });
      } else if (erro instanceof ErroApi && erro.status === 400 && Array.isArray(erro.campos)) {
        const { erros, naoMapeados } = mapearErrosCamposApi(erro.campos, CAMPOS_CADASTRO);
        setErrosCampos(erros);
        if (naoMapeados.length > 0) {
          setErroGeral(naoMapeados.join(' '));
        } else if (Object.keys(erros).length === 0) {
          setErroGeral(obterMensagemErroAutenticacao(erro, 'Revise os dados informados.'));
        }
      } else {
        setErroGeral(
          obterMensagemErroAutenticacao(erro, 'Não foi possível criar sua conta agora.')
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
        <section className="cartao-autenticacao" aria-labelledby="titulo-cadastro">
          <header className="cartao-cabecalho">
            <h2 id="titulo-cadastro" className="cartao-titulo">
              Criar conta no ForjaSprint
            </h2>
            <p className="cartao-subtitulo">
              Configure seu primeiro projeto e cofre BYOK em minutos.
            </p>
          </header>

          {erroGeral ? (
            <div className="alerta-autenticacao alerta-erro" role="alert">
              {erroGeral}
            </div>
          ) : null}

          <form className="formulario-autenticacao" onSubmit={lidarComSubmissao} noValidate>
            <div className="campo-grupo">
              <label htmlFor="cadastro-nome" className="campo-rotulo">
                Nome completo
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
                  <circle cx="12" cy="8" r="4" />
                  <path d="M5 20a7 7 0 0 1 14 0" />
                </svg>
                <input
                  id="cadastro-nome"
                  name="nome"
                  type="text"
                  autoComplete="name"
                  maxLength={120}
                  placeholder="Ex.: João Luis"
                  value={nome}
                  onChange={(e) => {
                    setNome(e.target.value);
                    limparErroCampo('nome');
                  }}
                  aria-invalid={Boolean(errosCampos.nome)}
                  aria-describedby={errosCampos.nome ? 'cadastro-nome-erro' : undefined}
                  className={`campo-input campo-input-com-icone${
                    errosCampos.nome ? ' campo-input-erro' : ''
                  }`}
                />
              </div>
              {errosCampos.nome ? (
                <span id="cadastro-nome-erro" className="campo-mensagem-erro" role="alert">
                  {errosCampos.nome}
                </span>
              ) : null}
            </div>

            <div className="campo-grupo">
              <label htmlFor="cadastro-email" className="campo-rotulo">
                E-mail corporativo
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
                  id="cadastro-email"
                  name="email"
                  type="email"
                  inputMode="email"
                  autoComplete="email"
                  maxLength={255}
                  placeholder="voce@empresa.com.br"
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    limparErroCampo('email');
                  }}
                  aria-invalid={Boolean(errosCampos.email)}
                  aria-describedby={errosCampos.email ? 'cadastro-email-erro' : undefined}
                  className={`campo-input campo-input-com-icone${
                    errosCampos.email ? ' campo-input-erro' : ''
                  }`}
                />
              </div>
              {errosCampos.email ? (
                <span id="cadastro-email-erro" className="campo-mensagem-erro" role="alert">
                  {errosCampos.email}
                </span>
              ) : null}
            </div>

            <div className="campo-grupo">
              <label htmlFor="cadastro-senha" className="campo-rotulo">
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
                  id="cadastro-senha"
                  name="senha"
                  type={mostrarSenha ? 'text' : 'password'}
                  autoComplete="new-password"
                  maxLength={72}
                  placeholder="Mínimo 8 caracteres"
                  value={senha}
                  onChange={(e) => {
                    setSenha(e.target.value);
                    limparErroCampo('senha');
                  }}
                  aria-invalid={Boolean(errosCampos.senha)}
                  aria-describedby={errosCampos.senha ? 'cadastro-senha-erro' : undefined}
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
                <span id="cadastro-senha-erro" className="campo-mensagem-erro" role="alert">
                  {errosCampos.senha}
                </span>
              ) : null}
            </div>

            <button type="submit" className="botao-primario" disabled={enviando}>
              {enviando ? 'Criando conta...' : 'Criar Conta'}
            </button>
          </form>

          <footer className="cartao-rodape">
            <span className="cartao-rodape-texto">Já possui uma conta?</span>
            <Link to="/login" className="link-acao">
              Entrar
            </Link>
          </footer>
        </section>
      </main>
    </div>
  );
}
