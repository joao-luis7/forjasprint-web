import { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useSessao } from '../../autenticacao/services/contexto-sessao.ts';
import { listarConfiguracoesIa } from '../../configuracao-ia/services/servico-configuracao-ia.ts';
import {
  MAPA_PROVEDORES_IA,
  type ConfiguracaoIaResponse,
} from '../../configuracao-ia/types/configuracao-ia.ts';
import {
  buscarPrdAprovadoAtual,
  buscarTotalHistoriasBacklog,
  extrairProjetoIdValido,
  obterMensagemErroGeracaoPrd,
  solicitarGeracaoPrd,
} from '../../infrastructure/services/servico-resumo-prd.ts';
import { ErroApi } from '../../infrastructure/api/cliente-http.ts';
import PainelModoZeroApi from '../../infrastructure/components/PainelModoZeroApi.tsx';
import SeletorModoIa from '../../infrastructure/components/SeletorModoIa.tsx';
import SidebarProjeto, {
  type StatusIaSidebarProjeto,
} from '../../infrastructure/components/SidebarProjeto.tsx';
import type { ModoExecucaoIa } from '../../infrastructure/types/orquestracao-ia.ts';
import { buscarProjetoPorId } from '../../projetos/services/servico-projeto.ts';
import { formatarBadgeRelease } from '../../projetos/services/validacao-projeto.ts';
import type { ProjetoResponse } from '../../projetos/types/projeto.ts';
import ChatDiscovery from '../components/ChatDiscovery.tsx';
import ModalConfirmacaoCancelamento from '../components/ModalConfirmacaoCancelamento.tsx';
import PainelCompletudeDiscovery from '../components/PainelCompletudeDiscovery.tsx';
import {
  buscarSessaoDiscoveryAtiva,
  cancelarSessaoDiscovery,
  iniciarSessaoDiscovery,
  registrarTurnoDiscovery,
} from '../services/servico-discovery.ts';
import {
  LIMITE_CARACTERES_MENSAGEM_DISCOVERY,
  montarContextoPromptZeroApi,
  obterMensagemErroDiscovery,
  validarTextoDiscovery,
} from '../services/validacao-discovery.ts';
import type { SessaoDiscoveryResponse } from '../types/discovery.ts';
import '../assets/css/discovery.css';

interface ResumoIaLocal {
  conectado: boolean;
  rotuloSidebar: string;
  descricaoSeletor: string;
}

const RESUMO_IA_INICIAL: ResumoIaLocal = {
  conectado: false,
  rotuloSidebar: 'Modo Zero-API',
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
    descricaoSeletor: `Executar usando ${nome} (${padrao.modeloPadrao})`,
  };
}

/**
 * Tela de Discovery Adaptativo do projeto (PB-04).
 * Usa key={projetoId} para isolar completamente o estado ao navegar entre projetos.
 */
export default function DiscoveryPage() {
  const { projetoId: projetoIdParam } = useParams<{ projetoId: string }>();
  const projetoId = extrairProjetoIdValido(projetoIdParam);

  return <DiscoveryConteudo key={projetoId ?? 'invalido'} projetoId={projetoId} />;
}

interface DiscoveryConteudoProps {
  projetoId: number | null;
}

