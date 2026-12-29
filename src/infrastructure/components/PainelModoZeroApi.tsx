import { useEffect, useId, useRef, useState } from 'react';
import { ErroApi } from '../api/cliente-http.ts';
import {
  copiarTextoParaAreaTransferencia,
  extrairMensagemErroOrquestracao,
  gerarPromptOficial,
  validarJsonExterno,
} from '../services/orquestracao-ia-service.ts';
import type {
  PainelModoZeroApiProps,
  PromptOficialResponse,
  ResultadoValidacaoJsonResponse,
} from '../types/orquestracao-ia.ts';
import './painel-modo-zero-api.css';

const LIMITE_CARACTERES_JSON = 100_000;
const DURACAO_FEEDBACK_COPIA_MS = 2_500;

/**
 * Painel reutilizavel do Modo Zero-API (Copiar Prompt Oficial -> Colar JSON -> Validar e Importar).
 * Carrega o prompt oficial automaticamente ao montar e trata erros de schema de forma acionavel.
 */
export default function PainelModoZeroApi(props: PainelModoZeroApiProps) {
  return <PainelModoZeroApiConteudo key={`${props.projetoId}:${props.etapa}`} {...props} />;
}

function PainelModoZeroApiConteudo({
  projetoId,
  etapa,
  sessaoDiscoveryId = null,
  contextoAdicional = null,
  onJsonValidado,
  onSessaoExpirada,
  textoBotaoValidar = 'Validar e Importar JSON',
  placeholderJson = 'Cole aqui o JSON gerado pela sua IA web (mesmo envolto em ```json ... ```)...',
}: PainelModoZeroApiProps) {
  const idTextareaJson = useId();
  const [promptOficial, setPromptOficial] = useState<PromptOficialResponse | null>(null);
  const [carregandoPrompt, setCarregandoPrompt] = useState(true);
  const [erroPrompt, setErroPrompt] = useState<string | null>(null);
  const [tentativaRecarga, setTentativaRecarga] = useState(0);

  const [jsonBruto, setJsonBruto] = useState('');
  const [validando, setValidando] = useState(false);
  const [resultadoErro, setResultadoErro] = useState<ResultadoValidacaoJsonResponse | null>(null);
  const [erroGeral, setErroGeral] = useState<string | null>(null);
  const [sucessoValidacao, setSucessoValidacao] = useState(false);

  const [promptCopiado, setPromptCopiado] = useState(false);
  const [correcaoCopiada, setCorrecaoCopiada] = useState(false);

  const timerPromptRef = useRef<number | null>(null);
  const timerCorrecaoRef = useRef<number | null>(null);
  const versaoValidacaoRef = useRef(0);
  const onSessaoExpiradaRef = useRef(onSessaoExpirada);

  // Mantem referencia estavel do callback para evitar refazer POST de prompt quando o pai passa funcao inline.
  useEffect(() => {
    onSessaoExpiradaRef.current = onSessaoExpirada;
  }, [onSessaoExpirada]);

  useEffect(() => {
    return () => {
      versaoValidacaoRef.current += 1;
      if (timerPromptRef.current !== null) {
        window.clearTimeout(timerPromptRef.current);
      }
      if (timerCorrecaoRef.current !== null) {
        window.clearTimeout(timerCorrecaoRef.current);
      }
    };
  }, []);

  // Carrega automaticamente o prompt oficial na montagem e quando o contexto da etapa muda,
  // descartando respostas obsoletas em trocas rapidas de parametro.
  useEffect(() => {
    let cancelado = false;

    async function carregarPrompt(): Promise<void> {
      setCarregandoPrompt(true);
      setErroPrompt(null);

      try {
        const resposta = await gerarPromptOficial(projetoId, {
          etapa,
          sessaoDiscoveryId,
          contextoAdicional,
        });
        if (!cancelado) {
          setPromptOficial(resposta);
        }
      } catch (erro) {
        if (cancelado) {
          return;
        }
        if (erro instanceof ErroApi && erro.status === 401) {
          onSessaoExpiradaRef.current?.();
        }
        setPromptOficial(null);
        setErroPrompt(
          extrairMensagemErroOrquestracao(
            erro,
            'Não foi possível carregar o prompt oficial desta etapa.'
          )
        );
      } finally {
        if (!cancelado) {
          setCarregandoPrompt(false);
        }
      }
    }

    void carregarPrompt();

    return () => {
      cancelado = true;
    };
  }, [projetoId, etapa, sessaoDiscoveryId, contextoAdicional, tentativaRecarga]);

  async function copiarPromptOficial(): Promise<void> {
    if (!promptOficial?.promptProntoParaCopiar) {
      return;
    }

    const copiado = await copiarTextoParaAreaTransferencia(promptOficial.promptProntoParaCopiar);
    if (!copiado) {
      setErroGeral('Não foi possível copiar automaticamente. Selecione o texto do prompt acima.');
      return;
    }

    setErroGeral(null);
    setPromptCopiado(true);
    if (timerPromptRef.current !== null) {
      window.clearTimeout(timerPromptRef.current);
    }
    timerPromptRef.current = window.setTimeout(() => {
      setPromptCopiado(false);
    }, DURACAO_FEEDBACK_COPIA_MS);
  }

  async function copiarPromptCorrecao(): Promise<void> {
    if (!resultadoErro?.promptCorrecao) {
      return;
    }

    const copiado = await copiarTextoParaAreaTransferencia(resultadoErro.promptCorrecao);
    if (!copiado) {
      setErroGeral('Não foi possível copiar o prompt de correção automaticamente.');
      return;
    }

    setErroGeral(null);
    setCorrecaoCopiada(true);
    if (timerCorrecaoRef.current !== null) {
      window.clearTimeout(timerCorrecaoRef.current);
    }
    timerCorrecaoRef.current = window.setTimeout(() => {
      setCorrecaoCopiada(false);
    }, DURACAO_FEEDBACK_COPIA_MS);
  }

  async function validarEImportarJson(): Promise<void> {
    const conteudo = jsonBruto.trim();
    setSucessoValidacao(false);

    if (!conteudo) {
      setResultadoErro(null);
      setErroGeral('Cole o JSON retornado pela IA web antes de validar.');
      return;
    }

    if (conteudo.length > LIMITE_CARACTERES_JSON) {
      setResultadoErro(null);
      setErroGeral(`O JSON excede o limite máximo de ${LIMITE_CARACTERES_JSON} caracteres.`);
      return;
    }

    const versaoAtual = versaoValidacaoRef.current + 1;
    versaoValidacaoRef.current = versaoAtual;

    setValidando(true);
    setErroGeral(null);
    setResultadoErro(null);
    setCorrecaoCopiada(false);

    let resultado: ResultadoValidacaoJsonResponse;
    try {
      resultado = await validarJsonExterno(projetoId, {
        etapa,
        jsonBruto: conteudo,
      });
    } catch (erro) {
      if (versaoAtual !== versaoValidacaoRef.current) {
        return;
      }
      if (erro instanceof ErroApi && erro.status === 401) {
        onSessaoExpiradaRef.current?.();
      }
      setErroGeral(
        extrairMensagemErroOrquestracao(erro, 'Não foi possível validar o JSON no momento.')
      );
      setValidando(false);
      return;
    }

    if (versaoAtual !== versaoValidacaoRef.current) {
      return;
    }

    if (!resultado.valido) {
      setResultadoErro(resultado);
      setValidando(false);
      return;
    }

    try {
      await onJsonValidado(conteudo, resultado);
      if (versaoAtual === versaoValidacaoRef.current) {
        setJsonBruto('');
        setResultadoErro(null);
        setSucessoValidacao(true);
      }
    } catch (erro) {
      if (versaoAtual !== versaoValidacaoRef.current) {
        return;
      }
      if (erro instanceof ErroApi && erro.status === 401) {
        onSessaoExpiradaRef.current?.();
      }
      setSucessoValidacao(false);
      setErroGeral(
        extrairMensagemErroOrquestracao(
          erro,
          'O JSON é válido, mas não foi possível importá-lo no momento.'
        )
      );
    } finally {
      if (versaoAtual === versaoValidacaoRef.current) {
        setValidando(false);
      }
    }
  }

  const totalErrosSchema = resultadoErro?.errosValidacao.length ?? 0;
  const tituloErroSchema =
    totalErrosSchema > 0
      ? `JSON fora do schema oficial (${totalErrosSchema} ${
          totalErrosSchema === 1 ? 'campo pendente' : 'campos pendentes'
        })`
      : 'JSON fora do schema oficial. Revise os campos obrigatórios.';

  return (
    <div className="painel-zero-api">
      <section aria-label="Passo 1: Copiar Prompt Oficial" className="painel-zero-api-card">
        <div className="painel-zero-api-cabecalho">
          <div className="painel-zero-api-titulo-grupo">
            <span className="painel-zero-api-badge-passo">01</span>
            <h2 className="painel-zero-api-titulo">Copiar Prompt Oficial com JSON Schema</h2>
          </div>

          <div className="painel-zero-api-acoes-prompt">
            {promptOficial ? (
              <span className="painel-zero-api-schema-badge">
                Schema v{promptOficial.versaoSchema}
              </span>
            ) : null}

            <button
              type="button"
              className="painel-zero-api-botao-primario"
              disabled={carregandoPrompt || !promptOficial}
              onClick={() => void copiarPromptOficial()}
            >
              {promptCopiado ? (
                <span>Copiado ✓</span>
              ) : (
                <>
                  <svg
                    width="14"
                    height="14"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                  >
                    <rect x="9" y="9" width="13" height="13" rx="2" ry="2" />
                    <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
                  </svg>
                  <span>Copiar Prompt Oficial</span>
                </>
              )}
            </button>
            <span className="painel-zero-api-sr-only" aria-live="polite">
              {promptCopiado ? 'Prompt oficial copiado para a área de transferência.' : ''}
            </span>
          </div>
        </div>

        {carregandoPrompt ? (
          <div className="painel-zero-api-estado" role="status">
            Carregando prompt oficial da etapa...
          </div>
        ) : erroPrompt ? (
          <div className="painel-zero-api-alerta-erro" role="alert">
            <div className="painel-zero-api-alerta-cabecalho">
              <p className="painel-zero-api-alerta-titulo">{erroPrompt}</p>
              <button
                type="button"
                className="painel-zero-api-botao-secundario"
                onClick={() => setTentativaRecarga((atual) => atual + 1)}
              >
                Tentar novamente
              </button>
            </div>
          </div>
        ) : promptOficial ? (
          <pre className="painel-zero-api-preview" tabIndex={0}>
            <code>{promptOficial.promptProntoParaCopiar}</code>
          </pre>
        ) : null}
      </section>

      <section aria-label="Passo 2: Colar JSON Gerado" className="painel-zero-api-card">
        <div className="painel-zero-api-titulo-grupo">
          <span className="painel-zero-api-badge-passo">02</span>
          <label htmlFor={idTextareaJson} className="painel-zero-api-titulo">
            Colar JSON Gerado pela IA Web
          </label>
        </div>

        <textarea
          id={idTextareaJson}
          rows={9}
          spellCheck={false}
          disabled={validando}
          value={jsonBruto}
          onChange={(evento) => {
            setJsonBruto(evento.target.value);
            if (sucessoValidacao) {
              setSucessoValidacao(false);
            }
          }}
          placeholder={placeholderJson}
          className="painel-zero-api-textarea"
        />

        {resultadoErro ? (
          <div role="alert" className="painel-zero-api-alerta-erro">
            <div className="painel-zero-api-alerta-cabecalho">
              <div className="painel-zero-api-alerta-conteudo">
                <p className="painel-zero-api-alerta-titulo">{tituloErroSchema}</p>
                {totalErrosSchema > 0 ? (
                  <ul className="painel-zero-api-lista-erros">
                    {resultadoErro.errosValidacao.map((erroItem, indice) => (
                      <li key={`${indice}-${erroItem}`}>{erroItem}</li>
                    ))}
                  </ul>
                ) : null}
              </div>

              {resultadoErro.promptCorrecao ? (
                <>
                  <button
                    type="button"
                    className="painel-zero-api-botao-secundario"
                    onClick={() => void copiarPromptCorrecao()}
                  >
                    {correcaoCopiada ? 'Copiado ✓' : 'Copiar Prompt de Correção'}
                  </button>
                  <span className="painel-zero-api-sr-only" aria-live="polite">
                    {correcaoCopiada ? 'Prompt de correção copiado para a área de transferência.' : ''}
                  </span>
                </>
              ) : null}
            </div>
          </div>
        ) : null}

        {erroGeral ? (
          <div role="alert" className="painel-zero-api-alerta-erro">
            <p className="painel-zero-api-alerta-titulo">{erroGeral}</p>
          </div>
        ) : null}

        {sucessoValidacao ? (
          <div role="status" className="painel-zero-api-alerta-sucesso">
            JSON validado contra o schema oficial com sucesso.
          </div>
        ) : null}

        <div className="painel-zero-api-rodape">
          <button
            type="button"
            className="painel-zero-api-botao-primario painel-zero-api-botao-validar"
            disabled={validando}
            onClick={() => void validarEImportarJson()}
          >
            {validando ? 'Validando JSON...' : textoBotaoValidar}
          </button>
        </div>
      </section>
    </div>
  );
}
