import { useCallback, useEffect, useRef, useState } from 'react';
import { useSessao } from '../../autenticacao/services/contexto-sessao.ts';
import { ErroApi } from '../../infrastructure/api/cliente-http.ts';
import SidebarWorkspace from '../../infrastructure/components/SidebarWorkspace.tsx';
import CartaoProvedorIa from '../components/CartaoProvedorIa.tsx';
import ModalConfirmacaoInativacao from '../components/ModalConfirmacaoInativacao.tsx';
import ModalProvedorIa from '../components/ModalProvedorIa.tsx';
import {
  definirConfiguracaoIaPadrao,
  inativarConfiguracaoIa,
  listarConfiguracoesIa,
  testarConfiguracaoIa,
} from '../services/servico-configuracao-ia.ts';
import { obterMensagemErroConfiguracaoIa } from '../services/validacao-configuracao-ia.ts';
import type {
  ConfiguracaoIaResponse,
  ResultadoTesteCard,
} from '../types/configuracao-ia.ts';
import '../assets/css/configuracao-ia.css';

/**
 * Pagina principal do Cofre BYOK (PB-02): listagem, cadastro, rotacao, padrao, teste e soft delete.
 */
export default function ConfiguracoesIaPage() {
  const { usuario, sair } = useSessao();

  const [configuracoes, setConfiguracoes] = useState<ConfiguracaoIaResponse[]>([]);
  const [carregando, setCarregando] = useState(true);
  const [erroLista, setErroLista] = useState<string | null>(null);

  const [modalAberto, setModalAberto] = useState(false);
  const [configuracaoEmEdicao, setConfiguracaoEmEdicao] =
    useState<ConfiguracaoIaResponse | null>(null);
  const [configuracaoParaInativar, setConfiguracaoParaInativar] =
    useState<ConfiguracaoIaResponse | null>(null);

  const [testandoIds, setTestandoIds] = useState<Record<number, boolean>>({});
  const [resultadosTeste, setResultadosTeste] = useState<Record<number, ResultadoTesteCard>>({});
  const [definindoPadraoId, setDefinindoPadraoId] = useState<number | null>(null);
  const [inativando, setInativando] = useState(false);

  // versaoCargaRef descarta respostas fora de ordem em recargas concorrentes;
  // idsInativadosRef impede que um teste de conexao em andamento reintroduza badge de um provedor ja inativado.
  const versaoCargaRef = useRef(0);
  const idsInativadosRef = useRef<Set<number>>(new Set());

  const recarregarConfiguracoes = useCallback(
    async (exibirCarregamento = false) => {
      const versaoAtual = ++versaoCargaRef.current;
      if (exibirCarregamento) {
        setCarregando(true);
      }
      setErroLista(null);

      try {
        const lista = await listarConfiguracoesIa();
        if (versaoAtual !== versaoCargaRef.current) {
          return;
        }
        setConfiguracoes(Array.isArray(lista) ? lista : []);
      } catch (erro) {
        if (versaoAtual !== versaoCargaRef.current) {
          return;
        }
        if (erro instanceof ErroApi && erro.status === 401) {
          sair();
          return;
        }
        setErroLista(
          obterMensagemErroConfiguracaoIa(
            erro,
            'Não foi possível carregar suas configurações de IA.'
          )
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

    async function inicializar() {
      try {
        const lista = await listarConfiguracoesIa();
        if (ativo && versaoAtual === versaoCargaRef.current) {
          setConfiguracoes(Array.isArray(lista) ? lista : []);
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
          obterMensagemErroConfiguracaoIa(
            erro,
            'Não foi possível carregar suas configurações de IA.'
          )
        );
      } finally {
        if (ativo && versaoAtual === versaoCargaRef.current) {
          setCarregando(false);
        }
      }
    }

    void inicializar();
    return () => {
      ativo = false;
    };
  }, [sair]);

  const fecharModal = useCallback(() => {
    setModalAberto(false);
    setConfiguracaoEmEdicao(null);
  }, []);

  const cancelarInativacao = useCallback(() => {
    setConfiguracaoParaInativar(null);
  }, []);

  function abrirModalNovo() {
    setConfiguracaoEmEdicao(null);
    setModalAberto(true);
  }

  function abrirModalEdicao(configuracao: ConfiguracaoIaResponse) {
    setConfiguracaoEmEdicao(configuracao);
    setModalAberto(true);
  }

  async function aoSalvarModal(idEditado?: number) {
    fecharModal();
    if (idEditado !== undefined) {
      // Remove status stale de teste quando chave/modelo/URL do provedor e alterado.
      setResultadosTeste((anterior) => {
        const proximo = { ...anterior };
        delete proximo[idEditado];
        return proximo;
      });
    }
    await recarregarConfiguracoes(false);
  }

  async function aoTestar(id: number) {
    setTestandoIds((anterior) => ({ ...anterior, [id]: true }));
    setErroLista(null);

    try {
      const resultado = await testarConfiguracaoIa(id);
      if (idsInativadosRef.current.has(id)) {
        return;
      }
      setResultadosTeste((anterior) => ({
        ...anterior,
        [id]: {
          status: resultado.sucesso ? 'sucesso' : 'erro',
          latenciaMs: resultado.latenciaMs,
          mensagem: resultado.mensagem || 'Conexão validada com sucesso.',
        },
      }));
    } catch (erro) {
      if (idsInativadosRef.current.has(id)) {
        return;
      }
      if (erro instanceof ErroApi && erro.status === 401) {
        sair();
        return;
      }

      setResultadosTeste((anterior) => ({
        ...anterior,
        [id]: {
          status: 'erro',
          mensagem: obterMensagemErroConfiguracaoIa(
            erro,
            'Falha ao testar conexão com o provedor.'
          ),
        },
      }));
    } finally {
      setTestandoIds((anterior) => {
        if (idsInativadosRef.current.has(id)) {
          const proximo = { ...anterior };
          delete proximo[id];
          return proximo;
        }
        return { ...anterior, [id]: false };
      });
    }
  }

  async function aoDefinirPadrao(id: number) {
    setDefinindoPadraoId(id);
    setErroLista(null);

    try {
      await definirConfiguracaoIaPadrao(id);
      await recarregarConfiguracoes(false);
    } catch (erro) {
      if (erro instanceof ErroApi && erro.status === 401) {
        sair();
        return;
      }
      setErroLista(
        obterMensagemErroConfiguracaoIa(
          erro,
          'Não foi possível definir o provedor padrão.'
        )
      );
    } finally {
      setDefinindoPadraoId(null);
    }
  }

  async function confirmarInativacao() {
    if (!configuracaoParaInativar) {
      return;
    }

    setInativando(true);
    setErroLista(null);

    try {
      const id = configuracaoParaInativar.id;
      await inativarConfiguracaoIa(id);
      idsInativadosRef.current.add(id);
      setConfiguracaoParaInativar(null);
      setResultadosTeste((anterior) => {
        const proximo = { ...anterior };
        delete proximo[id];
        return proximo;
      });
      await recarregarConfiguracoes(false);
    } catch (erro) {
      if (erro instanceof ErroApi && erro.status === 401) {
        sair();
        return;
      }
      setConfiguracaoParaInativar(null);
      setErroLista(
        obterMensagemErroConfiguracaoIa(
          erro,
          'Não foi possível inativar o provedor selecionado.'
        )
      );
    } finally {
      setInativando(false);
    }
  }

  return (
    <div className="layout-workspace">
      <SidebarWorkspace rotaAtiva="configuracoes-ia" usuario={usuario} onSair={sair} />

      <div className="workspace-conteudo">
        <main className="byok-main">
          <header className="byok-cabecalho">
            <div className="byok-cabecalho-linha">
              <div className="byok-titulo-grupo">
                <h1 className="byok-titulo">Configurações de IA</h1>
                <span className="byok-badge-cripto">AES-256-GCM</span>
              </div>

              <button
                type="button"
                className="byok-btn-primario"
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
                <span>Adicionar Provedor</span>
              </button>
            </div>

            <p className="byok-subtitulo">
              Suas chaves são criptografadas em repouso. Você também pode usar o Modo Zero-API sem
              cadastrar chave.
            </p>
          </header>

          {erroLista ? (
            <div className="byok-alerta byok-alerta-erro" role="alert">
              <span>{erroLista}</span>
              <button
                type="button"
                className="byok-btn-secundario"
                onClick={() => void recarregarConfiguracoes(configuracoes.length === 0)}
              >
                Tentar novamente
              </button>
            </div>
          ) : null}

          {carregando ? (
            <section className="byok-estado-painel" aria-live="polite">
              <p className="byok-estado-descricao">Carregando provedores de IA do cofre...</p>
            </section>
          ) : configuracoes.length === 0 && !erroLista ? (
            <section className="byok-estado-painel">
              <h2 className="byok-estado-titulo">Nenhum provedor cadastrado</h2>
              <p className="byok-estado-descricao">
                Adicione sua chave da OpenAI, Gemini, Anthropic ou um servidor Ollama local para
                executar o Discovery e a geração de sprints com IA.
              </p>
              <button
                type="button"
                className="byok-btn-primario"
                onClick={abrirModalNovo}
              >
                Adicionar primeiro provedor
              </button>
            </section>
          ) : configuracoes.length > 0 ? (
            <section aria-label="Provedores de IA configurados" className="byok-lista">
              {configuracoes.map((configuracao) => (
                <CartaoProvedorIa
                  key={configuracao.id}
                  configuracao={configuracao}
                  testando={Boolean(testandoIds[configuracao.id])}
                  definindoPadrao={definindoPadraoId === configuracao.id}
                  resultadoTeste={resultadosTeste[configuracao.id]}
                  onTestar={(id) => void aoTestar(id)}
                  onDefinirPadrao={(id) => void aoDefinirPadrao(id)}
                  onEditar={abrirModalEdicao}
                  onSolicitarInativacao={setConfiguracaoParaInativar}
                />
              ))}
            </section>
          ) : null}
        </main>
      </div>

      {modalAberto ? (
        <ModalProvedorIa
          configuracaoEmEdicao={configuracaoEmEdicao}
          onFechar={fecharModal}
          onSalvo={aoSalvarModal}
          onSessaoExpirada={sair}
        />
      ) : null}

      {configuracaoParaInativar ? (
        <ModalConfirmacaoInativacao
          configuracao={configuracaoParaInativar}
          inativando={inativando}
          onCancelar={cancelarInativacao}
          onConfirmar={() => void confirmarInativacao()}
        />
      ) : null}
    </div>
  );
}