function DiscoveryConteudo({ projetoId }: DiscoveryConteudoProps) {
  const { usuario, sair } = useSessao();
  const navigate = useNavigate();
  const idContextoInicial = useId();

  const [projeto, setProjeto] = useState<ProjetoResponse | null>(null);
  const [sessao, setSessao] = useState<SessaoDiscoveryResponse | null>(null);
  const [resumoIa, setResumoIa] = useState<ResumoIaLocal>(RESUMO_IA_INICIAL);

  const [modoSelecionado, setModoSelecionado] = useState<ModoExecucaoIa>('ZERO_API_MANUAL');
  const [contextoInicial, setContextoInicial] = useState('');
  const [respostaAtual, setRespostaAtual] = useState('');

  const [carregando, setCarregando] = useState(projetoId !== null);
  const [erroCarga, setErroCarga] = useState<string | null>(
    projetoId === null ? 'Identificador de projeto inválido.' : null
  );
  const [iniciando, setIniciando] = useState(false);
  const [erroInicio, setErroInicio] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);
  const [erroEnvio, setErroEnvio] = useState<string | null>(null);
  const [modalCancelamentoAberto, setModalCancelamentoAberto] = useState(false);
  const [cancelando, setCancelando] = useState(false);
  const [prdAprovado, setPrdAprovado] = useState(false);
  const [totalHistoriasBacklog, setTotalHistoriasBacklog] = useState<number | null>(null);
  const [gerandoPrd, setGerandoPrd] = useState(false);
  const [erroGeracaoPrd, setErroGeracaoPrd] = useState<string | null>(null);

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

  const buscarPrdAprovadoSeguro = useCallback(async (idProjeto: number): Promise<boolean> => {
    try {
      return await buscarPrdAprovadoAtual(idProjeto);
    } catch (erro) {
      if (erro instanceof ErroApi && erro.status === 401) {
        throw erro;
      }
      return false;
    }
  }, []);

  const buscarTotalBacklogSeguro = useCallback(async (idProjeto: number): Promise<number | null> => {
    try {
      return await buscarTotalHistoriasBacklog(idProjeto);
    } catch (erro) {
      if (erro instanceof ErroApi && erro.status === 401) {
        throw erro;
      }
      return null;
    }
  }, []);

  useEffect(() => {
    if (projetoId === null) {
      return;
    }

    const idValido = projetoId;
    let ativo = true;

    async function carregarTela() {
      try {
        const [dadosProjeto, sessaoAtiva, resumoByok, estaPrdAprovado, totalBacklog] =
          await Promise.all([
            buscarProjetoPorId(idValido),
            buscarSessaoDiscoveryAtiva(idValido),
            buscarResumoIaSeguro(),
            buscarPrdAprovadoSeguro(idValido),
            buscarTotalBacklogSeguro(idValido),
          ]);

        if (!ativo) {
          return;
        }

        setProjeto(dadosProjeto);
        setSessao(sessaoAtiva);
        setPrdAprovado(estaPrdAprovado);
        setTotalHistoriasBacklog(totalBacklog);

        if (resumoByok) {
          setResumoIa(resumoByok);
          if (!sessaoAtiva) {
            setModoSelecionado(resumoByok.conectado ? 'BYOK_API' : 'ZERO_API_MANUAL');
          }
        } else if (!sessaoAtiva) {
          setModoSelecionado('ZERO_API_MANUAL');
        }

        if (sessaoAtiva) {
          setModoSelecionado(sessaoAtiva.modoExecucao);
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
          obterMensagemErroDiscovery(
            erro,
            'Não foi possível carregar os dados de Discovery deste projeto.'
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
  }, [projetoId, buscarResumoIaSeguro, buscarPrdAprovadoSeguro, buscarTotalBacklogSeguro, sair]);

  const statusIaSidebar = useMemo<StatusIaSidebarProjeto>(() => {
    const modoExibido = sessao?.modoExecucao ?? modoSelecionado;
    if (modoExibido === 'ZERO_API_MANUAL') {
      return { conectado: false, rotulo: 'Modo Zero-API' };
    }
    if (!resumoIa.conectado) {
      return { conectado: false, rotulo: 'BYOK pendente' };
    }
    return {
      conectado: true,
      rotulo: resumoIa.rotuloSidebar,
    };
  }, [modoSelecionado, resumoIa, sessao?.modoExecucao]);

  const projetoArquivado = projeto?.status === 'ARQUIVADO';

  async function aoIniciarSessao() {
    if (projetoId === null || projetoArquivado || mutacaoEmCursoRef.current) {
      return;
    }

    const erroValidacao = validarTextoDiscovery(contextoInicial, 'o contexto inicial do produto');
    if (erroValidacao) {
      setErroInicio(erroValidacao);
      return;
    }

    mutacaoEmCursoRef.current = true;
    setIniciando(true);
    setErroInicio(null);
    setErroGeracaoPrd(null);

    try {
      const novaSessao = await iniciarSessaoDiscovery(projetoId, {
        modoExecucao: modoSelecionado,
        contextoInicial: contextoInicial.trim(),
      });
      if (!montadoRef.current) {
        return;
      }
      setSessao(novaSessao);
      setModoSelecionado(novaSessao.modoExecucao);
      setContextoInicial('');
    } catch (erro) {
      if (!montadoRef.current) {
        return;
      }
      if (erro instanceof ErroApi && erro.status === 401) {
        sair();
        return;
      }
      if (erro instanceof ErroApi && erro.status === 409) {
        try {
          const ativa = await buscarSessaoDiscoveryAtiva(projetoId);
          if (!montadoRef.current) {
            return;
          }
          if (ativa) {
            setSessao(ativa);
            setModoSelecionado(ativa.modoExecucao);
            return;
          }
        } catch (erroAtiva) {
          if (!montadoRef.current) {
            return;
          }
          if (erroAtiva instanceof ErroApi && erroAtiva.status === 401) {
            sair();
            return;
          }
        }
      }
      setErroInicio(
        obterMensagemErroDiscovery(erro, 'Não foi possível iniciar a sessão de Discovery.')
      );
    } finally {
      mutacaoEmCursoRef.current = false;
      if (montadoRef.current) {
        setIniciando(false);
      }
    }
  }

  async function aoEnviarResposta() {
    if (projetoId === null || !sessao || projetoArquivado || mutacaoEmCursoRef.current) {
      return;
    }

    const erroValidacao = validarTextoDiscovery(respostaAtual, 'sua resposta');
    if (erroValidacao) {
      setErroEnvio(erroValidacao);
      return;
    }

    mutacaoEmCursoRef.current = true;
    setEnviando(true);
    setErroEnvio(null);

    try {
      const atualizada = await registrarTurnoDiscovery(projetoId, sessao.id, {
        respostaUsuario: respostaAtual.trim(),
        jsonExternoValidado: null,
      });
      if (!montadoRef.current) {
        return;
      }
      setSessao(atualizada);
      setRespostaAtual('');
    } catch (erro) {
      if (!montadoRef.current) {
        return;
      }
      if (erro instanceof ErroApi && erro.status === 401) {
        sair();
        return;
      }
      setErroEnvio(
        obterMensagemErroDiscovery(erro, 'Não foi possível enviar sua resposta neste turno.')
      );
    } finally {
      mutacaoEmCursoRef.current = false;
      if (montadoRef.current) {
        setEnviando(false);
      }
    }
  }

  async function aoImportarJsonZeroApi(jsonBruto: string): Promise<void> {
    if (projetoId === null || !sessao || projetoArquivado) {
      throw new Error('Sessão de Discovery indisponível para importação neste momento.');
    }
    if (mutacaoEmCursoRef.current) {
      throw new Error('Aguarde a operação atual terminar antes de importar o JSON.');
    }

    mutacaoEmCursoRef.current = true;
    setEnviando(true);
    setErroEnvio(null);

    try {
      const atualizada = await registrarTurnoDiscovery(projetoId, sessao.id, {
        respostaUsuario: null,
        jsonExternoValidado: jsonBruto,
      });
      if (!montadoRef.current) {
        return;
      }
      setSessao(atualizada);
    } finally {
      mutacaoEmCursoRef.current = false;
      if (montadoRef.current) {
        setEnviando(false);
      }
    }
  }

  const fecharModalCancelamento = useCallback(() => {
    setModalCancelamentoAberto(false);
  }, []);

  async function aoConfirmarCancelamento() {
    if (projetoId === null || !sessao || mutacaoEmCursoRef.current) {
      return;
    }

    mutacaoEmCursoRef.current = true;
    setCancelando(true);
    setErroEnvio(null);

    try {
      await cancelarSessaoDiscovery(projetoId, sessao.id);
      if (!montadoRef.current) {
        return;
      }
      setModalCancelamentoAberto(false);
      setSessao(null);
      setRespostaAtual('');
      setErroGeracaoPrd(null);
      setModoSelecionado(resumoIa.conectado ? 'BYOK_API' : 'ZERO_API_MANUAL');
    } catch (erro) {
      if (!montadoRef.current) {
        return;
      }
      if (erro instanceof ErroApi && erro.status === 401) {
        sair();
        return;
      }
      setModalCancelamentoAberto(false);
      setErroEnvio(
        obterMensagemErroDiscovery(erro, 'Não foi possível cancelar a sessão atual.')
      );
    } finally {
      mutacaoEmCursoRef.current = false;
      if (montadoRef.current) {
        setCancelando(false);
      }
    }
  }

  async function aoEncerrarEGerarPrd() {
    if (projetoId === null || !sessao || projetoArquivado || mutacaoEmCursoRef.current) {
      return;
    }

    if (sessao.modoExecucao === 'ZERO_API_MANUAL') {
      navigate(`/projetos/${projetoId}/escopo-prd`);
      return;
    }

    mutacaoEmCursoRef.current = true;
    setGerandoPrd(true);
    setErroGeracaoPrd(null);

    try {
      await solicitarGeracaoPrd(projetoId, {
        sessaoDiscoveryId: sessao.id,
        modoExecucao: 'BYOK_API',
        jsonExternoValidado: null,
      });
      if (!montadoRef.current) {
        return;
      }
      navigate(`/projetos/${projetoId}/escopo-prd`);
    } catch (erro) {
      if (!montadoRef.current) {
        return;
      }
      if (erro instanceof ErroApi && erro.status === 401) {
        sair();
        return;
      }
      setErroGeracaoPrd(
        obterMensagemErroGeracaoPrd(
          erro,
          'Não foi possível gerar o Escopo / PRD. Sua sessão de Discovery foi preservada.'
        )
      );
    } finally {
      mutacaoEmCursoRef.current = false;
      if (montadoRef.current) {
        setGerandoPrd(false);
      }
    }
  }

  const modoAtivo: ModoExecucaoIa = sessao?.modoExecucao ?? modoSelecionado;
  const ehModoZeroApi = modoAtivo === 'ZERO_API_MANUAL';
  const badgeRelease = projeto ? formatarBadgeRelease(projeto.releaseAtiva) : null;
  const contextoPromptZeroApi = useMemo(
    () => (sessao ? montarContextoPromptZeroApi(sessao) : null),
    [sessao]
  );

  return (
    <div className="layout-workspace">
      <SidebarProjeto
        projetoId={projetoId}
        nomeProjeto={projeto?.nome ?? 'Projeto'}
        badgeRelease={badgeRelease}
        secaoAtiva="discovery"
        prdAprovado={prdAprovado}
        totalHistoriasBacklog={totalHistoriasBacklog}
        statusIa={statusIaSidebar}
        usuario={usuario}
        onSair={sair}
      />

      <div className="workspace-conteudo">
        <main className="discovery-main">
          <header className="discovery-cabecalho">
            <div className="discovery-cabecalho-textos">
              <h1 className="discovery-titulo">
                {ehModoZeroApi ? 'Discovery • Modo Zero-API' : 'Discovery Adaptativo'}
              </h1>
              <p className="discovery-subtitulo">
                {ehModoZeroApi ? (
                  'Use sua assinatura web (Google AI Pro, ChatGPT Plus ou Claude) sem pagar por API.'
                ) : sessao ? (
                  <>
                    <span className="codigo-mono">Turno {sessao.totalTurnos}</span>
                    {' • Sem limite fixo de perguntas'}
                  </>
                ) : (
                  'Entrevista guiada para eliminar ambiguidades antes de gerar o PRD.'
                )}
              </p>
            </div>

            {!carregando && !erroCarga && !projetoArquivado ? (
              <div
                className="discovery-seletor-wrapper"
                title={
                  sessao
                    ? 'Para trocar de modo de execução, cancele a sessão atual e inicie uma nova.'
                    : undefined
                }
              >
                <SeletorModoIa
                  modo={modoAtivo}
                  onChange={setModoSelecionado}
                  byokDisponivel={resumoIa.conectado}
                  descricaoByok={resumoIa.descricaoSeletor}
                  desabilitado={Boolean(sessao) || iniciando}
                />
              </div>
            ) : null}
          </header>

          {carregando ? (
            <section className="discovery-estado-painel" aria-live="polite">
              <p className="discovery-estado-descricao">
                Carregando entrevista de Discovery do projeto...
              </p>
            </section>
          ) : erroCarga ? (
            <section className="discovery-estado-painel" role="alert">
              <h2 className="discovery-estado-titulo">Não foi possível abrir o Discovery</h2>
              <p className="discovery-estado-descricao">{erroCarga}</p>
              <Link to="/projetos" className="discovery-btn-primario">
                Voltar para Meus Projetos
              </Link>
            </section>
          ) : projetoArquivado ? (
            <section className="discovery-estado-painel" role="status">
              <h2 className="discovery-estado-titulo">Projeto arquivado</h2>
              <p className="discovery-estado-descricao">
                Este projeto está em modo somente leitura. Não é possível iniciar ou continuar
                sessões de Discovery em projetos arquivados.
              </p>
              <Link to="/projetos" className="discovery-btn-primario">
                Voltar para Meus Projetos
              </Link>
            </section>
          ) : !sessao ? (
            <section className="discovery-inicio-card" aria-label="Iniciar nova sessão de Discovery">
              <div className="discovery-inicio-cabecalho">
                <h2 className="discovery-inicio-titulo">Iniciar Discovery</h2>
                <p className="discovery-inicio-descricao">
                  Descreva em poucas frases a ideia do produto, o problema ou o objetivo principal
                  deste projeto. A entrevista continuará sem limite fixo até o escopo ficar claro.
                </p>
              </div>

              {modoSelecionado === 'BYOK_API' && !resumoIa.conectado ? (
                <div className="discovery-alerta discovery-alerta-info" role="status">
                  <span>
                    Nenhuma chave BYOK ativa encontrada. Configure um provedor ou alterne para o{' '}
                    <strong>Modo Zero-API</strong>.
                  </span>
                  <Link to="/configuracoes-ia" className="discovery-link-inline">
                    Configurar IA (BYOK)
                  </Link>
                </div>
              ) : null}

              <div className="discovery-campo">
                <label htmlFor={idContextoInicial} className="discovery-label">
                  Contexto inicial do produto
                </label>
                <textarea
                  id={idContextoInicial}
                  rows={5}
                  maxLength={LIMITE_CARACTERES_MENSAGEM_DISCOVERY}
                  disabled={iniciando}
                  value={contextoInicial}
                  onChange={(evento) => setContextoInicial(evento.target.value)}
                  placeholder="Ex.: Quero criar um app de agendamento para barbearias focado em confirmação via WhatsApp sem login obrigatório para o cliente."
                  className="discovery-textarea"
                />
              </div>

              {erroInicio ? (
                <div className="discovery-alerta discovery-alerta-erro" role="alert">
                  {erroInicio}
                </div>
              ) : null}

              <div className="discovery-inicio-rodape">
                <span className="discovery-contador codigo-mono">
                  {contextoInicial.length}/{LIMITE_CARACTERES_MENSAGEM_DISCOVERY}
                </span>

                <button
                  type="button"
                  className="discovery-btn-primario"
                  disabled={iniciando}
                  onClick={() => void aoIniciarSessao()}
                >
                  {iniciando ? 'Iniciando...' : 'Iniciar Discovery'}
                </button>
              </div>
            </section>
          ) : (
            <div className="discovery-grid">
              <div className="discovery-coluna-principal">
                {ehModoZeroApi && projetoId !== null ? (
                  <PainelModoZeroApi
                    key={`${projetoId}:DISCOVERY_TURNO:${sessao.id}`}
                    projetoId={projetoId}
                    etapa="DISCOVERY_TURNO"
                    sessaoDiscoveryId={sessao.id}
                    contextoAdicional={contextoPromptZeroApi}
                    onJsonValidado={aoImportarJsonZeroApi}
                    onSessaoExpirada={sair}
                  />
                ) : null}

                <ChatDiscovery
                  mensagens={sessao.mensagens}
                  nomeUsuario={usuario?.nome ?? 'Criador'}
                  resposta={respostaAtual}
                  enviando={enviando}
                  cancelando={cancelando}
                  gerandoPrd={gerandoPrd}
                  modoZeroApi={ehModoZeroApi}
                  erroEnvio={erroEnvio}
                  onAlterarResposta={setRespostaAtual}
                  onEnviarResposta={() => void aoEnviarResposta()}
                  onSolicitarCancelamento={() => setModalCancelamentoAberto(true)}
                />
              </div>

              <PainelCompletudeDiscovery
                mapaCompletude={sessao.mapaCompletude}
                podeEncerrar={sessao.status === 'EM_ANDAMENTO' && sessao.totalTurnos >= 1}
                gerandoPrd={gerandoPrd}
                erroGeracaoPrd={erroGeracaoPrd}
                onEncerrarEGerarPrd={() => void aoEncerrarEGerarPrd()}
              />
            </div>
          )}
        </main>
      </div>

      {modalCancelamentoAberto ? (
        <ModalConfirmacaoCancelamento
          cancelando={cancelando}
          onCancelar={fecharModalCancelamento}
          onConfirmar={() => void aoConfirmarCancelamento()}
        />
      ) : null}
    </div>
  );
}
