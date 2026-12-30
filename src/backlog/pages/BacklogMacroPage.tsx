import { useMemo } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useSessao } from '../../autenticacao/services/contexto-sessao.ts';
import SidebarProjeto, {
  type StatusIaSidebarProjeto,
} from '../../infrastructure/components/SidebarProjeto.tsx';
import { extrairProjetoIdValido } from '../../infrastructure/services/servico-resumo-prd.ts';
import { formatarBadgeRelease } from '../../projetos/services/validacao-projeto.ts';
import LinhaHistoriaBacklog from '../components/LinhaHistoriaBacklog.tsx';
import ModalConfirmacaoBacklog from '../components/ModalConfirmacaoBacklog.tsx';
import ModalNovaHistoria from '../components/ModalNovaHistoria.tsx';
import PainelGeracaoBacklog from '../components/PainelGeracaoBacklog.tsx';
import { useBacklogMacro } from '../services/use-backlog-macro.ts';
import '../assets/css/backlog.css';

/**
 * Tela principal do Backlog Macro (PB-06): geracao validada, lista plana por Epico,
 * edicao inline INVEST + BDD, aprovacao em lote e modal + Nova Historia.
 */
export default function BacklogMacroPage() {
  const { projetoId: projetoIdParam } = useParams<{ projetoId: string }>();
  const projetoId = extrairProjetoIdValido(projetoIdParam);

  return <BacklogMacroConteudo key={projetoId ?? 'invalido'} projetoId={projetoId} />;
}

interface BacklogMacroConteudoProps {
  projetoId: number | null;
}

