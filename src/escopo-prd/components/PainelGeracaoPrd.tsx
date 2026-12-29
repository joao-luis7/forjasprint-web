import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import type { SessaoDiscoveryResponse } from '../../discovery/types/discovery.ts';
import { montarContextoPromptZeroApi } from '../../discovery/services/validacao-discovery.ts';
import PainelModoZeroApi from '../../infrastructure/components/PainelModoZeroApi.tsx';
import SeletorModoIa from '../../infrastructure/components/SeletorModoIa.tsx';
import type { ModoExecucaoIa } from '../../infrastructure/types/orquestracao-ia.ts';

interface PainelGeracaoPrdProps {
  projetoId: number;
  sessaoAtiva: SessaoDiscoveryResponse | null;
  jaPossuiPrd: boolean;
  byokDisponivel: boolean;
  descricaoByok: string;
  gerando: boolean;
  desabilitado?: boolean;
  erroGeracao: string | null;
  onGerarByok: (sessaoDiscoveryId: number) => Promise<void>;
  onImportarZeroApi: (sessaoDiscoveryId: number, jsonBruto: string) => Promise<void>;
  onSessaoExpirada: () => void;
}

/**
 * Painel de geracao de Escopo/PRD (BYOK_API ou ZERO_API_MANUAL) a partir de uma sessao de Discovery ativa.
 */
export default function PainelGeracaoPrd({
  projetoId,
  sessaoAtiva,
  jaPossuiPrd,
  byokDisponivel,
  descricaoByok,
  gerando,
  desabilitado = false,
  erroGeracao,
  onGerarByok,
  onImportarZeroApi,
  onSessaoExpirada,
}: PainelGeracaoPrdProps) {
  const sessaoPronta =
    sessaoAtiva !== null &&
    sessaoAtiva.status === 'EM_ANDAMENTO' &&
    sessaoAtiva.totalTurnos >= 1;

  const modoInicial: ModoExecucaoIa =
    sessaoAtiva?.modoExecucao === 'ZERO_API_MANUAL' || !byokDisponivel
      ? 'ZERO_API_MANUAL'
      : 'BYOK_API';

  const [modoGeracao, setModoGeracao] = useState<ModoExecucaoIa>(modoInicial);

  const contextoPrompt = useMemo(
    () => (sessaoAtiva ? montarContextoPromptZeroApi(sessaoAtiva) : null),
    [sessaoAtiva]
  );

  if (!sessaoPronta || !sessaoAtiva) {
    if (jaPossuiPrd) {
      return null;
    }

    return (
      <section className="prd-estado-painel" aria-label="Nenhum Escopo/PRD gerado">
        <h2 className="prd-estado-titulo">Nenhum Escopo / PRD gerado ainda</h2>
        <p className="prd-estado-descricao">
          Conclua pelo menos 1 turno na entrevista de Discovery para gerar a primeira versão
          validada do Escopo / PRD deste projeto.
        </p>
        <Link to={`/projetos/${projetoId}/discovery`} className="prd-btn-primario">
          Ir para Discovery
        </Link>
      </section>
    );
  }

  return (
    <section
      className="prd-geracao-card"
      aria-label={jaPossuiPrd ? 'Gerar nova versão do Escopo/PRD' : 'Gerar Escopo/PRD'}
    >
      <div className="prd-geracao-cabecalho">
        <div className="prd-geracao-textos">
          <h2 className="prd-secao-titulo">
            {jaPossuiPrd
              ? 'Nova versão pronta para geração'
              : 'Gerar Escopo / PRD a partir do Discovery'}
          </h2>
          <p className="prd-geracao-subtitulo">
            Sessão ativa com{' '}
            <span className="codigo-mono">
              {sessaoAtiva.totalTurnos}{' '}
              {sessaoAtiva.totalTurnos === 1 ? 'turno' : 'turnos'}
            </span>{' '}
            e completude de{' '}
            <span className="codigo-mono">{sessaoAtiva.mapaCompletude.percentualGeral}%</span>.
            Ao gerar, a sessão de Discovery será concluída automaticamente.
          </p>
        </div>

        <SeletorModoIa
          modo={modoGeracao}
          onChange={setModoGeracao}
          byokDisponivel={byokDisponivel}
          descricaoByok={descricaoByok}
          desabilitado={gerando || desabilitado}
        />
      </div>

      {modoGeracao === 'BYOK_API' && erroGeracao ? (
        <div className="prd-alerta-erro" role="alert">
          {erroGeracao}
        </div>
      ) : null}

      {modoGeracao === 'BYOK_API' ? (
        <div className="prd-geracao-byok-rodape">
          {!byokDisponivel ? (
            <div className="prd-alerta-info" role="status">
              <span>
                Nenhuma chave BYOK ativa encontrada. Configure um provedor ou alterne para o{' '}
                <strong>Modo Zero-API</strong>.
              </span>
              <Link to="/configuracoes-ia" className="prd-link-inline">
                Configurar IA (BYOK)
              </Link>
            </div>
          ) : (
            <p className="prd-geracao-nota">
              O back-end valida o JSON contra o schema oficial com até 2 retentativas automáticas.
              Em caso de falha, seu histórico do Discovery permanece intacto.
            </p>
          )}

          <button
            type="button"
            className="prd-btn-primario"
            disabled={gerando || desabilitado || !byokDisponivel}
            onClick={() => void onGerarByok(sessaoAtiva.id)}
          >
            {gerando ? 'Gerando e validando PRD...' : 'Gerar Escopo / PRD com IA'}
          </button>
        </div>
      ) : (
        <PainelModoZeroApi
          key={`${projetoId}:ESCOPO_PRD:${sessaoAtiva.id}`}
          projetoId={projetoId}
          etapa="ESCOPO_PRD"
          sessaoDiscoveryId={sessaoAtiva.id}
          contextoAdicional={contextoPrompt}
          textoBotaoValidar="Validar e Gerar PRD"
          onJsonValidado={(jsonBruto) => onImportarZeroApi(sessaoAtiva.id, jsonBruto)}
          onSessaoExpirada={onSessaoExpirada}
        />
      )}
    </section>
  );
}
