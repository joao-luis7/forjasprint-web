import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useSessao } from '../../autenticacao/services/contexto-sessao.ts';
import { listarConfiguracoesIa } from '../../configuracao-ia/services/servico-configuracao-ia.ts';
import {
  MAPA_PROVEDORES_IA,
  type ConfiguracaoIaResponse,
} from '../../configuracao-ia/types/configuracao-ia.ts';
import { ErroApi } from '../../infrastructure/api/cliente-http.ts';
import SidebarWorkspace from '../../infrastructure/components/SidebarWorkspace.tsx';
import CartaoProjeto from '../components/CartaoProjeto.tsx';
import ModalConfirmacaoArquivamento from '../components/ModalConfirmacaoArquivamento.tsx';
import ModalProjeto from '../components/ModalProjeto.tsx';
import {
  arquivarProjeto,
  listarProjetos,
  obterRotaInicialProjeto,
} from '../services/servico-projeto.ts';
import { obterMensagemErroProjeto } from '../services/validacao-projeto.ts';
import type {
  ProjetoResponse,
  StatusByokResumo,
  StatusProjeto,
} from '../types/projeto.ts';
import '../assets/css/projetos.css';

function resumirStatusByok(lista: ConfiguracaoIaResponse[]): StatusByokResumo {
  const ativas = lista.filter((item) => item.ativo);
  if (ativas.length === 0) {
    return { conectado: false, descricao: 'Nenhum provedor BYOK configurado' };
  }
  const padrao = ativas.find((item) => item.padraoWorkspace) ?? ativas[0];
  const nome = MAPA_PROVEDORES_IA[padrao.provedor]?.nomeExibicao ?? padrao.provedor;
  return {
    conectado: true,
    descricao: `Provedor ativo: ${nome} (${padrao.modeloPadrao})`,
  };
}

/**
 * Pagina principal de Gestao de Projetos (PB-03): carregamento paralelo via Promise.all,
 * filtro por status (ATIVO/ARQUIVADO), busca textual, criacao/edicao e arquivamento logico.
 */
