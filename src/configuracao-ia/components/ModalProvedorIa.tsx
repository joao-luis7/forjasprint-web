import {
  useEffect,
  useRef,
  useState,
  type FormEvent,
  type KeyboardEvent as ReactKeyboardEvent,
} from 'react';
import { ErroApi } from '../../infrastructure/api/cliente-http.ts';
import {
  atualizarConfiguracaoIa,
  criarConfiguracaoIa,
} from '../services/servico-configuracao-ia.ts';
import {
  mapearErrosCamposApiIa,
  montarPayloadConfiguracaoIa,
  obterMensagemErroConfiguracaoIa,
  validarFormularioProvedorIa,
  type MapaErrosCamposIa,
} from '../services/validacao-configuracao-ia.ts';
import {
  CATALOGO_PROVEDORES_IA,
  MAPA_PROVEDORES_IA,
  type ConfiguracaoIaResponse,
  type ProvedorIa,
} from '../types/configuracao-ia.ts';

interface ModalProvedorIaProps {
  configuracaoEmEdicao: ConfiguracaoIaResponse | null;
  onFechar: () => void;
  onSalvo: (idEditado?: number) => Promise<void> | void;
  onSessaoExpirada: () => void;
}

const SELETOR_FOCAVEIS =
  'button:not([disabled]), input:not([disabled]), [tabindex]:not([tabindex="-1"])';

/**
 * Modal adaptativo para cadastro e edicao/rotacao de provedor no Cofre BYOK.
 */
