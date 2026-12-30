import { useEffect, useId, useMemo, useRef, useState, type FormEvent } from 'react';
import { ErroApi } from '../../infrastructure/api/cliente-http.ts';
import { copiarTextoParaAreaTransferencia } from '../../infrastructure/services/orquestracao-ia-service.ts';
import { criarHistoria, estruturarHistoriaComIa } from '../services/servico-backlog.ts';
import {
  LIMITES_BACKLOG,
  PRIORIDADES_MOSCOW,
  criarCriterioBddVazio,
  montarPromptZeroApiHistoria,
  obterMensagemErroBacklog,
  validarEParsearRascunhoHistoriaZeroApi,
  validarFormularioHistoria,
} from '../services/validacao-backlog.ts';
import type {
  CriterioBdd,
  EpicoResponse,
  HistoriaResponse,
  PrioridadeItem,
} from '../types/backlog.ts';

interface ModalNovaHistoriaProps {
  projetoId: number;
  nomeProjeto: string;
  epicos: EpicoResponse[];
  epicoInicialId: number | null;
  byokDisponivel: boolean;
  rotuloStatusIa: string;
  onFechar: () => void;
  onCriada: (historia: HistoriaResponse) => void;
  onSessaoExpirada: () => void;
}

const SELETOR_FOCAVEIS =
  'button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

const DURACAO_FEEDBACK_COPIA_MS = 2_500;

/**
 * Modal contextual + Nova Historia (Manual, Estruturar com IA via BYOK ou Modo Zero-API local).
 */