export default function ProjetosPage() {
  const { usuario, sair } = useSessao();
  const navigate = useNavigate();

  const [statusFiltro, setStatusFiltro] = useState<StatusProjeto>('ATIVO');
  const [termoBusca, setTermoBusca] = useState('');

  const [projetos, setProjetos] = useState<ProjetoResponse[]>([]);
  const [statusByok, setStatusByok] = useState<StatusByokResumo>({ conectado: false });
  const [carregando, setCarregando] = useState(true);
  const [erroLista, setErroLista] = useState<string | null>(null);

  const [modalAberto, setModalAberto] = useState(false);
  const [projetoEmEdicao, setProjetoEmEdicao] = useState<ProjetoResponse | null>(null);
  const [projetoParaArquivar, setProjetoParaArquivar] =
    useState<ProjetoResponse | null>(null);
  const [arquivando, setArquivando] = useState(false);

  // versaoCargaRef evita race condition ao alternar abas ATIVO/ARQUIVADO;
  // arquivandoRef atua como trava sincrona contra duplo clique antes do re-render de setArquivando(true).
  const versaoCargaRef = useRef(0);
  const arquivandoRef = useRef(false);

  // Degradacao graciosa: falhas nao-401 no indicador auxiliar de BYOK retornam null para nao
  // bloquear o carregamento principal dos projetos no Promise.all; 401 continua derrubando a sessao.
  const buscarStatusByokSeguro = useCallback(async (): Promise<StatusByokResumo | null> => {
    try {
      const lista = await listarConfiguracoesIa();
      return resumirStatusByok(Array.isArray(lista) ? lista : []);
    } catch (erro) {
      if (erro instanceof ErroApi && erro.status === 401) {
        throw erro;
      }
      return null;
    }
  }, []);

  const recarregarProjetos = useCallback(
    async (status: StatusProjeto, exibirCarregamento = false) => {
      const versaoAtual = ++versaoCargaRef.current;
      if (exibirCarregamento) {
        setCarregando(true);
      }
      setErroLista(null);

      try {
        const lista = await listarProjetos(status);
        if (versaoAtual !== versaoCargaRef.current) {
          return;
        }
        setProjetos(Array.isArray(lista) ? lista : []);
      } catch (erro) {
        if (versaoAtual !== versaoCargaRef.current) {
          return;
        }
        if (erro instanceof ErroApi && erro.status === 401) {
          sair();
          return;
        }
        setErroLista(
          obterMensagemErroProjeto(erro, 'Não foi possível carregar seus projetos.')
        );
      } finally {
        if (versaoAtual === versaoCargaRef.current) {
          setCarregando(false);
        }
      }
    },
    [sair]
  );

  useEffect(() => {
    let ativo = true;
    const versaoAtual = ++versaoCargaRef.current;

    async function inicializarDashboard() {
      setCarregando(true);
      setErroLista(null);

      try {
        const [listaProjetos, resumoByok] = await Promise.all([
          listarProjetos('ATIVO'),
          buscarStatusByokSeguro(),
        ]);

        if (!ativo || versaoAtual !== versaoCargaRef.current) {
          return;
        }

        setProjetos(Array.isArray(listaProjetos) ? listaProjetos : []);
        if (resumoByok) {
          setStatusByok(resumoByok);
        }
      } catch (erro) {
        if (!ativo || versaoAtual !== versaoCargaRef.current) {
          return;
        }
        if (erro instanceof ErroApi && erro.status === 401) {
          sair();
          return;
        }
        setErroLista(
          obterMensagemErroProjeto(erro, 'Não foi possível carregar seus projetos.')
        );
      } finally {
        if (ativo && versaoAtual === versaoCargaRef.current) {
          setCarregando(false);
        }
      }
    }

    void inicializarDashboard();
    return () => {
      ativo = false;
    };
  }, [buscarStatusByokSeguro, sair]);

  const projetosFiltrados = useMemo(() => {
    const termo = termoBusca.trim().toLowerCase();
    if (!termo) {
      return projetos;
    }
    return projetos.filter((projeto) => {
      return (
        projeto.nome.toLowerCase().includes(termo) ||
        (projeto.descricao ?? '').toLowerCase().includes(termo) ||
        (projeto.stackDeclarada ?? '').toLowerCase().includes(termo)
      );
    });
  }, [projetos, termoBusca]);

  function aoTrocarStatus(novoStatus: StatusProjeto) {
    if (novoStatus === statusFiltro) {
      return;
    }
    // Limpa a lista antes da requisicao para nao exibir cards do status anterior durante o carregamento.
    setProjetos([]);
    setStatusFiltro(novoStatus);
    void recarregarProjetos(novoStatus, true);
  }

  const fecharModal = useCallback(() => {
    setModalAberto(false);
    setProjetoEmEdicao(null);
  }, []);

  const cancelarArquivamento = useCallback(() => {
    setProjetoParaArquivar(null);
  }, []);

  function abrirModalNovo() {
    setProjetoEmEdicao(null);
    setModalAberto(true);
  }

  function abrirModalEdicao(projeto: ProjetoResponse) {
    setProjetoEmEdicao(projeto);
    setModalAberto(true);
  }

  async function aoSalvarModal() {
    fecharModal();
    if (statusFiltro !== 'ATIVO') {
      setProjetos([]);
      setStatusFiltro('ATIVO');
      await recarregarProjetos('ATIVO', true);
      return;
    }
    await recarregarProjetos(statusFiltro, false);
  }

  async function confirmarArquivamento() {
    if (!projetoParaArquivar || arquivandoRef.current) {
      return;
    }

    arquivandoRef.current = true;
    setArquivando(true);
    setErroLista(null);

    try {
      await arquivarProjeto(projetoParaArquivar.id);
      setProjetoParaArquivar(null);
      await recarregarProjetos(statusFiltro, false);
    } catch (erro) {
      if (erro instanceof ErroApi && erro.status === 401) {
        sair();
        return;
      }
      setProjetoParaArquivar(null);
      setErroLista(
        obterMensagemErroProjeto(
          erro,
          'Não foi possível arquivar o projeto selecionado.'
        )
      );
    } finally {
      arquivandoRef.current = false;
      setArquivando(false);
    }
  }

  return (
    <div className="layout-workspace">
      <SidebarWorkspace
        rotaAtiva="projetos"
        usuario={usuario}
        onSair={sair}
        statusByok={statusByok}
      />

      <div className="workspace-conteudo">
        <main className="projetos-main">
          <header className="projetos-cabecalho">
            <div className="projetos-cabecalho-principal">
              <div className="projetos-titulo-grupo">
                <h1 className="projetos-titulo">Meus Projetos</h1>

                <div
                  role="tablist"
                  aria-label="Filtro de projetos por status"
                  className="projetos-tablist"
                >
                  <button
                    type="button"
                    role="tab"
                    aria-selected={statusFiltro === 'ATIVO'}
                    className={`projetos-tab${
                      statusFiltro === 'ATIVO' ? ' projetos-tab-ativa' : ''
                    }`}
                    onClick={() => aoTrocarStatus('ATIVO')}
                  >
                    Ativos
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={statusFiltro === 'ARQUIVADO'}
                    className={`projetos-tab${
                      statusFiltro === 'ARQUIVADO' ? ' projetos-tab-ativa' : ''
                    }`}
                    onClick={() => aoTrocarStatus('ARQUIVADO')}
                  >
                    Arquivados
                  </button>
                </div>
              </div>

              <div className="projetos-acoes-cabecalho">
                <div className="projetos-busca-wrapper">
                  <svg
                    className="projetos-busca-icone"
                    width="15"
                    height="15"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                  >
                    <circle cx="11" cy="11" r="8" />
                    <path d="m21 21-4.3-4.3" />
                  </svg>
                  <input
                    type="search"
                    className="projetos-busca-input"
                    aria-label="Buscar projetos"
                    placeholder="Buscar projeto..."
                    value={termoBusca}
                    onChange={(evento) => setTermoBusca(evento.target.value)}
                  />
                  {termoBusca ? (
                    <button
                      type="button"
                      className="projetos-busca-limpar"
                      aria-label="Limpar busca"
                      onClick={() => setTermoBusca('')}
                    >
                      <svg
                        width="13"
                        height="13"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2"
                        strokeLinecap="round"
                        aria-hidden="true"
                      >
                        <path d="M18 6 6 18" />
                        <path d="m6 6 12 12" />
                      </svg>
                    </button>
                  ) : null}
                </div>

                <button
                  type="button"
                  className="projetos-btn-primario"
                  onClick={abrirModalNovo}
                >
                  <svg
                    width="16"
                    height="16"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2.2"
                    strokeLinecap="round"
                    aria-hidden="true"
                  >
                    <path d="M12 5v14M5 12h14" />
                  </svg>
                  <span>Novo Projeto</span>
                </button>
              </div>
            </div>
          </header>

          {erroLista ? (
            <div className="projetos-alerta projetos-alerta-erro" role="alert">
              <span>{erroLista}</span>
              <button
                type="button"
                className="projetos-btn-secundario"
                onClick={() =>
                  void recarregarProjetos(statusFiltro, projetos.length === 0)
                }
              >
                Tentar novamente
              </button>
            </div>
          ) : null}

          {carregando ? (
            <section className="projetos-estado-painel" aria-live="polite">
              <p className="projetos-estado-descricao">
                Carregando projetos do seu workspace...
              </p>
            </section>
          ) : projetos.length === 0 && !erroLista ? (
            <section className="projetos-estado-painel">
              <h2 className="projetos-estado-titulo">
                {statusFiltro === 'ATIVO'
                  ? 'Nenhum projeto ativo'
                  : 'Nenhum projeto arquivado'}
              </h2>
              <p className="projetos-estado-descricao">
                {statusFiltro === 'ATIVO'
                  ? 'Crie seu primeiro projeto para iniciar o Discovery. A release v1.0 - MVP é gerada automaticamente.'
                  : 'Projetos arquivados aparecerão aqui com todo o histórico preservado.'}
              </p>
              {statusFiltro === 'ATIVO' ? (
                <button
                  type="button"
                  className="projetos-btn-primario"
                  onClick={abrirModalNovo}
                >
                  Criar primeiro projeto
                </button>
              ) : null}
            </section>
          ) : projetosFiltrados.length === 0 && !erroLista ? (
            <section className="projetos-estado-painel">
              <h2 className="projetos-estado-titulo">
                Nenhum resultado para "{termoBusca.trim()}"
              </h2>
              <p className="projetos-estado-descricao">
                Tente buscar por outro nome, descrição ou tecnologia da stack.
              </p>
              <button
                type="button"
                className="projetos-btn-secundario"
                onClick={() => setTermoBusca('')}
              >
                Limpar busca
              </button>
            </section>
          ) : projetosFiltrados.length > 0 ? (
            <section aria-label="Lista de projetos" className="projetos-grid">
              {projetosFiltrados.map((projeto) => (
                <CartaoProjeto
                  key={projeto.id}
                  projeto={projeto}
                  onAbrir={(selecionado) =>
                    navigate(obterRotaInicialProjeto(selecionado.id))
                  }
                  onEditar={abrirModalEdicao}
                  onSolicitarArquivamento={setProjetoParaArquivar}
                />
              ))}
            </section>
          ) : null}
        </main>
      </div>

      {modalAberto ? (
        <ModalProjeto
          projetoEmEdicao={projetoEmEdicao}
          onFechar={fecharModal}
          onSalvo={aoSalvarModal}
          onSessaoExpirada={sair}
        />
      ) : null}

      {projetoParaArquivar ? (
        <ModalConfirmacaoArquivamento
          projeto={projetoParaArquivar}
          arquivando={arquivando}
          onCancelar={cancelarArquivamento}
          onConfirmar={() => void confirmarArquivamento()}
        />
      ) : null}
    </div>
  );
}