function BacklogMacroConteudo({ projetoId }: BacklogMacroConteudoProps) {
  const { usuario, sair } = useSessao();
  const estado = useBacklogMacro(projetoId, sair);

  const possuiBacklog = estado.epicos.length > 0;
  const totalHistorias = estado.backlog?.totalHistorias ?? 0;
  const totalAprovadas = estado.backlog?.totalHistoriasAprovadas ?? 0;
  const podeMontarSprint = totalAprovadas > 0 && !estado.projetoArquivado;
  const badgeRelease = estado.projeto ? formatarBadgeRelease(estado.projeto.releaseAtiva) : null;
  const mostrarPainelGeracao =
    !estado.projetoArquivado && (!possuiBacklog || estado.painelRegeracaoAberto);

  const statusIaSidebar = useMemo<StatusIaSidebarProjeto>(() => {
    if (!estado.resumoIa.conectado) {
      return { conectado: false, rotulo: 'Modo Zero-API' };
    }
    return { conectado: true, rotulo: estado.resumoIa.rotuloSidebar };
  }, [estado.resumoIa]);

  return (
    <div className="layout-workspace">
      <SidebarProjeto
        projetoId={projetoId}
        nomeProjeto={estado.projeto?.nome ?? 'Projeto'}
        badgeRelease={badgeRelease}
        secaoAtiva="backlog"
        prdAprovado={estado.prdAprovado !== null}
        totalHistoriasBacklog={totalHistorias}
        statusIa={statusIaSidebar}
        usuario={usuario}
        onSair={sair}
      />

      <div className="workspace-conteudo">
        <main className="backlog-main">
          <header className="backlog-cabecalho">
            <div className="backlog-cabecalho-info">
              <h1 className="backlog-titulo">Backlog Macro</h1>
              <p className="backlog-subtitulo">
                Revise e aprove histórias para liberar a próxima sprint
              </p>
            </div>

            {!estado.carregando && !estado.erroCarga ? (
              <div className="backlog-cabecalho-acoes">
                {possuiBacklog && !estado.projetoArquivado ? (
                  <>
                    <button
                      type="button"
                      className="backlog-btn-secundario"
                      disabled={estado.gerando || estado.aprovando || estado.salvandoHistoria}
                      onClick={() => estado.abrirModalNovaHistoria(null)}
                    >
                      + Nova História
                    </button>

                    {estado.prdAprovado ? (
                      <button
                        type="button"
                        className="backlog-btn-secundario"
                        disabled={estado.gerando || estado.aprovando || estado.salvandoHistoria}
                        onClick={() => {
                          estado.setErroAcao(null);
                          estado.setConfirmarRegeracaoAberto(true);
                        }}
                      >
                        Regerar Backlog
                      </button>
                    ) : null}
                  </>
                ) : null}

                <button
                  type="button"
                  className="backlog-btn-primario"
                  disabled={!podeMontarSprint}
                  title={
                    !podeMontarSprint
                      ? 'Aprove pelo menos 1 história do backlog para liberar a montagem de Sprint.'
                      : 'Montar Sprint com as histórias aprovadas'
                  }
                  onClick={() => estado.setAvisoMontarSprint(true)}
                >
                  {totalAprovadas > 0 ? `Montar Sprint (${totalAprovadas})` : 'Montar Sprint'}
                </button>
              </div>
            ) : null}
          </header>

          {estado.carregando ? (
            <section className="backlog-estado-painel" aria-live="polite">
              <p className="backlog-estado-descricao">Carregando Backlog Macro do projeto...</p>
            </section>
          ) : estado.erroCarga ? (
            <section className="backlog-estado-painel" role="alert">
              <h2 className="backlog-estado-titulo">Não foi possível abrir o Backlog Macro</h2>
              <p className="backlog-estado-descricao">{estado.erroCarga}</p>
              <Link to="/projetos" className="backlog-btn-primario">
                Voltar para Meus Projetos
              </Link>
            </section>
          ) : (
            <>
              {estado.projetoArquivado ? (
                <div className="backlog-alerta-info" role="status">
                  Projeto arquivado em modo somente leitura. Geração, criação, edição e aprovação
                  estão desabilitadas.
                </div>
              ) : null}

              {estado.avisoMontarSprint && totalAprovadas > 0 ? (
                <div className="backlog-alerta-info" role="status">
                  <span>
                    <strong className="codigo-mono">{totalAprovadas}</strong>{' '}
                    {totalAprovadas === 1 ? 'história aprovada pronta' : 'histórias aprovadas prontas'}{' '}
                    para fatiamento. A tela de <strong>Montagem de Sprint</strong> entra na
                    próxima etapa (<span className="codigo-mono">PB-07</span>).
                  </span>
                  <button
                    type="button"
                    className="backlog-btn-cancelar-texto"
                    onClick={() => estado.setAvisoMontarSprint(false)}
                  >
                    Fechar
                  </button>
                </div>
              ) : null}

              {estado.feedbackSucesso ? (
                <div className="backlog-alerta-sucesso" role="status">
                  {estado.feedbackSucesso}
                </div>
              ) : null}

              {estado.erroAcao &&
              estado.historiaEmEdicaoId === null &&
              estado.historiaParaArquivar === null ? (
                <div className="backlog-alerta-erro" role="alert">
                  {estado.erroAcao}
                </div>
              ) : null}

              {estado.erroConsultaPrd && !possuiBacklog ? (
                <div className="backlog-alerta-erro" role="alert">
                  {estado.erroConsultaPrd}
                </div>
              ) : null}

              {mostrarPainelGeracao && projetoId !== null ? (
                <PainelGeracaoBacklog
                  projetoId={projetoId}
                  prdAprovado={estado.prdAprovado}
                  jaPossuiBacklog={possuiBacklog}
                  byokDisponivel={estado.resumoIa.conectado}
                  descricaoByok={estado.resumoIa.descricaoSeletor}
                  gerando={estado.gerando}
                  erroGeracao={estado.erroGeracao}
                  onGerarByok={estado.aoGerarByok}
                  onImportarZeroApi={estado.aoImportarZeroApi}
                  onCancelarRegeracao={() => {
                    estado.setPainelRegeracaoAberto(false);
                    estado.setErroGeracao(null);
                  }}
                  onSessaoExpirada={sair}
                />
              ) : null}

              {possuiBacklog ? (
                <>
                  <section
                    className="backlog-barra-aprovacao"
                    aria-label="Revisão e aprovação do backlog"
                  >
                    <div className="backlog-barra-aprovacao-resumo">
                      <span className="backlog-barra-aprovacao-contador codigo-mono">
                        {totalAprovadas}/{totalHistorias} aprovadas
                      </span>
                      <span>
                        {estado.historiasPendentesIds.length === 0
                          ? 'Todas as histórias estão aprovadas.'
                          : `${estado.historiasPendentesIds.length} ${
                              estado.historiasPendentesIds.length === 1
                                ? 'história aguardando revisão humana.'
                                : 'histórias aguardando revisão humana.'
                            }`}
                      </span>
                    </div>

                    {!estado.projetoArquivado ? (
                      <div className="backlog-barra-aprovacao-acoes">
                        <button
                          type="button"
                          className="backlog-btn-secundario"
                          disabled={
                            estado.aprovando ||
                            estado.salvandoHistoria ||
                            estado.gerando ||
                            estado.selecionadasPendentesIds.length === 0
                          }
                          onClick={() =>
                            void estado.executarAprovacao(estado.selecionadasPendentesIds)
                          }
                        >
                          {estado.selecionadasPendentesIds.length > 0
                            ? `Aprovar Selecionadas (${estado.selecionadasPendentesIds.length})`
                            : 'Aprovar Selecionadas'}
                        </button>

                        <button
                          type="button"
                          className="backlog-btn-menta-contorno"
                          disabled={
                            estado.aprovando ||
                            estado.salvandoHistoria ||
                            estado.gerando ||
                            estado.historiasPendentesIds.length === 0
                          }
                          onClick={() => void estado.executarAprovacao(estado.historiasPendentesIds)}
                        >
                          {estado.aprovando ? 'Aprovando...' : 'Aprovar Todo Backlog'}
                        </button>
                      </div>
                    ) : null}
                  </section>

                  <div className="backlog-grupos-epicos">
                    {estado.epicos.map((epico) => (
                      <section
                        key={epico.id}
                        className="backlog-epico-secao"
                        aria-label={`${epico.codigo} ${epico.titulo}`}
                      >
                        <header className="backlog-epico-cabecalho">
                          <div className="backlog-epico-identidade">
                            <span className="backlog-epico-codigo codigo-mono">
                              {epico.codigo}
                            </span>
                            <h2 className="backlog-epico-titulo">{epico.titulo}</h2>
                            {epico.objetivo ? (
                              <span className="backlog-epico-objetivo">— {epico.objetivo}</span>
                            ) : null}
                          </div>

                          <div className="backlog-epico-acoes">
                            {!estado.projetoArquivado ? (
                              <button
                                type="button"
                                className="backlog-link-menta"
                                disabled={estado.gerando || estado.aprovando || estado.salvandoHistoria}
                                onClick={() => estado.abrirModalNovaHistoria(epico.id)}
                              >
                                + História
                              </button>
                            ) : null}
                          </div>
                        </header>

                        {epico.historias.length === 0 ? (
                          <p className="backlog-epico-vazio">
                            Nenhuma história ativa neste épico.
                          </p>
                        ) : (
                          <ul className="backlog-lista-historias">
                            {epico.historias.map((historia) => (
                              <LinhaHistoriaBacklog
                                key={historia.id}
                                historia={historia}
                                epicos={estado.epicos}
                                selecionada={estado.selecionadasIds.includes(historia.id)}
                                expandida={estado.historiaExpandidaId === historia.id}
                                emEdicao={estado.historiaEmEdicaoId === historia.id}
                                podeEditar={!estado.projetoArquivado}
                                gerando={estado.gerando}
                                salvando={estado.salvandoHistoria}
                                aprovando={estado.aprovando}
                                erroEdicao={
                                  estado.historiaEmEdicaoId === historia.id
                                    ? estado.erroAcao
                                    : null
                                }
                                onAlternarSelecao={estado.aoAlternarSelecao}
                                onAlternarExpansao={estado.aoAlternarExpansao}
                                onIniciarEdicao={(id) => {
                                  estado.setErroAcao(null);
                                  estado.setHistoriaExpandidaId(id);
                                  estado.setHistoriaEmEdicaoId(id);
                                }}
                                onCancelarEdicao={() => {
                                  estado.setErroAcao(null);
                                  estado.setHistoriaEmEdicaoId(null);
                                }}
                                onSalvarEdicao={estado.aoSalvarEdicaoHistoria}
                                onAprovarIndividual={(id) => estado.executarAprovacao([id])}
                                onSolicitarArquivamento={(alvo) => {
                                  estado.setErroAcao(null);
                                  estado.setHistoriaParaArquivar(alvo);
                                }}
                              />
                            ))}
                          </ul>
                        )}
                      </section>
                    ))}
                  </div>
                </>
              ) : null}
            </>
          )}
        </main>
      </div>

      {estado.modalNovaHistoriaAberto && projetoId !== null && estado.epicos.length > 0 ? (
        <ModalNovaHistoria
          projetoId={projetoId}
          nomeProjeto={estado.projeto?.nome ?? 'Projeto'}
          epicos={estado.epicos}
          epicoInicialId={estado.epicoInicialModalId}
          byokDisponivel={estado.resumoIa.conectado}
          rotuloStatusIa={estado.resumoIa.rotuloModal}
          onFechar={() => {
            estado.setModalNovaHistoriaAberto(false);
            estado.setEpicoInicialModalId(null);
          }}
          onCriada={(criada) => void estado.aoHistoriaCriada(criada)}
          onSessaoExpirada={sair}
        />
      ) : null}

      {estado.historiaParaArquivar ? (
        <ModalConfirmacaoBacklog
          titulo={`Arquivar história ${estado.historiaParaArquivar.codigo}?`}
          descricao={`A história "${estado.historiaParaArquivar.titulo}" será arquivada logicamente (sem exclusão física do banco) e deixará de aparecer no Backlog Macro ativo.`}
          rotuloConfirmar="Arquivar História"
          processando={estado.arquivando}
          erro={estado.erroAcao}
          onCancelar={() => {
            estado.setErroAcao(null);
            estado.setHistoriaParaArquivar(null);
          }}
          onConfirmar={estado.aoConfirmarArquivamento}
        />
      ) : null}

      {estado.confirmarRegeracaoAberto ? (
        <ModalConfirmacaoBacklog
          titulo="Regerar todo o Backlog Macro?"
          descricao="Ao gerar um novo lote de Backlog Macro, todos os Épicos, Histórias manuais e aprovações atuais serão arquivados logicamente e substituídos pelo novo resultado."
          rotuloConfirmar="Continuar para Regeração"
          varianteDestrutiva={false}
          processando={false}
          erro={null}
          onCancelar={() => estado.setConfirmarRegeracaoAberto(false)}
          onConfirmar={async () => {
            estado.setConfirmarRegeracaoAberto(false);
            estado.setFeedbackSucesso(null);
            estado.setErroAcao(null);
            estado.setHistoriaEmEdicaoId(null);
            estado.setPainelRegeracaoAberto(true);
          }}
        />
      ) : null}
    </div>
  );
}
