import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useSessao } from '../../autenticacao/services/contexto-sessao.ts';
import { listarConfiguracoesIa } from '../../configuracao-ia/services/servico-configuracao-ia.ts';
import {
  MAPA_PROVEDORES_IA,
  type ConfiguracaoIaResponse,
} from '../../configuracao-ia/types/configuracao-ia.ts';
import { buscarSessaoDiscoveryAtiva } from '../../discovery/services/servico-discovery.ts';
import type { SessaoDiscoveryResponse } from '../../discovery/types/discovery.ts';
import { ErroApi } from '../../infrastructure/api/cliente-http.ts';
import SidebarProjeto, {
  type StatusIaSidebarProjeto,
} from '../../infrastructure/components/SidebarProjeto.tsx';
import {
  buscarTotalHistoriasBacklog,
  extrairProjetoIdValido,
} from '../../infrastructure/services/servico-resumo-prd.ts';
import { buscarProjetoPorId } from '../../projetos/services/servico-projeto.ts';
import { formatarBadgeRelease } from '../../projetos/services/validacao-projeto.ts';
import type { ProjetoResponse } from '../../projetos/types/projeto.ts';
import AlertaPremissasPrd from '../components/AlertaPremissasPrd.tsx';
import PainelGeracaoPrd from '../components/PainelGeracaoPrd.tsx';
import SecaoCadeiaValorPrd from '../components/SecaoCadeiaValorPrd.tsx';
import SecaoListasEstruturadasPrd from '../components/SecaoListasEstruturadasPrd.tsx';
import {
  aprovarEscopoPrd,
  atualizarEscopoPrd,
  gerarEscopoPrd,
  listarHistoricoPrd,
} from '../services/servico-escopo-prd.ts';
import {
  obterMensagemErroPrd,
  obterRotuloOrigemGeracao,
} from '../services/validacao-escopo-prd.ts';
import type {
  ConteudoEstruturadoPrd,
  EscopoPrdResponse,
  SecaoEditavelPrd,
} from '../types/escopo-prd.ts';
import '../assets/css/escopo-prd.css';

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
 * Tela de Visualizacao, Edicao e Aprovacao de Escopo / PRD do projeto (PB-05).
 */
export default function EscopoPrdPage() {
  const { projetoId: projetoIdParam } = useParams<{ projetoId: string }>();
  const projetoId = extrairProjetoIdValido(projetoIdParam);

  return <EscopoPrdConteudo key={projetoId ?? 'invalido'} projetoId={projetoId} />;
}

interface EscopoPrdConteudoProps {
  projetoId: number | null;
}

