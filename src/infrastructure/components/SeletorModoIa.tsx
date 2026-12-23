import { useRef } from 'react';
import type { KeyboardEvent } from 'react';
import type { ModoExecucaoIa, SeletorModoIaProps } from '../types/orquestracao-ia.ts';
import './seletor-modo-ia.css';

/**
 * Controle segmentado acessivel (role="radiogroup") para alternar entre BYOK (API) e Modo Zero-API.
 */
export default function SeletorModoIa({
  modo,
  onChange,
  byokDisponivel,
  descricaoByok,
  desabilitado = false,
}: SeletorModoIaProps) {
  const refByok = useRef<HTMLButtonElement | null>(null);
  const refZeroApi = useRef<HTMLButtonElement | null>(null);

  const byokAtivo = modo === 'BYOK_API';
  const zeroApiAtivo = modo === 'ZERO_API_MANUAL';

  const statusByokAcessivel =
    byokDisponivel === undefined
      ? ''
      : byokDisponivel
        ? ' — chave BYOK ativa'
        : ' — nenhuma chave BYOK configurada';

  const tooltipByok =
    descricaoByok ??
    (byokDisponivel === false
      ? 'Nenhuma chave BYOK ativa configurada. Configure em IA (BYOK) ou use o Modo Zero-API.'
      : 'Executar usando sua chave de API configurada');

  function selecionarModoComFoco(novoModo: ModoExecucaoIa): void {
    if (desabilitado) {
      return;
    }
    onChange(novoModo);
    if (novoModo === 'BYOK_API') {
      refByok.current?.focus();
    } else {
      refZeroApi.current?.focus();
    }
  }

  function tratarTeclado(evento: KeyboardEvent<HTMLDivElement>): void {
    if (desabilitado) {
      return;
    }

    if (
      evento.key === 'ArrowLeft' ||
      evento.key === 'ArrowRight' ||
      evento.key === 'ArrowUp' ||
      evento.key === 'ArrowDown'
    ) {
      evento.preventDefault();
      selecionarModoComFoco(byokAtivo ? 'ZERO_API_MANUAL' : 'BYOK_API');
    } else if (evento.key === 'Home') {
      evento.preventDefault();
      selecionarModoComFoco('BYOK_API');
    } else if (evento.key === 'End') {
      evento.preventDefault();
      selecionarModoComFoco('ZERO_API_MANUAL');
    }
  }

  return (
    <div
      className="seletor-modo-ia"
      role="radiogroup"
      aria-label="Modo de execução da IA"
      onKeyDown={tratarTeclado}
    >
      <button
        ref={refByok}
        type="button"
        role="radio"
        aria-checked={byokAtivo}
        tabIndex={byokAtivo ? 0 : -1}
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
        {statusByokAcessivel ? (
          <span className="seletor-modo-ia-sr-only">{statusByokAcessivel}</span>
        ) : null}
      </button>

      <button
        ref={refZeroApi}
        type="button"
        role="radio"
        aria-checked={zeroApiAtivo}
        tabIndex={zeroApiAtivo ? 0 : -1}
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
