import type { SeletorModoIaProps } from '../types/orquestracao-ia.ts';
import './seletor-modo-ia.css';

/**
 * Controle segmentado reutilizavel para alternar entre execucao via BYOK (API) e Modo Zero-API.
 */
export default function SeletorModoIa({
  modo,
  onChange,
  byokDisponivel,
  descricaoByok,
  desabilitado = false,
}: SeletorModoIaProps) {
  const byokAtivo = modo === 'BYOK_API';
  const zeroApiAtivo = modo === 'ZERO_API_MANUAL';
  const tooltipByok =
    descricaoByok ??
    (byokDisponivel === false
      ? 'Nenhuma chave BYOK ativa configurada. Configure em IA (BYOK) ou use o Modo Zero-API.'
      : 'Executar usando sua chave de API configurada');

  return (
    <div
      className="seletor-modo-ia"
      role="tablist"
      aria-label="Modo de execução da IA"
    >
      <button
        type="button"
        role="tab"
        aria-selected={byokAtivo}
        disabled={desabilitado}
        title={tooltipByok}
        className={`seletor-modo-ia-aba${byokAtivo ? ' seletor-modo-ia-aba-ativa' : ''}`}
        onClick={() => onChange('BYOK_API')}
      >
        {byokDisponivel !== undefined ? (
          <span
            className={`seletor-modo-ia-ponto${
              byokDisponivel ? ' seletor-modo-ia-ponto-ativo' : ''
            }`}
            aria-hidden="true"
          />
        ) : null}
        <span>BYOK (API)</span>
      </button>

      <button
        type="button"
        role="tab"
        aria-selected={zeroApiAtivo}
        disabled={desabilitado}
        title="Copiar prompt oficial e colar JSON gerado pela sua assinatura web"
        className={`seletor-modo-ia-aba${zeroApiAtivo ? ' seletor-modo-ia-aba-ativa' : ''}`}
        onClick={() => onChange('ZERO_API_MANUAL')}
      >
        <span>Modo Zero-API</span>
      </button>
    </div>
  );
}