function EscopoPrdConteudo({ projetoId }: EscopoPrdConteudoProps) {
  const { usuario, sair } = useSessao();

  const [projeto, setProjeto] = useState<ProjetoResponse | null>(null);
  const [historicoPrd, setHistoricoPrd] = useState<EscopoPrdResponse[]>([]);
  const [prdSelecionadoId, setPrdSelecionadoId] = useState<number | null>(null);
  const [sessaoAtiva, setSessaoAtiva] = useState<SessaoDiscoveryResponse | null>(null);
  const [resumoIa, setResumoIa] = useState<ResumoIaLocal>(RESUMO_IA_INICIAL);
  const [totalHistoriasBacklog, setTotalHistoriasBacklog] = useState<number | null>(null);

  const [carregando, setCarregando] = useState(projetoId !== null);
  const [erroCarga, setErroCarga] = useState<string | null>(
    projetoId === null ? 'Identificador de projeto inválido.' : null
  );

  const [secaoEmEdicao, setSecaoEmEdicao] = useState<SecaoEditavelPrd | null>(null);
  const [salvando, setSalvando] = useState(false);
  const [aprovando, setAprovando] = useState(false);
  const [gerando, setGerando] = useState(false);
  const [erroAcao, setErroAcao] = useState<string | null>(null);
  const [erroGeracao, setErroGeracao] = useState<string | null>(null);
  const [feedbackSucesso, setFeedbackSucesso] = useState<string | null>(null);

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
        const [dadosProjeto, listaPrd, sessaoDiscovery, resumoByok, totalBacklog] =
          await Promise.all([
            buscarProjetoPorId(idValido),
            listarHistoricoPrd(idValido),
            buscarSessaoDiscoveryAtiva(idValido),
            buscarResumoIaSeguro(),
            buscarTotalBacklogSeguro(idValido),
          ]);

        if (!ativo) {
          return;
        }

        const prdsOrdenados = Array.isArray(listaPrd) ? listaPrd : [];
        setProjeto(dadosProjeto);
        setHistoricoPrd(prdsOrdenados);
        setPrdSelecionadoId(prdsOrdenados[0]?.id ?? null);
        setSessaoAtiva(sessaoDiscovery);
        setTotalHistoriasBacklog(totalBacklog);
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
          obterMensagemErroPrd(
            erro,
            'Não foi possível carregar o Escopo / PRD deste projeto.'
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
  }, [projetoId, buscarResumoIaSeguro, buscarTotalBacklogSeguro, sair]);

  const prdMaisRecente = historicoPrd[0] ?? null;
  const prdSelecionado = useMemo(() => {
    if (historicoPrd.length === 0) {
      return null;
    }
    return historicoPrd.find((item) => item.id === prdSelecionadoId) ?? historicoPrd[0];
  }, [historicoPrd, prdSelecionadoId]);

  const ehVersaoAtual =
    prdSelecionado !== null && prdMaisRecente !== null && prdSelecionado.id === prdMaisRecente.id;
  const projetoArquivado = projeto?.status === 'ARQUIVADO';
  const podeEditarPrd = ehVersaoAtual && !projetoArquivado && !aprovando && !gerando;

  const statusIaSidebar = useMemo<StatusIaSidebarProjeto>(() => {
    if (!resumoIa.conectado) {
      return { conectado: false, rotulo: 'Modo Zero-API' };
    }
    return { conectado: true, rotulo: resumoIa.rotuloSidebar };
  }, [resumoIa]);

  function registrarNovoPrdGerado(novoPrd: EscopoPrdResponse) {
    setHistoricoPrd((anterior) => [
      novoPrd,
      ...anterior.filter((item) => item.id !== novoPrd.id),
    ]);
    setPrdSelecionadoId(novoPrd.id);
    setSessaoAtiva(null);
    setSecaoEmEdicao(null);
    setErroAcao(null);
    setErroGeracao(null);
    setFeedbackSucesso(`Escopo / PRD v${novoPrd.versao} gerado e validado com sucesso.`);
  }

  async function aoGerarByok(sessaoDiscoveryId: number): Promise<void> {
    if (projetoId === null || projetoArquivado || mutacaoEmCursoRef.current) {
      return;
    }

    mutacaoEmCursoRef.current = true;
    setGerando(true);
    setErroGeracao(null);
    setFeedbackSucesso(null);

    try {
      const novoPrd = await gerarEscopoPrd(projetoId, {
        sessaoDiscoveryId,
        modoExecucao: 'BYOK_API',
        jsonExternoValidado: null,
      });
      if (!montadoRef.current) {
        return;
      }
      registrarNovoPrdGerado(novoPrd);
    } catch (erro) {
      if (!montadoRef.current) {
        return;
      }
      if (erro instanceof ErroApi && erro.status === 401) {
        sair();
        return;
      }
      setErroGeracao(
        obterMensagemErroPrd(erro, 'Não foi possível gerar o Escopo / PRD com a IA configurada.')
      );
    } finally {
      mutacaoEmCursoRef.current = false;
      if (montadoRef.current) {
        setGerando(false);
      }
    }
  }

  async function aoImportarZeroApi(sessaoDiscoveryId: number, jsonBruto: string): Promise<void> {
    if (projetoId === null || projetoArquivado) {
      throw new Error('Projeto indisponível para geração de Escopo / PRD.');
    }
    if (mutacaoEmCursoRef.current) {
      throw new Error('Aguarde a operação atual terminar antes de importar o PRD.');
    }

    mutacaoEmCursoRef.current = true;
    setGerando(true);
    setErroGeracao(null);
    setFeedbackSucesso(null);

    try {
      const novoPrd = await gerarEscopoPrd(projetoId, {
        sessaoDiscoveryId,
        modoExecucao: 'ZERO_API_MANUAL',
        jsonExternoValidado: jsonBruto,
      });
      if (!montadoRef.current) {
        return;
      }
      registrarNovoPrdGerado(novoPrd);
    } finally {
      mutacaoEmCursoRef.current = false;
      if (montadoRef.current) {
        setGerando(false);
      }
    }
  }

  async function persistirAtualizacaoPrd(
    problema: string,
    necessidade: string,
    visao: string,
    conteudoEstruturado: ConteudoEstruturadoPrd
  ): Promise<void> {
    if (projetoId === null || !prdSelecionado || !podeEditarPrd || mutacaoEmCursoRef.current) {
      return;
    }

    mutacaoEmCursoRef.current = true;
    setSalvando(true);
    setErroAcao(null);
    setFeedbackSucesso(null);

    try {
      const atualizado = await atualizarEscopoPrd(projetoId, prdSelecionado.id, {
        problema,
        necessidade,
        visao,
        conteudoEstruturado,
      });
      if (!montadoRef.current) {
        return;
      }
      setHistoricoPrd((lista) =>
        lista.map((item) => (item.id === atualizado.id ? atualizado : item))
      );
      setSecaoEmEdicao(null);
      setFeedbackSucesso('Alterações do Escopo / PRD salvas com sucesso.');
    } catch (erro) {
      if (!montadoRef.current) {
        return;
      }
      if (erro instanceof ErroApi && erro.status === 401) {
        sair();
        return;
      }
      setErroAcao(obterMensagemErroPrd(erro, 'Não foi possível salvar as alterações do PRD.'));
    } finally {
      mutacaoEmCursoRef.current = false;
      if (montadoRef.current) {
        setSalvando(false);
      }
    }
  }

  async function aoAprovarPrd(): Promise<void> {
    if (
      projetoId === null ||
      !prdSelecionado ||
      !ehVersaoAtual ||
      prdSelecionado.aprovado ||
      projetoArquivado ||
      secaoEmEdicao !== null ||
      mutacaoEmCursoRef.current
    ) {
      return;
    }

    mutacaoEmCursoRef.current = true;
    setAprovando(true);
    setErroAcao(null);
    setFeedbackSucesso(null);

    try {
      const aprovado = await aprovarEscopoPrd(projetoId, prdSelecionado.id);
      if (!montadoRef.current) {
        return;
      }
      setHistoricoPrd((lista) =>
        lista.map((item) => (item.id === aprovado.id ? aprovado : item))
      );
      setFeedbackSucesso(`Escopo / PRD v${aprovado.versao} aprovado com sucesso.`);
    } catch (erro) {
      if (!montadoRef.current) {
        return;
      }
      if (erro instanceof ErroApi && erro.status === 401) {
        sair();
        return;
      }
      setErroAcao(obterMensagemErroPrd(erro, 'Não foi possível aprovar o Escopo / PRD.'));
    } finally {
      mutacaoEmCursoRef.current = false;
      if (montadoRef.current) {
        setAprovando(false);
      }
    }
  }

  function aoRevisarPremissas() {
    setErroAcao(null);
    setSecaoEmEdicao('premissasEmAberto');
    document.getElementById('secao-premissas-prd')?.scrollIntoView({ behavior: 'smooth' });
  }

  const badgeRelease = projeto ? formatarBadgeRelease(projeto.releaseAtiva) : null;
  const prdAprovadoSidebar = Boolean(prdMaisRecente?.aprovado);

  return (
    <div className="layout-workspace">
      <SidebarProjeto
        projetoId={projetoId}
        nomeProjeto={projeto?.nome ?? 'Projeto'}
        badgeRelease={badgeRelease}
        secaoAtiva="escopo-prd"
        prdAprovado={prdAprovadoSidebar}
        totalHistoriasBacklog={totalHistoriasBacklog}
        statusIa={statusIaSidebar}
        usuario={usuario}
        onSair={sair}
      />

      <div className="workspace-conteudo">
        <main className="prd-main">
          <header className="prd-cabecalho">
            <div className="prd-cabecalho-info">
              <div className="prd-titulo-linha">
                <h1 className="prd-titulo">Escopo / PRD</h1>
                {prdSelecionado ? (
                  <>
                    {historicoPrd.length > 1 ? (
                      <select
                        aria-label="Selecionar versão do Escopo/PRD"
                        className="prd-seletor-versao codigo-mono"
                        value={prdSelecionado.id}
                        disabled={salvando || aprovando || gerando}
                        onChange={(evento) => {
                          setPrdSelecionadoId(Number(evento.target.value));
                          setSecaoEmEdicao(null);
                          setErroAcao(null);
                        }}
                      >
                        {historicoPrd.map((item, indice) => (
                          <option key={item.id} value={item.id}>
                            {`v${item.versao}${indice === 0 ? ' (Atual)' : ''}`}
                          </option>
                        ))}
                      </select>
                    ) : (
                      <span className="prd-badge-meta codigo-mono">
                        v{prdSelecionado.versao}
                      </span>
                    )}

                    <span className="prd-badge-meta codigo-mono">
                      {obterRotuloOrigemGeracao(prdSelecionado.origemGeracao)}
                    </span>

                    {prdSelecionado.aprovado ? (
                      <span className="prd-badge-aprovado">Aprovado ✓</span>
                    ) : (
                      <span className="prd-badge-revisao">Em revisão</span>
                    )}
                  </>
                ) : null}
              </div>

              <p className="prd-subtitulo">
                Requisitos validados por JSON Schema para revisão humana e aprovação antes do
                Backlog Macro.
              </p>
            </div>

            {prdSelecionado && !carregando && !erroCarga ? (
              <div className="prd-cabecalho-acoes">
                {prdSelecionado.aprovado && projetoId !== null ? (
                  <Link
                    to={`/projetos/${projetoId}/backlog`}
                    className="prd-btn-secundario"
                  >
                    Ir para Backlog Macro
                  </Link>
                ) : null}

                <button
                  type="button"
                  className="prd-btn-primario"
                  disabled={
                    aprovando ||
                    salvando ||
                    gerando ||
                    !ehVersaoAtual ||
                    prdSelecionado.aprovado ||
                    projetoArquivado ||
                    secaoEmEdicao !== null
                  }
                  title={
                    secaoEmEdicao !== null
                      ? 'Salve ou cancele a edição da seção aberta antes de aprovar.'
                      : undefined
                  }
                  onClick={() => void aoAprovarPrd()}
                >
                  {prdSelecionado.aprovado
                    ? 'Aprovado ✓'
                    : aprovando
                      ? 'Aprovando...'
                      : 'Aprovar PRD'}
                </button>
              </div>
            ) : null}
          </header>

          {carregando ? (
            <section className="prd-estado-painel" aria-live="polite">
              <p className="prd-estado-descricao">Carregando Escopo / PRD do projeto...</p>
            </section>
          ) : erroCarga ? (
            <section className="prd-estado-painel" role="alert">
              <h2 className="prd-estado-titulo">Não foi possível abrir o Escopo / PRD</h2>
              <p className="prd-estado-descricao">{erroCarga}</p>
              <Link to="/projetos" className="prd-btn-primario">
                Voltar para Meus Projetos
              </Link>
            </section>
          ) : (
            <>
              {projetoArquivado ? (
                <div className="prd-alerta-info" role="status">
                  Projeto arquivado em modo somente leitura. Edição, geração e aprovação estão
                  desabilitadas.
                </div>
              ) : null}

              {!projetoArquivado && projetoId !== null ? (
                <PainelGeracaoPrd
                  projetoId={projetoId}
                  sessaoAtiva={sessaoAtiva}
                  jaPossuiPrd={prdSelecionado !== null}
                  byokDisponivel={resumoIa.conectado}
                  descricaoByok={resumoIa.descricaoSeletor}
                  gerando={gerando}
                  desabilitado={salvando || aprovando || secaoEmEdicao !== null}
                  erroGeracao={erroGeracao}
                  onGerarByok={aoGerarByok}
                  onImportarZeroApi={aoImportarZeroApi}
                  onSessaoExpirada={sair}
                />
              ) : null}

              {feedbackSucesso ? (
                <div className="prd-alerta-sucesso" role="status">
                  {feedbackSucesso}
                </div>
              ) : null}

              {erroAcao && secaoEmEdicao === null ? (
                <div className="prd-alerta-erro" role="alert">
                  {erroAcao}
                </div>
              ) : null}

              {prdSelecionado ? (
                <>
                  {!ehVersaoAtual ? (
                    <div className="prd-alerta-info" role="status">
                      Você está visualizando a versão histórica{' '}
                      <strong className="codigo-mono">v{prdSelecionado.versao}</strong> em modo
                      somente leitura. Selecione a versão atual para editar ou aprovar.
                    </div>
                  ) : null}

                  <AlertaPremissasPrd
                    premissas={prdSelecionado.conteudoEstruturado.premissasEmAberto}
                    podeEditar={podeEditarPrd && secaoEmEdicao === null}
                    onRevisarPremissas={aoRevisarPremissas}
                  />

                  <div className="prd-secoes-pilha">
                    <SecaoCadeiaValorPrd
                      problema={prdSelecionado.problema}
                      necessidade={prdSelecionado.necessidade}
                      visao={prdSelecionado.visao}
                      emEdicao={secaoEmEdicao === 'cadeiaValor'}
                      podeEditar={podeEditarPrd && secaoEmEdicao === null}
                      prdJaAprovado={prdSelecionado.aprovado}
                      salvando={salvando || gerando}
                      erroServidor={secaoEmEdicao === 'cadeiaValor' ? erroAcao : null}
                      onIniciarEdicao={() => {
                        setErroAcao(null);
                        setSecaoEmEdicao('cadeiaValor');
                      }}
                      onCancelarEdicao={() => {
                        setErroAcao(null);
                        setSecaoEmEdicao(null);
                      }}
                      onSalvar={(dados) =>
                        persistirAtualizacaoPrd(
                          dados.problema,
                          dados.necessidade,
                          dados.visao,
                          prdSelecionado.conteudoEstruturado
                        )
                      }
                    />

                    <SecaoListasEstruturadasPrd
                      conteudo={prdSelecionado.conteudoEstruturado}
                      secaoEmEdicao={secaoEmEdicao}
                      podeEditar={podeEditarPrd}
                      prdJaAprovado={prdSelecionado.aprovado}
                      salvando={salvando || gerando}
                      erroServidor={erroAcao}
                      onIniciarEdicao={(secao) => {
                        setErroAcao(null);
                        setSecaoEmEdicao(secao);
                      }}
                      onCancelarEdicao={() => {
                        setErroAcao(null);
                        setSecaoEmEdicao(null);
                      }}
                      onSalvarConteudo={(proximoConteudo) =>
                        persistirAtualizacaoPrd(
                          prdSelecionado.problema,
                          prdSelecionado.necessidade,
                          prdSelecionado.visao,
                          proximoConteudo
                        )
                      }
                    />
                  </div>
                </>
              ) : null}
            </>
          )}
        </main>
      </div>
    </div>
  );
}
