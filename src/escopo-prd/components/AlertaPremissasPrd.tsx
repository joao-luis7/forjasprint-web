interface AlertaPremissasPrdProps {
  premissas: string[];
  podeEditar: boolean;
  onRevisarPremissas: () => void;
}

/**
 * Alerta discreto exibido no topo do PRD quando ha premissas em aberto herdadas do Discovery.
 */
export default function AlertaPremissasPrd({
  premissas,
  podeEditar,
  onRevisarPremissas,
}: AlertaPremissasPrdProps) {
  if (premissas.length === 0) {
    return null;
  }

  const total = premissas.length;
  const titulo =
    total === 1
      ? '1 premissa em aberto pendente de revisão humana'
      : `${total} premissas em aberto pendentes de revisão humana`;

  return (
    <div className="prd-alerta-premissas" role="status">
      <div className="prd-alerta-premissas-texto">
        <p className="prd-alerta-premissas-titulo">{titulo}</p>
        <p className="prd-alerta-premissas-descricao">
          O Discovery foi encerrado com pontos em aberto. Revise ou edite as premissas antes de
          aprovar o PRD para o Backlog Macro.
        </p>
      </div>

      {podeEditar ? (
        <button
          type="button"
          className="prd-btn-secundario"
          onClick={onRevisarPremissas}
        >
          Revisar Premissas
        </button>
      ) : null}
    </div>
  );
}
