import { useId, useState } from 'react';
import {
  LIMITES_BACKLOG,
  PRIORIDADES_MOSCOW,
  criarCriterioBddVazio,
  validarFormularioHistoria,
} from '../services/validacao-backlog.ts';
import type {
  CriterioBdd,
  EpicoResponse,
  HistoriaRequest,
  HistoriaResponse,
  PrioridadeItem,
} from '../types/backlog.ts';

interface LinhaHistoriaBacklogProps {
  historia: HistoriaResponse;
  epicos: EpicoResponse[];
  selecionada: boolean;
  expandida: boolean;
  emEdicao: boolean;
  podeEditar: boolean;
  gerando?: boolean;
  salvando: boolean;
  aprovando: boolean;
  erroEdicao: string | null;
  onAlternarSelecao: (historiaId: number) => void;
  onAlternarExpansao: (historiaId: number) => void;
  onIniciarEdicao: (historiaId: number) => void;
  onCancelarEdicao: () => void;
  onSalvarEdicao: (historiaId: number, payload: HistoriaRequest) => Promise<void>;
  onAprovarIndividual: (historiaId: number) => Promise<void>;
  onSolicitarArquivamento: (historia: HistoriaResponse) => void;
}

/**
 * Linha plana de historia (estilo Linear) com expansao inline para leitura/edicao de INVEST + BDD.
 */
