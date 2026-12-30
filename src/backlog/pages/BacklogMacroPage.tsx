import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useSessao } from '../../autenticacao/services/contexto-sessao.ts';
import { listarConfiguracoesIa } from '../../configuracao-ia/services/servico-configuracao-ia.ts';
import {
  MAPA_PROVEDORES_IA,
  type ConfiguracaoIaResponse,
} from '../../configuracao-ia/types/configuracao-ia.ts';
import { ErroApi } from '../../infrastructure/api/cliente-http.ts';
import SidebarProjeto, {
  type StatusIaSidebarProjeto,
} from '../../infrastructure/components/SidebarProjeto.tsx';
import {
  buscarPrdAprovadoResumo,
  extrairProjetoIdValido,
  type ResumoPrdAprovadoNavegacao,
} from '../../infrastructure/services/servico-resumo-prd.ts';
import { buscarProjetoPorId } from '../../projetos/services/servico-projeto.ts';
import { formatarBadgeRelease } from '../../projetos/services/validacao-projeto.ts';
import type { ProjetoResponse } from '../../projetos/types/projeto.ts';
import LinhaHistoriaBacklog from '../components/LinhaHistoriaBacklog.tsx';
import ModalConfirmacaoBacklog from '../components/ModalConfirmacaoBacklog.tsx';
import ModalNovaHistoria from '../components/ModalNovaHistoria.tsx';
import PainelGeracaoBacklog from '../components/PainelGeracaoBacklog.tsx';
import {
  aprovarHistorias,
  arquivarHistoria,
  atualizarHistoria,
  gerarBacklogMacro,
  obterBacklogMacro,
} from '../services/servico-backlog.ts';
import { obterMensagemErroBacklog } from '../services/validacao-backlog.ts';
import type {
  BacklogMacroResponse,
  HistoriaRequest,
  HistoriaResponse,
  ResumoPrdAprovadoBacklog,
} from '../types/backlog.ts';
import '../assets/css/backlog.css';

interface ResumoIaLocal {
  conectado: boolean;
  rotuloSidebar: string;
  rotuloModal: string;
  descricaoSeletor: string;
}

const RESUMO_IA_INICIAL: ResumoIaLocal = {
  conectado: false,
  rotuloSidebar: 'Modo Zero-API',
  rotuloModal: 'Modo Zero-API',
  descricaoSeletor:
    'Nenhuma chave BYOK ativa configurada. Configure em IA (BYOK) ou use o Modo Zero-API.',
};

function resumirConfiguracaoIa(lista: ConfiguracaoIaResponse[]): ResumoIaLocal {
  const ativas = lista.filter((item) => item.ativo);
  if (ativas.length === 0) {
    return RESUMO_IA_INICIAL;
  }
  const padrao = ativas.find((item) => item.padraoWorkspace) ?? ativas[0];
  const nome = MAPA_PROVEDORES_IA[padrao.provedor]?.nomeExibicao ?? padrao.provedor;
  return {
    conectado: true,
    rotuloSidebar: `${padrao.modeloPadrao} • OK`,
    rotuloModal: `${padrao.modeloPadrao} • Pronto`,
    descricaoSeletor: `Executar usando ${nome} (${padrao.modeloPadrao})`,
  };
}

