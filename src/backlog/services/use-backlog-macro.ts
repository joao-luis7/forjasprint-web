import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { listarConfiguracoesIa } from '../../configuracao-ia/services/servico-configuracao-ia.ts';
import { ErroApi } from '../../infrastructure/api/cliente-http.ts';
import {
  RESUMO_IA_NAVEGACAO_INICIAL,
  resumirConfiguracaoIa,
  type ResumoIaNavegacao,
} from '../../infrastructure/services/resumo-ia.ts';
import {
  buscarPrdAprovadoResumo,
  type ResumoPrdAprovadoNavegacao,
} from '../../infrastructure/services/servico-resumo-prd.ts';
import { buscarProjetoPorId } from '../../projetos/services/servico-projeto.ts';
import type { ProjetoResponse } from '../../projetos/types/projeto.ts';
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
 * Encapsula carregamento paralelo, selecao, geracao, edicao inline, aprovacao e arquivamento
 * do Backlog Macro, mantendo BacklogMacroPage focada apenas na renderizacao.
 */
export function useBacklogMacro(projetoId: number | null, aoExpirarSessao: () => void) {
  const [projeto, setProjeto] = useState<ProjetoResponse | null>(null);
  const [backlog, setBacklog] = useState<BacklogMacroResponse | null>(null);
  const [prdAprovado, setPrdAprovado] = useState<ResumoPrdAprovadoBacklog | null>(null);
  const [resumoIa, setResumoIa] = useState<ResumoIaNavegacao>(RESUMO_IA_NAVEGACAO_INICIAL);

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

  const buscarResumoIaSeguro = useCallback(async (): Promise<ResumoIaNavegacao | null> => {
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
          aoExpirarSessao();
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
  }, [projetoId, buscarPrdAprovadoSeguro, buscarResumoIaSeguro, aoExpirarSessao]);

  const projetoArquivado = projeto?.status === 'ARQUIVADO';
  const epicos = useMemo(() => backlog?.epicos ?? [], [backlog]);
  const todasHistorias = useMemo(() => epicos.flatMap((epico) => epico.historias), [epicos]);
  const historiasPendentesIds = useMemo(
    () => todasHistorias.filter((h) => !h.aprovada).map((h) => h.id),
    [todasHistorias]
  );
  const selecionadasPendentesIds = useMemo(() => {
    const conjuntoPendentes = new Set(historiasPendentesIds);
    return selecionadasIds.filter((id) => conjuntoPendentes.has(id));
  }, [historiasPendentesIds, selecionadasIds]);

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
        aoExpirarSessao();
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
        aoExpirarSessao();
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
        aoExpirarSessao();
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
        aoExpirarSessao();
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
        aoExpirarSessao();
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
        aoExpirarSessao();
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
        aoExpirarSessao();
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

  return {
    projeto,
    backlog,
    prdAprovado,
    resumoIa,
    carregando,
    erroCarga,
    projetoArquivado,
    epicos,
    historiasPendentesIds,
    selecionadasIds,
    selecionadasPendentesIds,
    historiaExpandidaId,
    historiaEmEdicaoId,
    gerando,
    salvandoHistoria,
    aprovando,
    arquivando,
    erroGeracao,
    erroConsultaPrd,
    erroAcao,
    feedbackSucesso,
    avisoMontarSprint,
    modalNovaHistoriaAberto,
    epicoInicialModalId,
    historiaParaArquivar,
    confirmarRegeracaoAberto,
    painelRegeracaoAberto,
    setErroAcao,
    setErroGeracao,
    setFeedbackSucesso,
    setAvisoMontarSprint,
    setHistoriaExpandidaId,
    setHistoriaEmEdicaoId,
    setModalNovaHistoriaAberto,
    setEpicoInicialModalId,
    setHistoriaParaArquivar,
    setConfirmarRegeracaoAberto,
    setPainelRegeracaoAberto,
    aoGerarByok,
    aoImportarZeroApi,
    aoSalvarEdicaoHistoria,
    executarAprovacao,
    aoConfirmarArquivamento,
    aoAlternarSelecao,
    aoAlternarExpansao,
    abrirModalNovaHistoria,
    aoHistoriaCriada,
  };
}
