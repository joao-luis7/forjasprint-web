import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import PainelModoZeroApi from '../../infrastructure/components/PainelModoZeroApi.tsx';
import SeletorModoIa from '../../infrastructure/components/SeletorModoIa.tsx';
import type { ModoExecucaoIa } from '../../infrastructure/types/orquestracao-ia.ts';
import { montarContextoPrdZeroApi } from '../services/validacao-backlog.ts';
import type { ResumoPrdAprovadoBacklog } from '../types/backlog.ts';

interface PainelGeracaoBacklogProps {
  projetoId: number;
  prdAprovado: ResumoPrdAprovadoBacklog | null;
  jaPossuiBacklog: boolean;
  byokDisponivel: boolean;
  descricaoByok: string;
  gerando: boolean;
  erroGeracao: string | null;
  onGerarByok: (escopoPrdId: number) => Promise<void>;
  onImportarZeroApi: (escopoPrdId: number, jsonBruto: string) => Promise<void>;
  onCancelarRegeracao?: () => void;
  onSessaoExpirada: () => void;
}

/**
 * Painel de geracao do Backlog Macro (BYOK_API ou ZERO_API_MANUAL) condicionado a PRD aprovado.
 */
export default function PainelGeracaoBacklog({
  projetoId,
  prdAprovado,
  jaPossuiBacklog,
  byokDisponivel,
  descricaoByok,
  gerando,
  erroGeracao,
  onGerarByok,
  onImportarZeroApi,
  onCancelarRegeracao,
  onSessaoExpirada,
}: PainelGeracaoBacklogProps) {
  const [modoGeracao, setModoGeracao] = useState<ModoExecucaoIa>(
    byokDisponivel ? 'BYOK_API' : 'ZERO_API_MANUAL'
  );

  const contextoPrdZeroApi = useMemo(
    () => montarContextoPrdZeroApi(prdAprovado),
    [prdAprovado]
  );

  if (!prdAprovado) {
    return (
      <section className="backlog-estado-painel" aria-label="Pré-requisito de PRD aprovado">
        <h2 className="backlog-estado-titulo">Aprove o Escopo / PRD antes de gerar o Backlog</h2>
        <p className="backlog-estado-descricao">
          O Backlog Macro nasce estruturado a partir de uma versão aprovada do Escopo / PRD.
          Revise e aprove o documento do projeto para liberar a geração de Épicos e Histórias
          INVEST + BDD.
        </p>
        <Link to={`/projetos/${projetoId}/escopo-prd`} className="backlog-btn-primario">
          Ir para Escopo / PRD
        </Link>
      </section>
    );
  }

  return (
    <section
      className="backlog-geracao-card"
      aria-label={jaPossuiBacklog ? 'Regerar Backlog Macro' : 'Gerar Backlog Macro'}
    >
      <div className="backlog-geracao-cabecalho">
        <div className="backlog-geracao-textos">
          <h2 className="backlog-secao-titulo">
            {jaPossuiBacklog
              ? 'Regerar Backlog Macro'
              : 'Gerar Backlog Macro a partir do PRD aprovado'}
          </h2>
          <p className="backlog-geracao-subtitulo">
            Baseado no{' '}
            <span className="codigo-mono">Escopo / PRD v{prdAprovado.versao}</span>. Todas as
            histórias geradas nascem em revisão até sua aprovação explícita.
          </p>
        </div>

        <div className="backlog-geracao-controles">
          <SeletorModoIa
            modo={modoGeracao}
            onChange={setModoGeracao}
            byokDisponivel={byokDisponivel}
            descricaoByok={descricaoByok}
            desabilitado={gerando}
          />
          {jaPossuiBacklog && onCancelarRegeracao ? (
            <button
              type="button"
              className="backlog-btn-secundario"
              disabled={gerando}
              onClick={onCancelarRegeracao}
            >
              Cancelar
            </button>
          ) : null}
        </div>
      </div>

      {modoGeracao === 'BYOK_API' && erroGeracao ? (
        <div className="backlog-alerta-erro" role="alert">
          {erroGeracao}
        </div>
      ) : null}

      {modoGeracao === 'BYOK_API' ? (
        <div className="backlog-geracao-byok-rodape">
          {!byokDisponivel ? (
            <div className="backlog-alerta-info" role="status">
              <span>
                Nenhuma chave BYOK ativa encontrada. Configure um provedor ou alterne para o{' '}
                <strong>Modo Zero-API</strong>.
              </span>
              <Link to="/configuracoes-ia" className="backlog-link-inline">
                Configurar IA (BYOK)
              </Link>
            </div>
          ) : (
            <p className="backlog-geracao-nota">
              O back-end valida o JSON contra o schema oficial de Backlog Macro com até 2
              retentativas automáticas antes de salvar.
            </p>
          )}

          <button
            type="button"
            className="backlog-btn-primario"
            disabled={gerando || !byokDisponivel}
            onClick={() => void onGerarByok(prdAprovado.id)}
          >
            {gerando ? 'Gerando e validando Backlog...' : 'Gerar Backlog Macro com IA'}
          </button>
        </div>
      ) : (
        <PainelModoZeroApi
          key={`${projetoId}:BACKLOG_MACRO:${prdAprovado.id}`}
          projetoId={projetoId}
          etapa="BACKLOG_MACRO"
          contextoAdicional={contextoPrdZeroApi}
          textoBotaoValidar="Validar e Gerar Backlog"
          onJsonValidado={(jsonBruto) => onImportarZeroApi(prdAprovado.id, jsonBruto)}
          onSessaoExpirada={onSessaoExpirada}
        />
      )}
    </section>
  );
}