export default function LinhaHistoriaBacklog({
  historia,
  epicos,
  selecionada,
  expandida,
  emEdicao,
  podeEditar,
  gerando = false,
  salvando,
  aprovando,
  erroEdicao,
  onAlternarSelecao,
  onAlternarExpansao,
  onIniciarEdicao,
  onCancelarEdicao,
  onSalvarEdicao,
  onAprovarIndividual,
  onSolicitarArquivamento,
}: LinhaHistoriaBacklogProps) {
  const idBase = useId();
  const [epicoId, setEpicoId] = useState<number>(historia.epicoId ?? epicos[0]?.id ?? 0);
  const [titulo, setTitulo] = useState(historia.titulo);
  const [descricaoInvest, setDescricaoInvest] = useState(historia.descricaoInvest);
  const [prioridade, setPrioridade] = useState<PrioridadeItem>(historia.prioridade);
  const [criteriosBdd, setCriteriosBdd] = useState<CriterioBdd[]>(
    historia.criteriosBdd.length > 0 ? historia.criteriosBdd : [criarCriterioBddVazio()]
  );
  const [erroLocal, setErroLocal] = useState<string | null>(null);

  function abrirEdicao() {
    setEpicoId(historia.epicoId ?? epicos[0]?.id ?? 0);
    setTitulo(historia.titulo);
    setDescricaoInvest(historia.descricaoInvest);
    setPrioridade(historia.prioridade);
    setCriteriosBdd(
      historia.criteriosBdd.length > 0
        ? historia.criteriosBdd.map((item) => ({ ...item }))
        : [criarCriterioBddVazio()]
    );
    setErroLocal(null);
    onIniciarEdicao(historia.id);
  }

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

  async function aoSalvar() {
    const erroValidacao = validarFormularioHistoria({
      epicoId: epicoId > 0 ? epicoId : null,
      titulo,
      descricaoInvest,
      prioridade,
      criteriosBdd,
    });
    if (erroValidacao) {
      setErroLocal(erroValidacao);
      return;
    }

    setErroLocal(null);
    await onSalvarEdicao(historia.id, {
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
  }

  const classeBadgePrioridade =
    historia.prioridade === 'MUST'
      ? 'backlog-badge-moscow backlog-badge-moscow-must'
      : 'backlog-badge-moscow';

  const erroExibido = erroLocal ?? erroEdicao;

  return (
    <li className={`backlog-linha-item${expandida ? ' backlog-linha-item-expandida' : ''}`}>
      <div className="backlog-linha-cabecalho">
        <label
          className="backlog-checkbox-wrapper"
          title={
            !podeEditar
              ? 'Projeto arquivado em modo somente leitura'
              : historia.aprovada
                ? `História ${historia.codigo} já está aprovada`
                : `Selecionar ${historia.codigo} para aprovação`
          }
        >
          <input
            type="checkbox"
            className="backlog-checkbox-input"
            checked={selecionada}
            disabled={!podeEditar || historia.aprovada || gerando}
            aria-label={`Selecionar história ${historia.codigo}: ${historia.titulo}`}
            onChange={() => onAlternarSelecao(historia.id)}
          />
          <span className="backlog-checkbox-caixa" aria-hidden="true">
            {selecionada ? (
              <svg
                width="11"
                height="11"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="3"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <polyline points="20 6 9 17 4 12" />
              </svg>
            ) : null}
          </span>
        </label>

        <button
          type="button"
          className="backlog-linha-gatilho"
          aria-expanded={expandida}
          aria-controls={`${idBase}-detalhe`}
          onClick={() => onAlternarExpansao(historia.id)}
        >
          <span className="backlog-historia-codigo codigo-mono">{historia.codigo}</span>
          <span className="backlog-historia-titulo">{historia.titulo}</span>

          <span className="backlog-linha-meta-direita">
            <span
              className={`backlog-status-tag${
                historia.aprovada ? ' backlog-status-aprovada' : ' backlog-status-revisao'
              }`}
            >
              {historia.aprovada ? 'Aprovada' : 'Em revisão'}
            </span>

            <span className={`${classeBadgePrioridade} codigo-mono`}>{historia.prioridade}</span>

            <span
              className={`backlog-chevron${expandida ? ' backlog-chevron-aberto' : ''}`}
              aria-hidden="true"
            >
              ›
            </span>
          </span>
        </button>
      </div>

      {expandida ? (
        <div id={`${idBase}-detalhe`} className="backlog-detalhe-inline">
          {emEdicao ? (
            <div className="backlog-editor-inline">
              {historia.aprovada ? (
                <p className="backlog-nota-reaprovacao">
                  Salvar alterações retornará esta história para &ldquo;Em revisão&rdquo;.
                </p>
              ) : null}

              <div className="backlog-form-grade-dupla">
                <div className="backlog-campo">
                  <label htmlFor={`${idBase}-epico`} className="backlog-label">
                    Épico Pai
                  </label>
                  <select
                    id={`${idBase}-epico`}
                    className="backlog-select"
                    value={epicoId}
                    disabled={salvando}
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
                        disabled={salvando}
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
                  id={`${idBase}-titulo`}
                  type="text"
                  maxLength={LIMITES_BACKLOG.titulo}
                  disabled={salvando}
                  value={titulo}
                  onChange={(evento) => setTitulo(evento.target.value)}
                  className="backlog-input"
                />
              </div>

              <div className="backlog-campo">
                <label htmlFor={`${idBase}-invest`} className="backlog-label">
                  Descrição (INVEST)
                </label>
                <textarea
                  id={`${idBase}-invest`}
                  rows={3}
                  maxLength={LIMITES_BACKLOG.descricaoInvest}
                  disabled={salvando}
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
                    disabled={salvando}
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
                          <span className="backlog-bdd-rotulo-cenario codigo-mono">
                            CENÁRIO {num}
                          </span>
                          <button
                            type="button"
                            className="backlog-btn-icone-remover"
                            disabled={salvando || criteriosBdd.length <= 1}
                            aria-label={`Remover cenário ${num}`}
                            title={
                              criteriosBdd.length <= 1
                                ? 'A história deve possuir ao menos 1 cenário BDD.'
                                : `Remover cenário ${num}`
                            }
                            onClick={() => removerCriterio(indice)}
                          >
                            Remover
                          </button>
                        </div>

                        <input
                          type="text"
                          aria-label={`Nome do cenário ${num}`}
                          placeholder="Nome do cenário (ex.: Caminho feliz)"
                          maxLength={LIMITES_BACKLOG.cenarioBdd}
                          disabled={salvando}
                          value={criterio.cenario}
                          onChange={(evento) =>
                            atualizarCriterio(indice, 'cenario', evento.target.value)
                          }
                          className="backlog-input"
                        />

                        <div className="backlog-bdd-clausulas-grid">
                          <label className="backlog-bdd-clausula-linha">
                            <span className="backlog-bdd-prefixo">Dado que</span>
                            <input
                              type="text"
                              maxLength={LIMITES_BACKLOG.clausulaBdd}
                              disabled={salvando}
                              value={criterio.dado}
                              onChange={(evento) =>
                                atualizarCriterio(indice, 'dado', evento.target.value)
                              }
                              className="backlog-input"
                            />
                          </label>

                          <label className="backlog-bdd-clausula-linha">
                            <span className="backlog-bdd-prefixo">Quando</span>
                            <input
                              type="text"
                              maxLength={LIMITES_BACKLOG.clausulaBdd}
                              disabled={salvando}
                              value={criterio.quando}
                              onChange={(evento) =>
                                atualizarCriterio(indice, 'quando', evento.target.value)
                              }
                              className="backlog-input"
                            />
                          </label>

                          <label className="backlog-bdd-clausula-linha">
                            <span className="backlog-bdd-prefixo">Então</span>
                            <input
                              type="text"
                              maxLength={LIMITES_BACKLOG.clausulaBdd}
                              disabled={salvando}
                              value={criterio.entao}
                              onChange={(evento) =>
                                atualizarCriterio(indice, 'entao', evento.target.value)
                              }
                              className="backlog-input"
                            />
                          </label>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {erroExibido ? (
                <div className="backlog-alerta-erro" role="alert">
                  {erroExibido}
                </div>
              ) : null}

              <div className="backlog-editor-acoes">
                <button
                  type="button"
                  className="backlog-btn-secundario"
                  disabled={salvando}
                  onClick={() => {
                    setErroLocal(null);
                    onCancelarEdicao();
                  }}
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  className="backlog-btn-primario"
                  disabled={salvando}
                  onClick={() => void aoSalvar()}
                >
                  {salvando ? 'Salvando...' : 'Salvar Alterações'}
                </button>
              </div>
            </div>
          ) : (
            <div className="backlog-detalhe-leitura">
              <div className="backlog-detalhe-bloco">
                <span className="backlog-detalhe-rotulo">Descrição (INVEST)</span>
                <p className="backlog-detalhe-texto">{historia.descricaoInvest}</p>
              </div>

              <div className="backlog-detalhe-bloco">
                <span className="backlog-detalhe-rotulo">Critérios de Aceite (BDD)</span>
                <div className="backlog-bdd-lista-leitura">
                  {historia.criteriosBdd.map((criterio, indice) => {
                    const num = String(indice + 1).padStart(2, '0');
                    return (
                      <div key={`${num}-${criterio.cenario}`} className="backlog-bdd-card-leitura">
                        <div className="backlog-bdd-titulo-linha">
                          <span className="backlog-bdd-rotulo-cenario codigo-mono">
                            CENÁRIO {num}
                          </span>
                          <span className="backlog-bdd-nome-cenario">{criterio.cenario}</span>
                        </div>
                        <dl className="backlog-bdd-dl">
                          <div className="backlog-bdd-dl-linha">
                            <dt>Dado que</dt>
                            <dd>{criterio.dado}</dd>
                          </div>
                          <div className="backlog-bdd-dl-linha">
                            <dt>Quando</dt>
                            <dd>{criterio.quando}</dd>
                          </div>
                          <div className="backlog-bdd-dl-linha">
                            <dt>Então</dt>
                            <dd>{criterio.entao}</dd>
                          </div>
                        </dl>
                      </div>
                    );
                  })}
                </div>
              </div>

              {podeEditar ? (
                <div className="backlog-detalhe-acoes">
                  <div className="backlog-detalhe-acoes-esquerda">
                    <button
                      type="button"
                      className="backlog-btn-secundario"
                      disabled={salvando || aprovando || gerando}
                      onClick={abrirEdicao}
                    >
                      Editar
                    </button>

                    {!historia.aprovada ? (
                      <button
                        type="button"
                        className="backlog-btn-menta-contorno"
                        disabled={salvando || aprovando || gerando}
                        onClick={() => void onAprovarIndividual(historia.id)}
                      >
                        {aprovando ? 'Aprovando...' : 'Aprovar História'}
                      </button>
                    ) : null}
                  </div>

                  <button
                    type="button"
                    className="backlog-btn-perigo-texto"
                    disabled={salvando || aprovando || gerando}
                    onClick={() => onSolicitarArquivamento(historia)}
                  >
                    Arquivar
                  </button>
                </div>
              ) : null}
            </div>
          )}
        </div>
      ) : null}
    </li>
  );
}