export default function ModalNovaHistoria({
  projetoId,
  nomeProjeto,
  epicos,
  epicoInicialId,
  byokDisponivel,
  rotuloStatusIa,
  onFechar,
  onCriada,
  onSessaoExpirada,
}: ModalNovaHistoriaProps) {
  const idBase = useId();
  const [epicoId, setEpicoId] = useState<number>(epicoInicialId ?? epicos[0]?.id ?? 0);
  const [prioridade, setPrioridade] = useState<PrioridadeItem>('MUST');
  const [titulo, setTitulo] = useState('');
  const [contextoCurto, setContextoCurto] = useState('');
  const [descricaoInvest, setDescricaoInvest] = useState('');
  const [criteriosBdd, setCriteriosBdd] = useState<CriterioBdd[]>([criarCriterioBddVazio()]);

  const [estruturando, setEstruturando] = useState(false);
  const [salvando, setSalvando] = useState(false);
  const [erroGeral, setErroGeral] = useState<string | null>(null);
  const [sucessoIa, setSucessoIa] = useState<string | null>(null);

  const [zeroApiAberto, setZeroApiAberto] = useState(false);
  const [jsonZeroApi, setJsonZeroApi] = useState('');
  const [errosZeroApi, setErrosZeroApi] = useState<string[]>([]);
  const [promptCopiado, setPromptCopiado] = useState(false);

  const dialogRef = useRef<HTMLElement>(null);
  const inputTituloRef = useRef<HTMLInputElement>(null);
  const ocupadoRef = useRef(false);
  const montadoRef = useRef(true);
  const timerCopiaRef = useRef<number | null>(null);
  const onFecharRef = useRef(onFechar);

  const ocupado = estruturando || salvando;

  useEffect(() => {
    ocupadoRef.current = ocupado;
  }, [ocupado]);

  useEffect(() => {
    onFecharRef.current = onFechar;
  }, [onFechar]);

  useEffect(() => {
    montadoRef.current = true;
    return () => {
      montadoRef.current = false;
      if (timerCopiaRef.current !== null) {
        window.clearTimeout(timerCopiaRef.current);
      }
    };
  }, []);

  useEffect(() => {
    const focoAnterior = document.activeElement as HTMLElement | null;
    inputTituloRef.current?.focus();

    function aoPressionarTecla(evento: KeyboardEvent) {
      if (evento.key === 'Escape' && !ocupadoRef.current) {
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
        evento.preventDefault();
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

  const epicoSelecionado = useMemo(
    () => epicos.find((item) => item.id === epicoId) ?? null,
    [epicos, epicoId]
  );

  const promptZeroApi = useMemo(
    () =>
      montarPromptZeroApiHistoria({
        nomeProjeto,
        epico: epicoSelecionado,
        titulo,
        contextoCurto,
        prioridade,
      }),
    [nomeProjeto, epicoSelecionado, titulo, contextoCurto, prioridade]
  );

  function atualizarCriterio(indice: number, campo: keyof CriterioBdd, valor: string) {
    setCriteriosBdd((anterior) =>
      anterior.map((item, idx) => (idx === indice ? { ...item, [campo]: valor } : item))
    );
  }

  function removerCriterio(indice: number) {
    if (criteriosBdd.length <= 1) {
      return;
    }
    setCriteriosBdd((anterior) => anterior.filter((_, idx) => idx !== indice));
  }

  async function aoEstruturarComIa() {
    if (ocupadoRef.current || !byokDisponivel) {
      return;
    }
    if (!epicoId || epicoId <= 0) {
      setErroGeral('Selecione o Épico Pai antes de estruturar com IA.');
      return;
    }
    const tituloLimpo = titulo.trim();
    if (!tituloLimpo) {
      setErroGeral('Informe o Título da História para que a IA estruture INVEST e BDD.');
      inputTituloRef.current?.focus();
      return;
    }

    ocupadoRef.current = true;
    setEstruturando(true);
    setErroGeral(null);
    setSucessoIa(null);

    try {
      const rascunho = await estruturarHistoriaComIa(projetoId, {
        epicoId,
        titulo: tituloLimpo,
        contextoCurto: contextoCurto.trim() || null,
      });
      if (!montadoRef.current) {
        return;
      }

      setTitulo(rascunho.titulo);
      setDescricaoInvest(rascunho.descricaoInvest);
      setPrioridade(rascunho.prioridade);
      setCriteriosBdd(
        rascunho.criteriosBdd.length > 0 ? rascunho.criteriosBdd : [criarCriterioBddVazio()]
      );
      setSucessoIa('Rascunho INVEST + BDD preenchido. Revise os campos abaixo antes de salvar.');
    } catch (erro) {
      if (!montadoRef.current) {
        return;
      }
      if (erro instanceof ErroApi && erro.status === 401) {
        onSessaoExpirada();
        return;
      }
      setErroGeral(
        obterMensagemErroBacklog(
          erro,
          'Não foi possível estruturar a história com a IA configurada.'
        )
      );
    } finally {
      ocupadoRef.current = false;
      if (montadoRef.current) {
        setEstruturando(false);
      }
    }
  }

  async function aoCopiarPromptZeroApi() {
    const copiado = await copiarTextoParaAreaTransferencia(promptZeroApi);
    if (!copiado) {
      setErrosZeroApi([
        'Não foi possível copiar automaticamente. Selecione e copie o prompt acima.',
      ]);
      return;
    }
    setErrosZeroApi([]);
    setPromptCopiado(true);
    if (timerCopiaRef.current !== null) {
      window.clearTimeout(timerCopiaRef.current);
    }
    timerCopiaRef.current = window.setTimeout(() => {
      setPromptCopiado(false);
    }, DURACAO_FEEDBACK_COPIA_MS);
  }

  function aoAplicarJsonZeroApi() {
    if (ocupadoRef.current) {
      return;
    }
    const resultado = validarEParsearRascunhoHistoriaZeroApi(jsonZeroApi);
    if (!resultado.valido) {
      setErrosZeroApi(resultado.erros);
      return;
    }

    setErrosZeroApi([]);
    setErroGeral(null);
    setTitulo(resultado.rascunho.titulo);
    setDescricaoInvest(resultado.rascunho.descricaoInvest);
    setPrioridade(resultado.rascunho.prioridade);
    setCriteriosBdd(resultado.rascunho.criteriosBdd);
    setJsonZeroApi('');
    setZeroApiAberto(false);
    setSucessoIa('JSON aplicado ao rascunho. Revise os campos e clique em Salvar História.');
  }

  async function aoSubmeter(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    if (ocupadoRef.current) {
      return;
    }

    const erroValidacao = validarFormularioHistoria({
      epicoId: epicoId > 0 ? epicoId : null,
      titulo,
      descricaoInvest,
      prioridade,
      criteriosBdd,
    });
    if (erroValidacao) {
      setErroGeral(erroValidacao);
      return;
    }

    ocupadoRef.current = true;
    setSalvando(true);
    setErroGeral(null);

    try {
      const criada = await criarHistoria(projetoId, {
        epicoId,
        titulo: titulo.trim(),
        descricaoInvest: descricaoInvest.trim(),
        prioridade,
        criteriosBdd: criteriosBdd.map((item) => ({
          cenario: item.cenario.trim(),
          dado: item.dado.trim(),
          quando: item.quando.trim(),
          entao: item.entao.trim(),
        })),
      });
      if (!montadoRef.current) {
        return;
      }
      onCriada(criada);
    } catch (erro) {
      if (!montadoRef.current) {
        return;
      }
      if (erro instanceof ErroApi && erro.status === 401) {
        onSessaoExpirada();
        return;
      }
      setErroGeral(obterMensagemErroBacklog(erro, 'Não foi possível salvar a nova história.'));
    } finally {
      ocupadoRef.current = false;
      if (montadoRef.current) {
        setSalvando(false);
      }
    }
  }

  return (
    <div
      className="backlog-modal-overlay"
      role="presentation"
      onClick={(evento) => {
        if (evento.target === evento.currentTarget && !ocupado) {
          onFechar();
        }
      }}
    >
      <section
        ref={dialogRef}
        className="backlog-modal backlog-modal-nova-historia"
        role="dialog"
        aria-modal="true"
        aria-labelledby={`${idBase}-titulo-modal`}
      >
        <header className="backlog-modal-cabecalho">
          <div className="backlog-modal-titulo-grupo">
            <h2 id={`${idBase}-titulo-modal`} className="backlog-modal-titulo">
              Nova História
            </h2>
            <span className="backlog-modal-etiqueta">Backlog Macro</span>
          </div>

          <button
            type="button"
            className="backlog-modal-fechar"
            aria-label="Fechar modal"
            disabled={ocupado}
            onClick={onFechar}
          >
            ×
          </button>
        </header>

        <form className="backlog-modal-formulario" onSubmit={(evento) => void aoSubmeter(evento)}>
          <div className="backlog-modal-corpo">
            <div className="backlog-form-grade-dupla">
              <div className="backlog-campo">
                <label htmlFor={`${idBase}-epico`} className="backlog-label">
                  Épico Pai
                </label>
                <select
                  id={`${idBase}-epico`}
                  className="backlog-select"
                  value={epicoId}
                  disabled={ocupado}
                  onChange={(evento) => setEpicoId(Number(evento.target.value))}
                >
                  {epicos.map((epico) => (
                    <option key={epico.id} value={epico.id}>
                      {`${epico.codigo} • ${epico.titulo}`}
                    </option>
                  ))}
                </select>
              </div>

              <div className="backlog-campo">
                <span className="backlog-label">Prioridade (MoSCoW)</span>
                <div className="backlog-moscow-grupo" role="radiogroup" aria-label="Prioridade MoSCoW">
                  {PRIORIDADES_MOSCOW.map((opcao) => (
                    <button
                      key={opcao}
                      type="button"
                      role="radio"
                      aria-checked={prioridade === opcao}
                      disabled={ocupado}
                      className={`backlog-moscow-opcao codigo-mono${
                        prioridade === opcao ? ' backlog-moscow-opcao-ativa' : ''
                      }`}
                      onClick={() => setPrioridade(opcao)}
                    >
                      {opcao}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="backlog-campo">
              <label htmlFor={`${idBase}-titulo`} className="backlog-label">
                Título da História
              </label>
              <input
                ref={inputTituloRef}
                id={`${idBase}-titulo`}
                type="text"
                maxLength={LIMITES_BACKLOG.titulo}
                disabled={ocupado}
                placeholder="Ex.: Lembrete automático 2h antes do corte via WhatsApp"
                value={titulo}
                onChange={(evento) => setTitulo(evento.target.value)}
                className="backlog-input"
              />
            </div>

            <div className="backlog-campo">
              <label htmlFor={`${idBase}-contexto`} className="backlog-label">
                Contexto ou diferencial (opcional)
              </label>
              <textarea
                id={`${idBase}-contexto`}
                rows={2}
                maxLength={LIMITES_BACKLOG.contextoCurto}
                disabled={ocupado}
                placeholder="Ex.: Enviar link direto para confirmar ou remarcar com 1 toque, sem precisar responder texto."
                value={contextoCurto}
                onChange={(evento) => setContextoCurto(evento.target.value)}
                className="backlog-textarea"
              />
            </div>

            <div className="backlog-barra-estruturar">
              <button
                type="button"
                className="backlog-btn-estruturar-ia"
                disabled={ocupado || !byokDisponivel}
                title={
                  !byokDisponivel
                    ? 'Configure uma chave ativa em IA (BYOK) ou clique em Usar Modo Zero-API.'
                    : 'Preencher descrição INVEST e critérios BDD usando sua IA configurada'
                }
                onClick={() => void aoEstruturarComIa()}
              >
                <span aria-hidden="true">✦</span>
                <span>
                  {estruturando
                    ? 'Estruturando INVEST + BDD...'
                    : 'Estruturar INVEST + BDD com IA'}
                </span>
              </button>

              <button
                type="button"
                className="backlog-btn-zero-api-link"
                disabled={ocupado}
                onClick={() => {
                  setZeroApiAberto((aberto) => !aberto);
                  setErrosZeroApi([]);
                }}
              >
                {zeroApiAberto ? 'Ocultar Modo Zero-API' : 'Usar Modo Zero-API'}
              </button>
            </div>

            {zeroApiAberto ? (
              <div className="backlog-zero-api-local" aria-label="Modo Zero-API para nova história">
                <div className="backlog-zero-api-local-topo">
                  <span className="backlog-zero-api-local-titulo">
                    Modo Zero-API • Rascunho de História
                  </span>
                  <button
                    type="button"
                    className="backlog-btn-secundario"
                    disabled={ocupado}
                    onClick={() => void aoCopiarPromptZeroApi()}
                  >
                    {promptCopiado ? 'Prompt copiado ✓' : 'Copiar Prompt da História'}
                  </button>
                </div>

                <textarea
                  rows={5}
                  spellCheck={false}
                  disabled={ocupado}
                  value={jsonZeroApi}
                  onChange={(evento) => setJsonZeroApi(evento.target.value)}
                  placeholder='Cole aqui o JSON retornado pela sua IA web ({ "titulo", "descricaoInvest", "prioridade", "criteriosBdd" })...'
                  className="backlog-textarea codigo-mono"
                />

                {errosZeroApi.length > 0 ? (
                  <div className="backlog-alerta-erro" role="alert">
                    <ul className="backlog-lista-erros-inline">
                      {errosZeroApi.map((item, idx) => (
                        <li key={`${idx}-${item}`}>{item}</li>
                      ))}
                    </ul>
                  </div>
                ) : null}

                <div className="backlog-zero-api-local-rodape">
                  <button
                    type="button"
                    className="backlog-btn-menta-contorno"
                    disabled={ocupado}
                    onClick={aoAplicarJsonZeroApi}
                  >
                    Aplicar JSON ao Rascunho
                  </button>
                </div>
              </div>
            ) : null}

            <hr className="backlog-divisor-modal" />

            {sucessoIa ? (
              <div className="backlog-alerta-sucesso" role="status">
                {sucessoIa}
              </div>
            ) : null}

            <div className="backlog-campo">
              <div className="backlog-label-com-tag">
                <label htmlFor={`${idBase}-invest`} className="backlog-label">
                  Descrição (INVEST)
                </label>
                <span className="backlog-tag-editavel">Editável</span>
              </div>
              <textarea
                id={`${idBase}-invest`}
                rows={3}
                maxLength={LIMITES_BACKLOG.descricaoInvest}
                disabled={ocupado}
                placeholder="Como <persona>, quero <ação>, para <benefício verificável>."
                value={descricaoInvest}
                onChange={(evento) => setDescricaoInvest(evento.target.value)}
                className="backlog-textarea"
              />
            </div>

            <div className="backlog-campo">
              <div className="backlog-bdd-cabecalho-editor">
                <span className="backlog-label">Critérios de Aceite (BDD)</span>
                <button
                  type="button"
                  className="backlog-link-menta"
                  disabled={ocupado}
                  onClick={() =>
                    setCriteriosBdd((anterior) => [...anterior, criarCriterioBddVazio()])
                  }
                >
                  + Adicionar cenário
                </button>
              </div>

              <div className="backlog-bdd-lista-editor">
                {criteriosBdd.map((criterio, indice) => {
                  const num = String(indice + 1).padStart(2, '0');
                  return (
                    <div key={indice} className="backlog-bdd-card-editor">
                      <div className="backlog-bdd-card-topo">
                        <div className="backlog-bdd-cenario-input-grupo">
                          <span className="backlog-bdd-rotulo-cenario codigo-mono">
                            CENÁRIO {num}
                          </span>
                          <input
                            type="text"
                            aria-label={`Nome do cenário ${num}`}
                            placeholder="Nome do cenário (ex.: Confirmação no prazo)"
                            maxLength={LIMITES_BACKLOG.cenarioBdd}
                            disabled={ocupado}
                            value={criterio.cenario}
                            onChange={(evento) =>
                              atualizarCriterio(indice, 'cenario', evento.target.value)
                            }
                            className="backlog-input-inline-titulo"
                          />
                        </div>

                        <button
                          type="button"
                          className="backlog-btn-icone-lixeira"
                          disabled={ocupado || criteriosBdd.length <= 1}
                          aria-label={`Remover cenário ${num}`}
                          title={
                            criteriosBdd.length <= 1
                              ? 'É obrigatório manter pelo menos 1 cenário BDD.'
                              : `Remover cenário ${num}`
                          }
                          onClick={() => removerCriterio(indice)}
                        >
                          <svg
                            width="14"
                            height="14"
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="1.8"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            aria-hidden="true"
                          >
                            <polyline points="3 6 5 6 21 6" />
                            <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" />
                            <path d="M10 11v6" />
                            <path d="M14 11v6" />
                          </svg>
                        </button>
                      </div>

                      <div className="backlog-bdd-clausulas-grid">
                        <label className="backlog-bdd-clausula-linha">
                          <span className="backlog-bdd-prefixo">Dado que</span>
                          <input
                            type="text"
                            placeholder="estado inicial ou pré-condição"
                            maxLength={LIMITES_BACKLOG.clausulaBdd}
                            disabled={ocupado}
                            value={criterio.dado}
                            onChange={(evento) =>
                              atualizarCriterio(indice, 'dado', evento.target.value)
                            }
                            className="backlog-input-clausula"
                          />
                        </label>

                        <label className="backlog-bdd-clausula-linha">
                          <span className="backlog-bdd-prefixo">Quando</span>
                          <input
                            type="text"
                            placeholder="ação executada pelo usuário ou sistema"
                            maxLength={LIMITES_BACKLOG.clausulaBdd}
                            disabled={ocupado}
                            value={criterio.quando}
                            onChange={(evento) =>
                              atualizarCriterio(indice, 'quando', evento.target.value)
                            }
                            className="backlog-input-clausula"
                          />
                        </label>

                        <label className="backlog-bdd-clausula-linha">
                          <span className="backlog-bdd-prefixo">Então</span>
                          <input
                            type="text"
                            placeholder="resultado observável esperado"
                            maxLength={LIMITES_BACKLOG.clausulaBdd}
                            disabled={ocupado}
                            value={criterio.entao}
                            onChange={(evento) =>
                              atualizarCriterio(indice, 'entao', evento.target.value)
                            }
                            className="backlog-input-clausula"
                          />
                        </label>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {erroGeral ? (
              <div className="backlog-alerta-erro" role="alert">
                {erroGeral}
              </div>
            ) : null}
          </div>

          <footer className="backlog-modal-rodape">
            <div className="backlog-modal-status-ia">
              <span
                className={`backlog-status-ponto${
                  byokDisponivel ? ' backlog-status-ponto-ativo' : ''
                }`}
                aria-hidden="true"
              />
              <span className="codigo-mono">{rotuloStatusIa}</span>
            </div>

            <div className="backlog-modal-rodape-acoes">
              <button
                type="button"
                className="backlog-btn-cancelar-texto"
                disabled={ocupado}
                onClick={onFechar}
              >
                Cancelar
              </button>
              <button type="submit" className="backlog-btn-primario" disabled={ocupado}>
                {salvando ? 'Salvando...' : 'Salvar História'}
              </button>
            </div>
          </footer>
        </form>
      </section>
    </div>
  );
}