export default function ModalProvedorIa({
  configuracaoEmEdicao,
  onFechar,
  onSalvo,
  onSessaoExpirada,
}: ModalProvedorIaProps) {
  const modoEdicao = configuracaoEmEdicao !== null;
  const dialogRef = useRef<HTMLElement>(null);
  const inputModeloRef = useRef<HTMLInputElement>(null);
  const pillRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const salvandoRef = useRef(false);
  const onFecharRef = useRef(onFechar);

  const [provedor, setProvedor] = useState<ProvedorIa>(
    configuracaoEmEdicao?.provedor ?? 'GEMINI'
  );
  const [modeloPadrao, setModeloPadrao] = useState(
    configuracaoEmEdicao?.modeloPadrao ?? ''
  );
  const [urlBase, setUrlBase] = useState(configuracaoEmEdicao?.urlBase ?? '');
  const [chaveApi, setChaveApi] = useState('');
  const [padraoWorkspace, setPadraoWorkspace] = useState(
    configuracaoEmEdicao?.padraoWorkspace ?? true
  );
  const [mostrarChave, setMostrarChave] = useState(false);
  const [errosCampos, setErrosCampos] = useState<MapaErrosCamposIa>({});
  const [erroGeral, setErroGeral] = useState<string | null>(null);
  const [salvando, setSalvando] = useState(false);

  const ehOllama = provedor === 'OLLAMA';
  const provedorAlterado = modoEdicao && provedor !== configuracaoEmEdicao.provedor;
  const chaveObrigatoria = !ehOllama && (!modoEdicao || provedorAlterado);
  const metadados = MAPA_PROVEDORES_IA[provedor];

  useEffect(() => {
    salvandoRef.current = salvando;
  }, [salvando]);

  useEffect(() => {
    onFecharRef.current = onFechar;
  }, [onFechar]);

  useEffect(() => {
    const focoAnterior = document.activeElement as HTMLElement | null;
    inputModeloRef.current?.focus();

    function aoPressionarTecla(evento: KeyboardEvent) {
      if (evento.key === 'Escape' && !salvandoRef.current) {
        onFecharRef.current();
        return;
      }

      if (evento.key !== 'Tab' || !dialogRef.current) {
        return;
      }

      const focaveis = Array.from(
        dialogRef.current.querySelectorAll<HTMLElement>(SELETOR_FOCAVEIS)
      ).filter((el) => el.offsetParent !== null);

      if (focaveis.length === 0) {
        return;
      }

      const primeiro = focaveis[0];
      const ultimo = focaveis[focaveis.length - 1];

      if (evento.shiftKey && document.activeElement === primeiro) {
        evento.preventDefault();
        ultimo.focus();
      } else if (!evento.shiftKey && document.activeElement === ultimo) {
        evento.preventDefault();
        primeiro.focus();
      }
    }

    document.addEventListener('keydown', aoPressionarTecla);
    return () => {
      document.removeEventListener('keydown', aoPressionarTecla);
      focoAnterior?.focus();
    };
  }, []);

  function selecionarProvedor(novoProvedor: ProvedorIa) {
    if (novoProvedor === provedor) {
      return;
    }
    setProvedor(novoProvedor);
    setChaveApi('');
    setErrosCampos({});
    setErroGeral(null);
    setMostrarChave(false);
  }

  function aoNavegarProvedores(evento: ReactKeyboardEvent<HTMLDivElement>) {
    const teclas = ['ArrowRight', 'ArrowDown', 'ArrowLeft', 'ArrowUp'];
    if (!teclas.includes(evento.key)) {
      return;
    }
    evento.preventDefault();
    const indiceAtual = CATALOGO_PROVEDORES_IA.findIndex((item) => item.id === provedor);
    const avanco = evento.key === 'ArrowRight' || evento.key === 'ArrowDown' ? 1 : -1;
    const proximoIndice =
      (indiceAtual + avanco + CATALOGO_PROVEDORES_IA.length) % CATALOGO_PROVEDORES_IA.length;
    const proximo = CATALOGO_PROVEDORES_IA[proximoIndice];
    selecionarProvedor(proximo.id);
    pillRefs.current[proximoIndice]?.focus();
  }

  async function aoSubmeter(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    if (salvando) {
      return;
    }
    setErroGeral(null);

    const dados = { provedor, modeloPadrao, urlBase, chaveApi, padraoWorkspace };
    const errosLocais = validarFormularioProvedorIa(dados, chaveObrigatoria);

    if (Object.keys(errosLocais).length > 0) {
      setErrosCampos(errosLocais);
      return;
    }

    setErrosCampos({});
    setSalvando(true);

    try {
      const payload = montarPayloadConfiguracaoIa(dados);
      if (modoEdicao && configuracaoEmEdicao) {
        await atualizarConfiguracaoIa(configuracaoEmEdicao.id, payload);
      } else {
        await criarConfiguracaoIa(payload);
      }
      // Limpa imediatamente a chave pura do estado de memoria apos o envio.
      setChaveApi('');
      await onSalvo(configuracaoEmEdicao?.id);
    } catch (erro) {
      if (erro instanceof ErroApi && erro.status === 401) {
        setChaveApi('');
        onSessaoExpirada();
        return;
      }

      if (erro instanceof ErroApi && erro.status === 400) {
        const { erros, naoMapeados } = mapearErrosCamposApiIa(erro.campos);
        setErrosCampos(erros);
        if (naoMapeados.length > 0) {
          setErroGeral(naoMapeados.join(' '));
        } else if (Object.keys(erros).length === 0) {
          setErroGeral(erro.message);
        }
        return;
      }

      setErroGeral(
        obterMensagemErroConfiguracaoIa(
          erro,
          'Não foi possível salvar a configuração de IA. Tente novamente.'
        )
      );
    } finally {
      setSalvando(false);
    }
  }

  return (
    <div
      className="byok-modal-backdrop"
      onClick={(evento) => {
        if (evento.target === evento.currentTarget && !salvando) {
          onFechar();
        }
      }}
    >
      <section
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="byok-modal-titulo"
        className="byok-modal"
      >
        <header className="byok-modal-cabecalho">
          <h2 id="byok-modal-titulo" className="byok-modal-titulo">
            {modoEdicao ? 'Editar Provedor de IA' : 'Adicionar Provedor de IA'}
          </h2>
          <button
            type="button"
            className="byok-btn-icone"
            aria-label="Fechar modal"
            disabled={salvando}
            onClick={onFechar}
          >
            <svg
              width="18"
              height="18"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="M18 6 6 18" />
              <path d="m6 6 12 12" />
            </svg>
          </button>
        </header>

        <form className="byok-form" onSubmit={aoSubmeter} noValidate>
          {erroGeral ? (
            <div className="byok-alerta byok-alerta-erro" role="alert">
              <span>{erroGeral}</span>
            </div>
          ) : null}

          <div className="byok-campo">
            <span className="byok-label">Provedor</span>
            <div
              role="radiogroup"
              aria-label="Selecionar provedor de IA"
              className="byok-provedores-grade"
              onKeyDown={aoNavegarProvedores}
            >
              {CATALOGO_PROVEDORES_IA.map((item, indice) => {
                const ativo = item.id === provedor;
                return (
                  <button
                    key={item.id}
                    ref={(el) => {
                      pillRefs.current[indice] = el;
                    }}
                    type="button"
                    role="radio"
                    aria-checked={ativo}
                    tabIndex={ativo ? 0 : -1}
                    className={`byok-pill-provedor${ativo ? ' byok-pill-provedor-ativa' : ''}`}
                    onClick={() => selecionarProvedor(item.id)}
                  >
                    {item.nomeCurto}
                  </button>
                );
              })}
            </div>
            {errosCampos.provedor ? (
              <span className="byok-erro-campo" role="alert">
                {errosCampos.provedor}
              </span>
            ) : null}
          </div>

          <div className="byok-campo">
            <label htmlFor="byok-modelo" className="byok-label">
              Modelo padrão
            </label>
            <input
              ref={inputModeloRef}
              id="byok-modelo"
              type="text"
              value={modeloPadrao}
              placeholder={metadados.modeloPlaceholder}
              autoComplete="off"
              className={`byok-input${errosCampos.modeloPadrao ? ' byok-input-erro' : ''}`}
              aria-invalid={Boolean(errosCampos.modeloPadrao)}
              aria-describedby={errosCampos.modeloPadrao ? 'byok-modelo-erro' : undefined}
              onChange={(evento) => {
                setModeloPadrao(evento.target.value);
                if (errosCampos.modeloPadrao) {
                  setErrosCampos((anterior) => ({ ...anterior, modeloPadrao: undefined }));
                }
              }}
            />
            {errosCampos.modeloPadrao ? (
              <span id="byok-modelo-erro" className="byok-erro-campo" role="alert">
                {errosCampos.modeloPadrao}
              </span>
            ) : null}
          </div>

          {ehOllama ? (
            <div className="byok-campo">
              <label htmlFor="byok-url-base" className="byok-label">
                URL Base
              </label>
              <input
                id="byok-url-base"
                type="url"
                value={urlBase}
                placeholder="http://localhost:11434"
                autoComplete="off"
                className={`byok-input${errosCampos.urlBase ? ' byok-input-erro' : ''}`}
                aria-invalid={Boolean(errosCampos.urlBase)}
                aria-describedby="byok-url-base-info"
                onChange={(evento) => {
                  setUrlBase(evento.target.value);
                  if (errosCampos.urlBase) {
                    setErrosCampos((anterior) => ({ ...anterior, urlBase: undefined }));
                  }
                }}
              />
              {errosCampos.urlBase ? (
                <span id="byok-url-base-info" className="byok-erro-campo" role="alert">
                  {errosCampos.urlBase}
                </span>
              ) : (
                <p id="byok-url-base-info" className="byok-ajuda">
                  Endereço do servidor Ollama local ou remoto.
                </p>
              )}
            </div>
          ) : null}

          <div className="byok-campo">
            <label htmlFor="byok-chave-api" className="byok-label">
              {chaveObrigatoria ? 'Chave de API' : 'Chave de API (opcional)'}
            </label>
            <div className="byok-input-wrapper">
              <input
                id="byok-chave-api"
                type={mostrarChave ? 'text' : 'password'}
                value={chaveApi}
                placeholder={
                  modoEdicao && !ehOllama && !provedorAlterado
                    ? 'Deixe em branco para manter a chave atual'
                    : metadados.chavePlaceholder
                }
                autoComplete="new-password"
                className={`byok-input byok-input-com-icone${
                  errosCampos.chaveApi ? ' byok-input-erro' : ''
                }`}
                aria-invalid={Boolean(errosCampos.chaveApi)}
                aria-describedby="byok-chave-api-info"
                onChange={(evento) => {
                  setChaveApi(evento.target.value);
                  if (errosCampos.chaveApi) {
                    setErrosCampos((anterior) => ({ ...anterior, chaveApi: undefined }));
                  }
                }}
              />
              <button
                type="button"
                className="byok-toggle-visibilidade"
                aria-label={mostrarChave ? 'Ocultar chave de API' : 'Mostrar chave de API'}
                aria-pressed={mostrarChave}
                onClick={() => setMostrarChave((visivel) => !visivel)}
              >
                {mostrarChave ? (
                  <svg
                    width="18"
                    height="18"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.8"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                  >
                    <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94" />
                    <path d="M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19" />
                    <path d="m1 1 22 22" />
                    <path d="M14.12 14.12a3 3 0 1 1-4.24-4.24" />
                  </svg>
                ) : (
                  <svg
                    width="18"
                    height="18"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.8"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                  >
                    <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8Z" />
                    <circle cx="12" cy="12" r="3" />
                  </svg>
                )}
              </button>
            </div>
            {errosCampos.chaveApi ? (
              <span id="byok-chave-api-info" className="byok-erro-campo" role="alert">
                {errosCampos.chaveApi}
              </span>
            ) : (
              <p id="byok-chave-api-info" className="byok-ajuda">
                {ehOllama
                  ? 'Opcional para Ollama local. Se informada, será cifrada em AES-256-GCM.'
                  : modoEdicao && !provedorAlterado
                    ? 'Preencha apenas se quiser rotacionar a chave atual. Cifrada em AES-256-GCM.'
                    : 'Criptografada em AES-256-GCM. A chave pura nunca é exibida novamente.'}
              </p>
            )}
          </div>

          <div className="byok-switch-linha">
            <span
              id="byok-padrao-label"
              className="byok-switch-label"
              onClick={() => setPadraoWorkspace((atual) => !atual)}
            >
              Definir como provedor padrão do workspace
            </span>
            <button
              type="button"
              role="switch"
              aria-checked={padraoWorkspace}
              aria-labelledby="byok-padrao-label"
              className={`byok-switch${padraoWorkspace ? ' byok-switch-ativo' : ''}`}
              onClick={() => setPadraoWorkspace((atual) => !atual)}
            >
              <span className="byok-switch-pino" aria-hidden="true" />
            </button>
          </div>

          <footer className="byok-modal-rodape">
            <button
              type="button"
              className="byok-btn-secundario byok-btn-modal-secundario"
              disabled={salvando}
              onClick={onFechar}
            >
              Cancelar
            </button>
            <button type="submit" className="byok-btn-primario" disabled={salvando}>
              {salvando
                ? 'Salvando...'
                : modoEdicao
                  ? 'Salvar Alterações'
                  : 'Salvar no Cofre'}
            </button>
          </footer>
        </form>
      </section>
    </div>
  );
}
