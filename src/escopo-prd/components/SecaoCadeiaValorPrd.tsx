import { useId, useState } from 'react';
import { LIMITES_PRD, validarCadeiaValor } from '../services/validacao-escopo-prd.ts';

interface SecaoCadeiaValorPrdProps {
  problema: string;
  necessidade: string;
  visao: string;
  emEdicao: boolean;
  podeEditar: boolean;
  prdJaAprovado: boolean;
  salvando: boolean;
  erroServidor?: string | null;
  onIniciarEdicao: () => void;
  onCancelarEdicao: () => void;
  onSalvar: (dados: { problema: string; necessidade: string; visao: string }) => Promise<void>;
}

/**
 * Secao de Cadeia de Valor do PRD (Problema, Necessidade e Visao) com edicao inline.
 */
export default function SecaoCadeiaValorPrd({
  problema,
  necessidade,
  visao,
  emEdicao,
  podeEditar,
  prdJaAprovado,
  salvando,
  erroServidor = null,
  onIniciarEdicao,
  onCancelarEdicao,
  onSalvar,
}: SecaoCadeiaValorPrdProps) {
  const idProblema = useId();
  const idNecessidade = useId();
  const idVisao = useId();

  const [rascunhoProblema, setRascunhoProblema] = useState(problema);
  const [rascunhoNecessidade, setRascunhoNecessidade] = useState(necessidade);
  const [rascunhoVisao, setRascunhoVisao] = useState(visao);
  const [erroLocal, setErroLocal] = useState<string | null>(null);

  function abrirEdicao() {
    setRascunhoProblema(problema);
    setRascunhoNecessidade(necessidade);
    setRascunhoVisao(visao);
    setErroLocal(null);
    onIniciarEdicao();
  }

  async function salvarSecao() {
    const erro = validarCadeiaValor(rascunhoProblema, rascunhoNecessidade, rascunhoVisao);
    if (erro) {
      setErroLocal(erro);
      return;
    }
    setErroLocal(null);
    await onSalvar({
      problema: rascunhoProblema.trim(),
      necessidade: rascunhoNecessidade.trim(),
      visao: rascunhoVisao.trim(),
    });
  }

  return (
    <section className="prd-secao-card" aria-label="Cadeia de Valor">
      <div className="prd-secao-cabecalho">
        <div>
          <h2 className="prd-secao-titulo">Cadeia de Valor</h2>
          <p className="prd-secao-subtitulo">Problema central, necessidade e visão do produto</p>
        </div>

        {podeEditar && !emEdicao ? (
          <button type="button" className="prd-btn-secundario" onClick={abrirEdicao}>
            Editar
          </button>
        ) : null}
      </div>

      {emEdicao ? (
        <div className="prd-editor-bloco">
          {prdJaAprovado ? (
            <p className="prd-nota-reaprovacao">
              Salvar alterações retornará o status do PRD para pendente de aprovação.
            </p>
          ) : null}

          <div className="prd-campo">
            <label htmlFor={idProblema} className="prd-label">
              Problema
            </label>
            <textarea
              id={idProblema}
              rows={3}
              maxLength={LIMITES_PRD.textoCadeiaValor}
              disabled={salvando}
              value={rascunhoProblema}
              onChange={(evento) => setRascunhoProblema(evento.target.value)}
              className="prd-textarea"
            />
          </div>

          <div className="prd-campo">
            <label htmlFor={idNecessidade} className="prd-label">
              Necessidade
            </label>
            <textarea
              id={idNecessidade}
              rows={3}
              maxLength={LIMITES_PRD.textoCadeiaValor}
              disabled={salvando}
              value={rascunhoNecessidade}
              onChange={(evento) => setRascunhoNecessidade(evento.target.value)}
              className="prd-textarea"
            />
          </div>

          <div className="prd-campo">
            <label htmlFor={idVisao} className="prd-label">
              Visão do Produto
            </label>
            <textarea
              id={idVisao}
              rows={3}
              maxLength={LIMITES_PRD.textoCadeiaValor}
              disabled={salvando}
              value={rascunhoVisao}
              onChange={(evento) => setRascunhoVisao(evento.target.value)}
              className="prd-textarea"
            />
          </div>

          {erroLocal || erroServidor ? (
            <div className="prd-alerta-erro" role="alert">
              {erroLocal ?? erroServidor}
            </div>
          ) : null}

          <div className="prd-editor-acoes">
            <button
              type="button"
              className="prd-btn-secundario"
              disabled={salvando}
              onClick={onCancelarEdicao}
            >
              Cancelar
            </button>
            <button
              type="button"
              className="prd-btn-primario"
              disabled={salvando}
              onClick={() => void salvarSecao()}
            >
              {salvando ? 'Salvando...' : 'Salvar Alterações'}
            </button>
          </div>
        </div>
      ) : (
        <dl className="prd-cadeia-lista">
          <div className="prd-cadeia-item">
            <dt className="prd-cadeia-rotulo">Problema</dt>
            <dd className="prd-cadeia-texto">{problema}</dd>
          </div>
          <div className="prd-cadeia-item">
            <dt className="prd-cadeia-rotulo">Necessidade</dt>
            <dd className="prd-cadeia-texto">{necessidade}</dd>
          </div>
          <div className="prd-cadeia-item">
            <dt className="prd-cadeia-rotulo">Visão do Produto</dt>
            <dd className="prd-cadeia-texto">{visao}</dd>
          </div>
        </dl>
      )}
    </section>
  );
}