function adaptarPrdAprovado(
  prd: ResumoPrdAprovadoNavegacao | null
): ResumoPrdAprovadoBacklog | null {
  if (!prd) {
    return null;
  }
  return {
    id: prd.id,
    versao: prd.versao,
    problema: prd.problema,
    necessidade: prd.necessidade,
    visao: prd.visao,
    requisitosFuncionais: prd.conteudoEstruturado?.requisitosFuncionais ?? [],
    regrasNegocio: prd.conteudoEstruturado?.regrasNegocio ?? [],
    foraDoEscopoMvp: prd.conteudoEstruturado?.foraDoEscopoMvp ?? [],
  };
}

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

  const [projeto, setProjeto] = useState<ProjetoResponse | null>(null);
  const [backlog, setBacklog] = useState<BacklogMacroResponse | null>(null);
  const [prdAprovado, setPrdAprovado] = useState<ResumoPrdAprovadoBacklog | null>(null);
  const [resumoIa, setResumoIa] = useState<ResumoIaLocal>(RESUMO_IA_INICIAL);

  const [carregando, setCarregando] = useState(projetoId !== null);
  const [erroCarga, setErroCarga] = useState<string | null>(
    projetoId === null ? 'Identificador de projeto inválido.' : null
  );

  const [selecionadasIds, setSelecionadasIds] = useState<number[]>([]);
  const [historiaExpandidaId, setHistoriaExpandidaId] = useState<number | null>(null);
  const [historiaEmEdicaoId, setHistoriaEmEdicaoId] = useState<number | null>(null);

  const [gerando, setGerando] = useState(false);
  const [salvandoHistoria, setSalvandoHistoria] = useState(false);
  const [aprovando, setAprovando] = useState(false);
  const [arquivando, setArquivando] = useState(false);

  const [erroGeracao, setErroGeracao] = useState<string | null>(null);
  const [erroConsultaPrd, setErroConsultaPrd] = useState<string | null>(null);
  const [erroAcao, setErroAcao] = useState<string | null>(null);
  const [feedbackSucesso, setFeedbackSucesso] = useState<string | null>(null);
  const [avisoMontarSprint, setAvisoMontarSprint] = useState(false);

  const [modalNovaHistoriaAberto, setModalNovaHistoriaAberto] = useState(false);
  const [epicoInicialModalId, setEpicoInicialModalId] = useState<number | null>(null);
  const [historiaParaArquivar, setHistoriaParaArquivar] = useState<HistoriaResponse | null>(null);
  const [confirmarRegeracaoAberto, setConfirmarRegeracaoAberto] = useState(false);
  const [painelRegeracaoAberto, setPainelRegeracaoAberto] = useState(false);

  const montadoRef = useRef(true);
  const mutacaoEmCursoRef = useRef(false);

  useEffect(() => {
    montadoRef.current = true;
    return () => {
      montadoRef.current = false;
    };
  }, []);

  const buscarResumoIaSeguro = useCallback(async (): Promise<ResumoIaLocal | null> => {
    try {
      const lista = await listarConfiguracoesIa();
      return resumirConfiguracaoIa(Array.isArray(lista) ? lista : []);
    } catch (erro) {
      if (erro instanceof ErroApi && erro.status === 401) {
        throw erro;
      }
      return null;
    }
  }, []);

  const buscarPrdAprovadoSeguro = useCallback(
    async (idProjeto: number): Promise<ResumoPrdAprovadoBacklog | null> => {
      try {
        const prd = await buscarPrdAprovadoResumo(idProjeto);
        if (montadoRef.current) {
          setErroConsultaPrd(null);
        }
        return adaptarPrdAprovado(prd);
      } catch (erro) {
        if (erro instanceof ErroApi && erro.status === 401) {
          throw erro;
        }
        if (montadoRef.current) {
          setErroConsultaPrd(
            obterMensagemErroBacklog(
              erro,
              'Não foi possível verificar se há Escopo/PRD aprovado neste momento.'
            )
          );
        }
        return null;
      }
    },
    []
  );

  useEffect(() => {
    if (projetoId === null) {
      return;
    }

    const idValido = projetoId;
    let ativo = true;

    async function carregarTela() {
      try {
        const [dadosProjeto, dadosBacklog, prdEncontrado, resumoByok] = await Promise.all([
          buscarProjetoPorId(idValido),
          obterBacklogMacro(idValido),
          buscarPrdAprovadoSeguro(idValido),
          buscarResumoIaSeguro(),
        ]);

        if (!ativo) {
          return;
        }

        setProjeto(dadosProjeto);
        setBacklog(dadosBacklog);
        setPrdAprovado(prdEncontrado);
        if (resumoByok) {
          setResumoIa(resumoByok);
        }
      } catch (erro) {
        if (!ativo) {
          return;
        }
        if (erro instanceof ErroApi && erro.status === 401) {
          sair();
          return;
        }
        setErroCarga(
          obterMensagemErroBacklog(
            erro,
            'Não foi possível carregar o Backlog Macro deste projeto.'
          )
        );
      } finally {
        if (ativo) {
          setCarregando(false);
        }
      }
    }

    void carregarTela();
    return () => {
      ativo = false;
    };
  }, [projetoId, buscarPrdAprovadoSeguro, buscarResumoIaSeguro, sair]);

  const projetoArquivado = projeto?.status === 'ARQUIVADO';
  const epicos = useMemo(() => backlog?.epicos ?? [], [backlog]);
  const todasHistorias = useMemo(
    () => epicos.flatMap((epico) => epico.historias),
    [epicos]
  );

  const historiasPendentesIds = useMemo(
    () => todasHistorias.filter((h) => !h.aprovada).map((h) => h.id),
    [todasHistorias]
  );

  const selecionadasPendentesIds = useMemo(() => {
    const conjuntoPendentes = new Set(historiasPendentesIds);
    return selecionadasIds.filter((id) => conjuntoPendentes.has(id));
  }, [historiasPendentesIds, selecionadasIds]);

  const possuiBacklog = epicos.length > 0;
  const totalHistorias = backlog?.totalHistorias ?? 0;
  const totalAprovadas = backlog?.totalHistoriasAprovadas ?? 0;
  const podeMontarSprint = totalAprovadas > 0 && !projetoArquivado;

  const statusIaSidebar = useMemo<StatusIaSidebarProjeto>(() => {
    if (!resumoIa.conectado) {
      return { conectado: false, rotulo: 'Modo Zero-API' };
    }
    return { conectado: true, rotulo: resumoIa.rotuloSidebar };
  }, [resumoIa]);

  function aplicarBacklogAtualizado(novoBacklog: BacklogMacroResponse, mensagem?: string) {
    setBacklog(novoBacklog);
    const idsExistentes = new Set(
      novoBacklog.epicos.flatMap((epico) => epico.historias.map((h) => h.id))
    );
    setSelecionadasIds((anterior) => anterior.filter((id) => idsExistentes.has(id)));
    if (historiaExpandidaId !== null && !idsExistentes.has(historiaExpandidaId)) {
      setHistoriaExpandidaId(null);
    }
    if (historiaEmEdicaoId !== null && !idsExistentes.has(historiaEmEdicaoId)) {
      setHistoriaEmEdicaoId(null);
    }
    if (mensagem) {
      setFeedbackSucesso(mensagem);
    }
  }

  async function recarregarBacklogDoServidor(mensagemSucesso?: string) {
    if (projetoId === null) {
      return;
    }
    const atualizado = await obterBacklogMacro(projetoId);
    if (!montadoRef.current) {
      return;
    }
    aplicarBacklogAtualizado(atualizado, mensagemSucesso);
  }

  async function aoGerarByok(escopoPrdId: number) {
    if (projetoId === null || projetoArquivado || mutacaoEmCursoRef.current) {
      return;
    }

    mutacaoEmCursoRef.current = true;
    setGerando(true);
    setErroGeracao(null);
    setErroAcao(null);
    setFeedbackSucesso(null);
    setAvisoMontarSprint(false);

    try {
      const gerado = await gerarBacklogMacro(projetoId, {
        escopoPrdId,
        modoExecucao: 'BYOK_API',
        jsonExternoValidado: null,
      });
      if (!montadoRef.current) {
        return;
      }
      setPainelRegeracaoAberto(false);
      setSelecionadasIds([]);
      setHistoriaExpandidaId(null);
      setHistoriaEmEdicaoId(null);
      aplicarBacklogAtualizado(
        gerado,
        `Backlog Macro gerado com ${gerado.totalEpicos} épicos e ${gerado.totalHistorias} histórias em revisão.`
      );
    } catch (erro) {
      if (!montadoRef.current) {
        return;
      }
      if (erro instanceof ErroApi && erro.status === 401) {
        sair();
        return;
      }
      setErroGeracao(
        obterMensagemErroBacklog(erro, 'Não foi possível gerar o Backlog Macro com IA.')
      );
    } finally {
      mutacaoEmCursoRef.current = false;
      if (montadoRef.current) {
        setGerando(false);
      }
    }
  }

  async function aoImportarZeroApi(escopoPrdId: number, jsonBruto: string) {
    if (projetoId === null || projetoArquivado) {
      throw new Error('Projeto indisponível para geração de Backlog Macro.');
    }
    if (mutacaoEmCursoRef.current) {
      throw new Error('Aguarde a operação atual terminar antes de importar o Backlog.');
    }

    mutacaoEmCursoRef.current = true;
    setGerando(true);
    setErroGeracao(null);
    setErroAcao(null);
    setFeedbackSucesso(null);
    setAvisoMontarSprint(false);

    try {
      const gerado = await gerarBacklogMacro(projetoId, {
        escopoPrdId,
        modoExecucao: 'ZERO_API_MANUAL',
        jsonExternoValidado: jsonBruto,
      });
      if (!montadoRef.current) {
        return;
      }
      setPainelRegeracaoAberto(false);
      setSelecionadasIds([]);
      setHistoriaExpandidaId(null);
      setHistoriaEmEdicaoId(null);
      aplicarBacklogAtualizado(
        gerado,
        `Backlog Macro importado com ${gerado.totalEpicos} épicos e ${gerado.totalHistorias} histórias em revisão.`
      );
    } finally {
      mutacaoEmCursoRef.current = false;
      if (montadoRef.current) {
        setGerando(false);
      }
    }
  }

  async function aoSalvarEdicaoHistoria(historiaId: number, payload: HistoriaRequest) {
    if (projetoId === null || projetoArquivado || mutacaoEmCursoRef.current) {
      return;
    }

    mutacaoEmCursoRef.current = true;
    setSalvandoHistoria(true);
    setErroAcao(null);
    setFeedbackSucesso(null);

    let atualizada: HistoriaResponse;
    try {
      atualizada = await atualizarHistoria(projetoId, historiaId, payload);
    } catch (erro) {
      mutacaoEmCursoRef.current = false;
      if (!montadoRef.current) {
        return;
      }
      if (erro instanceof ErroApi && erro.status === 401) {
        sair();
        return;
      }
      setErroAcao(
        obterMensagemErroBacklog(erro, 'Não foi possível salvar as alterações da história.')
      );
      setSalvandoHistoria(false);
      return;
    }

    if (!montadoRef.current) {
      mutacaoEmCursoRef.current = false;
      return;
    }

    setHistoriaEmEdicaoId(null);
    setAvisoMontarSprint(false);
    setSelecionadasIds((anterior) => anterior.filter((id) => id !== historiaId));

    try {
      await recarregarBacklogDoServidor(
        `História ${atualizada.codigo} atualizada (status: Em revisão).`
      );
    } catch (erro) {
      if (!montadoRef.current) {
        return;
      }
      if (erro instanceof ErroApi && erro.status === 401) {
        sair();
        return;
      }
      setErroAcao(
        `Alterações da história ${atualizada.codigo} salvas, mas não foi possível atualizar a lista automaticamente. Recarregue a página.`
      );
    } finally {
      mutacaoEmCursoRef.current = false;
      if (montadoRef.current) {
        setSalvandoHistoria(false);
      }
    }
  }

  async function executarAprovacao(idsParaAprovar: number[]) {
    if (
      projetoId === null ||
      projetoArquivado ||
      idsParaAprovar.length === 0 ||
      mutacaoEmCursoRef.current
    ) {
      return;
    }

    mutacaoEmCursoRef.current = true;
    setAprovando(true);
    setErroAcao(null);
    setFeedbackSucesso(null);

    try {
      const atualizado = await aprovarHistorias(projetoId, { historiaIds: idsParaAprovar });
      if (!montadoRef.current) {
        return;
      }
      const aprovadosSet = new Set(idsParaAprovar);
      setSelecionadasIds((anterior) => anterior.filter((id) => !aprovadosSet.has(id)));
      aplicarBacklogAtualizado(
        atualizado,
        idsParaAprovar.length === 1
          ? '1 história aprovada e liberada para Sprint.'
          : `${idsParaAprovar.length} histórias aprovadas e liberadas para Sprint.`
      );
    } catch (erro) {
      if (!montadoRef.current) {
        return;
      }
      if (erro instanceof ErroApi && erro.status === 401) {
        sair();
        return;
      }
      setErroAcao(obterMensagemErroBacklog(erro, 'Não foi possível aprovar as histórias.'));
    } finally {
      mutacaoEmCursoRef.current = false;
      if (montadoRef.current) {
        setAprovando(false);
      }
    }
  }

  async function aoConfirmarArquivamento() {
    if (
      projetoId === null ||
      !historiaParaArquivar ||
      projetoArquivado ||
      mutacaoEmCursoRef.current
    ) {
      return;
    }

    mutacaoEmCursoRef.current = true;
    setArquivando(true);
    setErroAcao(null);
    setFeedbackSucesso(null);

    const codigoAlvo = historiaParaArquivar.codigo;
    const idAlvo = historiaParaArquivar.id;

    try {
      await arquivarHistoria(projetoId, idAlvo);
    } catch (erro) {
      mutacaoEmCursoRef.current = false;
      if (!montadoRef.current) {
        return;
      }
      if (erro instanceof ErroApi && erro.status === 401) {
        sair();
        return;
      }
      setErroAcao(obterMensagemErroBacklog(erro, 'Não foi possível arquivar a história.'));
      setArquivando(false);
      return;
    }

    if (!montadoRef.current) {
      mutacaoEmCursoRef.current = false;
      return;
    }

    setHistoriaParaArquivar(null);
    setAvisoMontarSprint(false);
    setSelecionadasIds((anterior) => anterior.filter((id) => id !== idAlvo));
    if (historiaExpandidaId === idAlvo) {
      setHistoriaExpandidaId(null);
    }
    if (historiaEmEdicaoId === idAlvo) {
      setHistoriaEmEdicaoId(null);
    }

    try {
      await recarregarBacklogDoServidor(`História ${codigoAlvo} arquivada com sucesso.`);
    } catch (erro) {
      if (!montadoRef.current) {
        return;
      }
      if (erro instanceof ErroApi && erro.status === 401) {
        sair();
        return;
      }
      setErroAcao(
        `História ${codigoAlvo} arquivada, mas não foi possível atualizar a lista automaticamente. Recarregue a página.`
      );
    } finally {
      mutacaoEmCursoRef.current = false;
      if (montadoRef.current) {
        setArquivando(false);
      }
    }
  }

  function aoAlternarSelecao(historiaId: number) {
    setSelecionadasIds((anterior) =>
      anterior.includes(historiaId)
        ? anterior.filter((id) => id !== historiaId)
        : [...anterior, historiaId]
    );
  }

  function aoAlternarExpansao(historiaId: number) {
    setErroAcao(null);
    setHistoriaExpandidaId((atual) => {
      if (atual === historiaId) {
        setHistoriaEmEdicaoId(null);
        return null;
      }
      setHistoriaEmEdicaoId(null);
      return historiaId;
    });
  }

  function abrirModalNovaHistoria(epicoIdPreferencial: number | null = null) {
    setErroAcao(null);
    setEpicoInicialModalId(epicoIdPreferencial ?? epicos[0]?.id ?? null);
    setModalNovaHistoriaAberto(true);
  }

  async function aoHistoriaCriada(nova: HistoriaResponse) {
    setModalNovaHistoriaAberto(false);
    setEpicoInicialModalId(null);
    setHistoriaEmEdicaoId(null);
    try {
      await recarregarBacklogDoServidor(
        `História ${nova.codigo} adicionada em revisão no Backlog Macro.`
      );
      if (!montadoRef.current) {
        return;
      }
      setHistoriaExpandidaId(nova.id);
    } catch (erro) {
      if (!montadoRef.current) {
        return;
      }
      if (erro instanceof ErroApi && erro.status === 401) {
        sair();
        return;
      }
      setErroAcao(
        obterMensagemErroBacklog(
          erro,
          'História criada, mas não foi possível atualizar a lista.'
        )
      );
    }
  }

  const badgeRelease = projeto ? formatarBadgeRelease(projeto.releaseAtiva) : null;
  const mostrarPainelGeracao = !projetoArquivado && (!possuiBacklog || painelRegeracaoAberto);

  return (
    <div className="layout-workspace">
      <SidebarProjeto
        projetoId={projetoId}
        nomeProjeto={projeto?.nome ?? 'Projeto'}
        badgeRelease={badgeRelease}
        secaoAtiva="backlog"
        prdAprovado={prdAprovado !== null}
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

            {!carregando && !erroCarga ? (
              <div className="backlog-cabecalho-acoes">
                {possuiBacklog && !projetoArquivado ? (
                  <>
                    <button
                      type="button"
                      className="backlog-btn-secundario"
                      disabled={gerando || aprovando || salvandoHistoria}
                      onClick={() => abrirModalNovaHistoria(null)}
                    >
                      + Nova História
                    </button>

                    {prdAprovado ? (
                      <button
                        type="button"
                        className="backlog-btn-secundario"
                        disabled={gerando || aprovando || salvandoHistoria}
                        onClick={() => {
                          setErroAcao(null);
                          setConfirmarRegeracaoAberto(true);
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
                  onClick={() => setAvisoMontarSprint(true)}
                >
                  {totalAprovadas > 0 ? `Montar Sprint (${totalAprovadas})` : 'Montar Sprint'}
                </button>
              </div>
            ) : null}
          </header>

          {carregando ? (
            <section className="backlog-estado-painel" aria-live="polite">
              <p className="backlog-estado-descricao">Carregando Backlog Macro do projeto...</p>
            </section>
          ) : erroCarga ? (
            <section className="backlog-estado-painel" role="alert">
              <h2 className="backlog-estado-titulo">Não foi possível abrir o Backlog Macro</h2>
              <p className="backlog-estado-descricao">{erroCarga}</p>
              <Link to="/projetos" className="backlog-btn-primario">
                Voltar para Meus Projetos
              </Link>
            </section>
          ) : (
            <>
              {projetoArquivado ? (
                <div className="backlog-alerta-info" role="status">
                  Projeto arquivado em modo somente leitura. Geração, criação, edição e aprovação
                  estão desabilitadas.
                </div>
              ) : null}

              {avisoMontarSprint && totalAprovadas > 0 ? (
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
                    onClick={() => setAvisoMontarSprint(false)}
                  >
                    Fechar
                  </button>
                </div>
              ) : null}

              {feedbackSucesso ? (
                <div className="backlog-alerta-sucesso" role="status">
                  {feedbackSucesso}
                </div>
              ) : null}

              {erroAcao && historiaEmEdicaoId === null && historiaParaArquivar === null ? (
                <div className="backlog-alerta-erro" role="alert">
                  {erroAcao}
                </div>
              ) : null}

              {erroConsultaPrd && !possuiBacklog ? (
                <div className="backlog-alerta-erro" role="alert">
                  {erroConsultaPrd}
                </div>
              ) : null}

              {mostrarPainelGeracao && projetoId !== null ? (
                <PainelGeracaoBacklog
                  projetoId={projetoId}
                  prdAprovado={prdAprovado}
                  jaPossuiBacklog={possuiBacklog}
                  byokDisponivel={resumoIa.conectado}
                  descricaoByok={resumoIa.descricaoSeletor}
                  gerando={gerando}
                  erroGeracao={erroGeracao}
                  onGerarByok={aoGerarByok}
                  onImportarZeroApi={aoImportarZeroApi}
                  onCancelarRegeracao={() => {
                    setPainelRegeracaoAberto(false);
                    setErroGeracao(null);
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
                        {historiasPendentesIds.length === 0
                          ? 'Todas as histórias estão aprovadas.'
                          : `${historiasPendentesIds.length} ${
                              historiasPendentesIds.length === 1
                                ? 'história aguardando revisão humana.'
                                : 'histórias aguardando revisão humana.'
                            }`}
                      </span>
                    </div>

                    {!projetoArquivado ? (
                      <div className="backlog-barra-aprovacao-acoes">
                        <button
                          type="button"
                          className="backlog-btn-secundario"
                          disabled={
                            aprovando ||
                            salvandoHistoria ||
                            gerando ||
                            selecionadasPendentesIds.length === 0
                          }
                          onClick={() => void executarAprovacao(selecionadasPendentesIds)}
                        >
                          {selecionadasPendentesIds.length > 0
                            ? `Aprovar Selecionadas (${selecionadasPendentesIds.length})`
                            : 'Aprovar Selecionadas'}
                        </button>

                        <button
                          type="button"
                          className="backlog-btn-menta-contorno"
                          disabled={
                            aprovando ||
                            salvandoHistoria ||
                            gerando ||
                            historiasPendentesIds.length === 0
                          }
                          onClick={() => void executarAprovacao(historiasPendentesIds)}
                        >
                          {aprovando ? 'Aprovando...' : 'Aprovar Todo Backlog'}
                        </button>
                      </div>
                    ) : null}
                  </section>

                  <div className="backlog-grupos-epicos">
                    {epicos.map((epico) => (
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
                            {!projetoArquivado ? (
                              <button
                                type="button"
                                className="backlog-link-menta"
                                disabled={gerando || aprovando || salvandoHistoria}
                                onClick={() => abrirModalNovaHistoria(epico.id)}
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
                                epicos={epicos}
                                selecionada={selecionadasIds.includes(historia.id)}
                                expandida={historiaExpandidaId === historia.id}
                                emEdicao={historiaEmEdicaoId === historia.id}
                                podeEditar={!projetoArquivado}
                                gerando={gerando}
                                salvando={salvandoHistoria}
                                aprovando={aprovando}
                                erroEdicao={
                                  historiaEmEdicaoId === historia.id ? erroAcao : null
                                }
                                onAlternarSelecao={aoAlternarSelecao}
                                onAlternarExpansao={aoAlternarExpansao}
                                onIniciarEdicao={(id) => {
                                  setErroAcao(null);
                                  setHistoriaExpandidaId(id);
                                  setHistoriaEmEdicaoId(id);
                                }}
                                onCancelarEdicao={() => {
                                  setErroAcao(null);
                                  setHistoriaEmEdicaoId(null);
                                }}
                                onSalvarEdicao={aoSalvarEdicaoHistoria}
                                onAprovarIndividual={(id) => executarAprovacao([id])}
                                onSolicitarArquivamento={(alvo) => {
                                  setErroAcao(null);
                                  setHistoriaParaArquivar(alvo);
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

      {modalNovaHistoriaAberto && projetoId !== null && epicos.length > 0 ? (
        <ModalNovaHistoria
          projetoId={projetoId}
          nomeProjeto={projeto?.nome ?? 'Projeto'}
          epicos={epicos}
          epicoInicialId={epicoInicialModalId}
          byokDisponivel={resumoIa.conectado}
          rotuloStatusIa={resumoIa.rotuloModal}
          onFechar={() => {
            setModalNovaHistoriaAberto(false);
            setEpicoInicialModalId(null);
          }}
          onCriada={(criada) => void aoHistoriaCriada(criada)}
          onSessaoExpirada={sair}
        />
      ) : null}

      {historiaParaArquivar ? (
        <ModalConfirmacaoBacklog
          titulo={`Arquivar história ${historiaParaArquivar.codigo}?`}
          descricao={`A história "${historiaParaArquivar.titulo}" será arquivada logicamente (sem exclusão física do banco) e deixará de aparecer no Backlog Macro ativo.`}
          rotuloConfirmar="Arquivar História"
          processando={arquivando}
          erro={erroAcao}
          onCancelar={() => {
            setErroAcao(null);
            setHistoriaParaArquivar(null);
          }}
          onConfirmar={aoConfirmarArquivamento}
        />
      ) : null}

      {confirmarRegeracaoAberto ? (
        <ModalConfirmacaoBacklog
          titulo="Regerar todo o Backlog Macro?"
          descricao="Ao gerar um novo lote de Backlog Macro, todos os Épicos, Histórias manuais e aprovações atuais serão arquivados logicamente e substituídos pelo novo resultado."
          rotuloConfirmar="Continuar para Regeração"
          varianteDestrutiva={false}
          processando={false}
          erro={null}
          onCancelar={() => setConfirmarRegeracaoAberto(false)}
          onConfirmar={async () => {
            setConfirmarRegeracaoAberto(false);
            setFeedbackSucesso(null);
            setErroAcao(null);
            setHistoriaEmEdicaoId(null);
            setPainelRegeracaoAberto(true);
          }}
        />
      ) : null}
    </div>
  );
}
