import { useId } from 'react';
import {
  BLOCOS_COMPLETUDE_PRD,
  normalizarStatusBloco,
  obterRotuloStatusBloco,
} from '../services/validacao-discovery.ts';
import type { MapaCompletudeDiscovery } from '../types/discovery.ts';

interface PainelCompletudeDiscoveryProps {
  mapaCompletude: MapaCompletudeDiscovery;
  podeEncerrar: boolean;
  gerandoPrd?: boolean;
  erroGeracaoPrd?: string | null;
  onEncerrarEGerarPrd: () => void;
}

/**
 * Painel lateral de completude dos 5 blocos do PRD + CTA Encerrar e Gerar PRD.
 */
export default function PainelCompletudeDiscovery({
  mapaCompletude,
  podeEncerrar,
  gerandoPrd = false,
  erroGeracaoPrd = null,
  onEncerrarEGerarPrd,
}: PainelCompletudeDiscoveryProps) {
  const idNotaEncerrar = useId();
  const percentualBruto = Number.isFinite(mapaCompletude.percentualGeral)
    ? mapaCompletude.percentualGeral
    : 0;
  const percentual = Math.max(0, Math.min(100, Math.round(percentualBruto)));

  return (
    <aside className="discovery-completude-card" aria-label="Completude do escopo">
      <div className="discovery-completude-topo">
        <h2 className="discovery-completude-titulo">Completude do Escopo</h2>
        <span className="discovery-completude-percentual codigo-mono">{percentual}%</span>
      </div>

      <div
        className="discovery-progresso-trilha"
        role="progressbar"
        aria-label="Percentual geral de completude do escopo"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={percentual}
      >
        <div
          className="discovery-progresso-barra"
          style={{ width: `${percentual}%` }}
        />
      </div>

      <ul className="discovery-completude-lista">
        {BLOCOS_COMPLETUDE_PRD.map((bloco) => {
          const status = normalizarStatusBloco(mapaCompletude[bloco.chave]);
          const classeBadge =
            status === 'COMPLETO'
              ? 'discovery-badge-completo'
              : status === 'EM_ABERTO'
                ? 'discovery-badge-aberto'
                : 'discovery-badge-pendente';

          return (
            <li key={bloco.chave} className="discovery-completude-item">
              <span
                className={`discovery-completude-rotulo${
                  status === 'PENDENTE' ? ' discovery-completude-rotulo-pendente' : ''
                }`}
              >
                {bloco.rotulo}
              </span>
              <span className={`discovery-badge-status ${classeBadge}`}>
                {obterRotuloStatusBloco(status)}
              </span>
            </li>
          );
        })}
      </ul>

      <div className="discovery-completude-acoes">
        <button
          type="button"
          className="discovery-btn-primario discovery-btn-largura-total"
          disabled={!podeEncerrar || gerandoPrd}
          aria-describedby={idNotaEncerrar}
          onClick={onEncerrarEGerarPrd}
        >
          {gerandoPrd ? 'Gerando PRD...' : 'Encerrar e Gerar PRD'}
        </button>

        <p id={idNotaEncerrar} className="discovery-completude-nota">
          {podeEncerrar
            ? 'Lacunas abertas viram premissas explícitas no PRD.'
            : 'Conclua pelo menos 1 turno da entrevista para liberar o encerramento.'}
        </p>

        {erroGeracaoPrd ? (
          <div className="discovery-alerta discovery-alerta-erro" role="alert">
            {erroGeracaoPrd}
          </div>
        ) : null}
      </div>
    </aside>
  );
}
