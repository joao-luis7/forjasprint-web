import { useState } from 'react';
import {
  LIMITES_PRD,
  validarListaTextoOpcional,
  validarPersonas,
  validarRegrasNegocio,
  validarRequisitosFuncionais,
  validarRequisitosNaoFuncionais,
} from '../services/validacao-escopo-prd.ts';
import type {
  ConteudoEstruturadoPrd,
  PersonaPrd,
  RegraNegocioPrd,
  RequisitoFuncionalPrd,
  RequisitoNaoFuncionalPrd,
  SecaoEditavelPrd,
} from '../types/escopo-prd.ts';

interface SecaoListasEstruturadasPrdProps {
  conteudo: ConteudoEstruturadoPrd;
  secaoEmEdicao: SecaoEditavelPrd | null;
  podeEditar: boolean;
  prdJaAprovado: boolean;
  salvando: boolean;
  erroServidor?: string | null;
  onIniciarEdicao: (secao: SecaoEditavelPrd) => void;
  onCancelarEdicao: () => void;
  onSalvarConteudo: (proximoConteudo: ConteudoEstruturadoPrd) => Promise<void>;
}

/**
 * Renderiza e permite edicao inline por secao das 6 listas estruturadas do PRD:
 * Personas, RF, RNF, Regras de Negocio, Fora do Escopo (MVP) e Premissas em Aberto.
 */
export default function SecaoListasEstruturadasPrd({
  conteudo,
  secaoEmEdicao,
  podeEditar,
  prdJaAprovado,
  salvando,
  erroServidor = null,
  onIniciarEdicao,
  onCancelarEdicao,
  onSalvarConteudo,
}: SecaoListasEstruturadasPrdProps) {
  const [personasEdit, setPersonasEdit] = useState<PersonaPrd[]>([]);
  const [rfsEdit, setRfsEdit] = useState<RequisitoFuncionalPrd[]>([]);
  const [rnfsEdit, setRnfsEdit] = useState<RequisitoNaoFuncionalPrd[]>([]);
  const [rnsEdit, setRnsEdit] = useState<RegraNegocioPrd[]>([]);
  const [foraEscopoEdit, setForaEscopoEdit] = useState<string[]>([]);
  const [premissasEdit, setPremissasEdit] = useState<string[]>([]);
  const [erroLocal, setErroLocal] = useState<string | null>(null);
  const [secaoHidratada, setSecaoHidratada] = useState<SecaoEditavelPrd | null>(null);

  // Hidrata o rascunho ao entrar em edicao de qualquer secao (inclusive via "Revisar Premissas").
  if (secaoEmEdicao !== secaoHidratada) {
    setSecaoHidratada(secaoEmEdicao);
    setErroLocal(null);
    switch (secaoEmEdicao) {
      case 'personas':
        setPersonasEdit(conteudo.personas.map((item) => ({ ...item })));
        break;
      case 'requisitosFuncionais':
        setRfsEdit(conteudo.requisitosFuncionais.map((item) => ({ ...item })));
        break;
      case 'requisitosNaoFuncionais':
        setRnfsEdit(conteudo.requisitosNaoFuncionais.map((item) => ({ ...item })));
        break;
      case 'regrasNegocio':
        setRnsEdit(conteudo.regrasNegocio.map((item) => ({ ...item })));
        break;
      case 'foraDoEscopoMvp':
        setForaEscopoEdit([...conteudo.foraDoEscopoMvp]);
        break;
      case 'premissasEmAberto':
        setPremissasEdit([...conteudo.premissasEmAberto]);
        break;
      default:
        break;
    }
  }

  function iniciarSecao(secao: Exclude<SecaoEditavelPrd, 'cadeiaValor'>) {
    onIniciarEdicao(secao);
  }

  async function salvarPersonas() {
    const erro = validarPersonas(personasEdit);
    if (erro) {
      setErroLocal(erro);
      return;
    }
    setErroLocal(null);
    await onSalvarConteudo({
      ...conteudo,
      personas: personasEdit.map((p) => ({
        nome: p.nome.trim(),
        dorPrincipal: p.dorPrincipal.trim(),
      })),
    });
  }

  async function salvarRfs() {
    const erro = validarRequisitosFuncionais(rfsEdit);
    if (erro) {
      setErroLocal(erro);
      return;
    }
    setErroLocal(null);
    await onSalvarConteudo({
      ...conteudo,
      requisitosFuncionais: rfsEdit.map((rf) => ({
        codigo: rf.codigo.trim(),
        descricao: rf.descricao.trim(),
        faixa: rf.faixa.trim(),
      })),
    });
  }

  async function salvarRnfs() {
    const erro = validarRequisitosNaoFuncionais(rnfsEdit);
    if (erro) {
      setErroLocal(erro);
      return;
    }
    setErroLocal(null);
    await onSalvarConteudo({
      ...conteudo,
      requisitosNaoFuncionais: rnfsEdit.map((rnf) => ({
        codigo: rnf.codigo.trim(),
        categoria: rnf.categoria.trim(),
        metrica: rnf.metrica.trim(),
      })),
    });
  }

  async function salvarRns() {
    const erro = validarRegrasNegocio(rnsEdit);
    if (erro) {
      setErroLocal(erro);
      return;
    }
    setErroLocal(null);
    await onSalvarConteudo({
      ...conteudo,
      regrasNegocio: rnsEdit.map((rn) => ({
        codigo: rn.codigo.trim(),
        descricao: rn.descricao.trim(),
      })),
    });
  }

  async function salvarForaEscopo() {
    const erro = validarListaTextoOpcional(
      foraEscopoEdit,
      'Fora do Escopo (MVP)',
      LIMITES_PRD.itemForaEscopo
    );
    if (erro) {
      setErroLocal(erro);
      return;
    }
    setErroLocal(null);
    await onSalvarConteudo({
      ...conteudo,
      foraDoEscopoMvp: foraEscopoEdit.map((item) => item.trim()),
    });
  }

  async function salvarPremissas() {
    const erro = validarListaTextoOpcional(
      premissasEdit,
      'Premissas em Aberto',
      LIMITES_PRD.itemPremissa
    );
    if (erro) {
      setErroLocal(erro);
      return;
    }
    setErroLocal(null);
    await onSalvarConteudo({
      ...conteudo,
      premissasEmAberto: premissasEdit.map((item) => item.trim()),
    });
  }

  function renderizarRodapeEditor(onSalvar: () => Promise<void>) {
    const mensagemErro = erroLocal ?? erroServidor;
    return (
      <>
        {mensagemErro ? (
          <div className="prd-alerta-erro" role="alert">
            {mensagemErro}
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
            onClick={() => void onSalvar()}
          >
            {salvando ? 'Salvando...' : 'Salvar Alterações'}
          </button>
        </div>
      </>
    );
  }

  function renderizarNotaReaprovacao() {
    if (!prdJaAprovado) {
      return null;
    }
    return (
      <p className="prd-nota-reaprovacao">
        Salvar alterações retornará o status do PRD para pendente de aprovação.
      </p>
    );
  }

  const podeAbrirOutraSecao = podeEditar && secaoEmEdicao === null;

  return (
    <>
      {/* 1. Personas */}
      <section className="prd-secao-card" aria-label="Personas">
        <div className="prd-secao-cabecalho">
          <div>
            <h2 className="prd-secao-titulo">
              Personas{' '}
              <span className="prd-contagem codigo-mono">{conteudo.personas.length}</span>
            </h2>
            <p className="prd-secao-subtitulo">Perfis atendidos e dores principais</p>
          </div>
          {podeAbrirOutraSecao ? (
            <button
              type="button"
              className="prd-btn-secundario"
              onClick={() => iniciarSecao('personas')}
            >
              Editar
            </button>
          ) : null}
        </div>

        {secaoEmEdicao === 'personas' ? (
          <div className="prd-editor-bloco">
            {renderizarNotaReaprovacao()}
            {personasEdit.map((persona, indice) => (
              <div key={indice} className="prd-editor-item-linha">
                <div className="prd-editor-campos-grade prd-editor-campos-persona">
                  <input
                    type="text"
                    aria-label={`Nome da persona ${indice + 1}`}
                    placeholder="Nome da persona"
                    maxLength={LIMITES_PRD.nomePersona}
                    disabled={salvando}
                    value={persona.nome}
                    onChange={(evento) =>
                      setPersonasEdit((lista) =>
                        lista.map((item, i) =>
                          i === indice ? { ...item, nome: evento.target.value } : item
                        )
                      )
                    }
                    className="prd-input"
                  />
                  <textarea
                    rows={2}
                    aria-label={`Dor principal da persona ${indice + 1}`}
                    placeholder="Dor principal"
                    maxLength={LIMITES_PRD.dorPersona}
                    disabled={salvando}
                    value={persona.dorPrincipal}
                    onChange={(evento) =>
                      setPersonasEdit((lista) =>
                        lista.map((item, i) =>
                          i === indice ? { ...item, dorPrincipal: evento.target.value } : item
                        )
                      )
                    }
                    className="prd-textarea"
                  />
                </div>
                <button
                  type="button"
                  className="prd-btn-remover"
                  aria-label={`Remover persona ${indice + 1}`}
                  disabled={salvando || personasEdit.length <= 1}
                  onClick={() =>
                    setPersonasEdit((lista) => lista.filter((_, i) => i !== indice))
                  }
                >
                  Remover
                </button>
              </div>
            ))}

            <button
              type="button"
              className="prd-btn-adicionar"
              disabled={salvando || personasEdit.length >= LIMITES_PRD.maxPersonas}
              onClick={() =>
                setPersonasEdit((lista) => [...lista, { nome: '', dorPrincipal: '' }])
              }
            >
              + Adicionar Persona
            </button>

            {renderizarRodapeEditor(salvarPersonas)}
          </div>
        ) : (
          <ul className="prd-lista-estruturada">
            {conteudo.personas.map((persona, indice) => (
              <li key={`${indice}-${persona.nome}`} className="prd-item-linha">
                <strong className="prd-item-titulo">{persona.nome}</strong>
                <p className="prd-item-texto">{persona.dorPrincipal}</p>
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* 2. Requisitos Funcionais */}
      <section className="prd-secao-card" aria-label="Requisitos Funcionais">
        <div className="prd-secao-cabecalho">
          <div>
            <h2 className="prd-secao-titulo">
              Requisitos Funcionais (RF){' '}
              <span className="prd-contagem codigo-mono">
                {conteudo.requisitosFuncionais.length}
              </span>
            </h2>
            <p className="prd-secao-subtitulo">Capacidades funcionais e recorte de faixa</p>
          </div>
          {podeAbrirOutraSecao ? (
            <button
              type="button"
              className="prd-btn-secundario"
              onClick={() => iniciarSecao('requisitosFuncionais')}
            >
              Editar
            </button>
          ) : null}
        </div>

        {secaoEmEdicao === 'requisitosFuncionais' ? (
          <div className="prd-editor-bloco">
            {renderizarNotaReaprovacao()}
            {rfsEdit.map((rf, indice) => (
              <div key={indice} className="prd-editor-item-linha">
                <div className="prd-editor-campos-grade prd-editor-campos-rf">
                  <input
                    type="text"
                    aria-label={`Código do RF ${indice + 1}`}
                    placeholder="RF-01"
                    maxLength={LIMITES_PRD.codigoItem}
                    disabled={salvando}
                    value={rf.codigo}
                    onChange={(evento) =>
                      setRfsEdit((lista) =>
                        lista.map((item, i) =>
                          i === indice ? { ...item, codigo: evento.target.value } : item
                        )
                      )
                    }
                    className="prd-input codigo-mono"
                  />
                  <input
                    type="text"
                    aria-label={`Faixa do RF ${indice + 1}`}
                    placeholder="MVP"
                    maxLength={LIMITES_PRD.faixaRf}
                    disabled={salvando}
                    value={rf.faixa}
                    onChange={(evento) =>
                      setRfsEdit((lista) =>
                        lista.map((item, i) =>
                          i === indice ? { ...item, faixa: evento.target.value } : item
                        )
                      )
                    }
                    className="prd-input"
                  />
                  <textarea
                    rows={2}
                    aria-label={`Descrição do RF ${indice + 1}`}
                    placeholder="Descrição do requisito funcional"
                    maxLength={LIMITES_PRD.descricaoItem}
                    disabled={salvando}
                    value={rf.descricao}
                    onChange={(evento) =>
                      setRfsEdit((lista) =>
                        lista.map((item, i) =>
                          i === indice ? { ...item, descricao: evento.target.value } : item
                        )
                      )
                    }
                    className="prd-textarea prd-input-expandido"
                  />
                </div>
                <button
                  type="button"
                  className="prd-btn-remover"
                  aria-label={`Remover requisito funcional ${indice + 1}`}
                  disabled={salvando || rfsEdit.length <= 1}
                  onClick={() => setRfsEdit((lista) => lista.filter((_, i) => i !== indice))}
                >
                  Remover
                </button>
              </div>
            ))}

            <button
              type="button"
              className="prd-btn-adicionar"
              disabled={salvando || rfsEdit.length >= LIMITES_PRD.maxItensLista}
              onClick={() =>
                setRfsEdit((lista) => [
                  ...lista,
                  {
                    codigo: `RF-${String(lista.length + 1).padStart(2, '0')}`,
                    descricao: '',
                    faixa: 'MVP',
                  },
                ])
              }
            >
              + Adicionar Requisito Funcional
            </button>

            {renderizarRodapeEditor(salvarRfs)}
          </div>
        ) : (
          <ul className="prd-lista-estruturada">
            {conteudo.requisitosFuncionais.map((rf, indice) => (
              <li key={`${indice}-${rf.codigo}`} className="prd-item-linha">
                <div className="prd-item-topo">
                  <span className="prd-codigo-badge codigo-mono">{rf.codigo}</span>
                  <span className="prd-faixa-badge codigo-mono">{rf.faixa}</span>
                </div>
                <p className="prd-item-texto">{rf.descricao}</p>
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* 3. Requisitos Não Funcionais */}
      <section className="prd-secao-card" aria-label="Requisitos Não Funcionais">
        <div className="prd-secao-cabecalho">
          <div>
            <h2 className="prd-secao-titulo">
              Requisitos Não Funcionais (RNF){' '}
              <span className="prd-contagem codigo-mono">
                {conteudo.requisitosNaoFuncionais.length}
              </span>
            </h2>
            <p className="prd-secao-subtitulo">Atributos de qualidade com métricas verificáveis</p>
          </div>
          {podeAbrirOutraSecao ? (
            <button
              type="button"
              className="prd-btn-secundario"
              onClick={() => iniciarSecao('requisitosNaoFuncionais')}
            >
              Editar
            </button>
          ) : null}
        </div>

        {secaoEmEdicao === 'requisitosNaoFuncionais' ? (
          <div className="prd-editor-bloco">
            {renderizarNotaReaprovacao()}
            {rnfsEdit.map((rnf, indice) => (
              <div key={indice} className="prd-editor-item-linha">
                <div className="prd-editor-campos-grade prd-editor-campos-rf">
                  <input
                    type="text"
                    aria-label={`Código do RNF ${indice + 1}`}
                    placeholder="RNF-01"
                    maxLength={LIMITES_PRD.codigoItem}
                    disabled={salvando}
                    value={rnf.codigo}
                    onChange={(evento) =>
                      setRnfsEdit((lista) =>
                        lista.map((item, i) =>
                          i === indice ? { ...item, codigo: evento.target.value } : item
                        )
                      )
                    }
                    className="prd-input codigo-mono"
                  />
                  <input
                    type="text"
                    aria-label={`Categoria do RNF ${indice + 1}`}
                    placeholder="Eficiência / Segurança"
                    maxLength={LIMITES_PRD.categoriaRnf}
                    disabled={salvando}
                    value={rnf.categoria}
                    onChange={(evento) =>
                      setRnfsEdit((lista) =>
                        lista.map((item, i) =>
                          i === indice ? { ...item, categoria: evento.target.value } : item
                        )
                      )
                    }
                    className="prd-input"
                  />
                  <textarea
                    rows={2}
                    aria-label={`Métrica verificável do RNF ${indice + 1}`}
                    placeholder="Métrica verificável"
                    maxLength={LIMITES_PRD.metricaRnf}
                    disabled={salvando}
                    value={rnf.metrica}
                    onChange={(evento) =>
                      setRnfsEdit((lista) =>
                        lista.map((item, i) =>
                          i === indice ? { ...item, metrica: evento.target.value } : item
                        )
                      )
                    }
                    className="prd-textarea prd-input-expandido"
                  />
                </div>
                <button
                  type="button"
                  className="prd-btn-remover"
                  aria-label={`Remover RNF ${indice + 1}`}
                  disabled={salvando || rnfsEdit.length <= 1}
                  onClick={() => setRnfsEdit((lista) => lista.filter((_, i) => i !== indice))}
                >
                  Remover
                </button>
              </div>
            ))}

            <button
              type="button"
              className="prd-btn-adicionar"
              disabled={salvando || rnfsEdit.length >= LIMITES_PRD.maxItensLista}
              onClick={() =>
                setRnfsEdit((lista) => [
                  ...lista,
                  {
                    codigo: `RNF-${String(lista.length + 1).padStart(2, '0')}`,
                    categoria: '',
                    metrica: '',
                  },
                ])
              }
            >
              + Adicionar RNF
            </button>

            {renderizarRodapeEditor(salvarRnfs)}
          </div>
        ) : (
          <ul className="prd-lista-estruturada">
            {conteudo.requisitosNaoFuncionais.map((rnf, indice) => (
              <li key={`${indice}-${rnf.codigo}`} className="prd-item-linha">
                <div className="prd-item-topo">
                  <span className="prd-codigo-badge codigo-mono">{rnf.codigo}</span>
                  <span className="prd-faixa-badge">{rnf.categoria}</span>
                </div>
                <p className="prd-item-texto">{rnf.metrica}</p>
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* 4. Regras de Negócio */}
      <section className="prd-secao-card" aria-label="Regras de Negócio">
        <div className="prd-secao-cabecalho">
          <div>
            <h2 className="prd-secao-titulo">
              Regras de Negócio (RN){' '}
              <span className="prd-contagem codigo-mono">{conteudo.regrasNegocio.length}</span>
            </h2>
            <p className="prd-secao-subtitulo">Políticas e invariantes do domínio</p>
          </div>
          {podeAbrirOutraSecao ? (
            <button
              type="button"
              className="prd-btn-secundario"
              onClick={() => iniciarSecao('regrasNegocio')}
            >
              Editar
            </button>
          ) : null}
        </div>

        {secaoEmEdicao === 'regrasNegocio' ? (
          <div className="prd-editor-bloco">
            {renderizarNotaReaprovacao()}
            {rnsEdit.map((rn, indice) => (
              <div key={indice} className="prd-editor-item-linha">
                <div className="prd-editor-campos-grade prd-editor-campos-rn">
                  <input
                    type="text"
                    aria-label={`Código da RN ${indice + 1}`}
                    placeholder="RN-01"
                    maxLength={LIMITES_PRD.codigoItem}
                    disabled={salvando}
                    value={rn.codigo}
                    onChange={(evento) =>
                      setRnsEdit((lista) =>
                        lista.map((item, i) =>
                          i === indice ? { ...item, codigo: evento.target.value } : item
                        )
                      )
                    }
                    className="prd-input codigo-mono"
                  />
                  <textarea
                    rows={2}
                    aria-label={`Descrição da RN ${indice + 1}`}
                    placeholder="Descrição da regra de negócio"
                    maxLength={LIMITES_PRD.descricaoItem}
                    disabled={salvando}
                    value={rn.descricao}
                    onChange={(evento) =>
                      setRnsEdit((lista) =>
                        lista.map((item, i) =>
                          i === indice ? { ...item, descricao: evento.target.value } : item
                        )
                      )
                    }
                    className="prd-textarea"
                  />
                </div>
                <button
                  type="button"
                  className="prd-btn-remover"
                  aria-label={`Remover regra de negócio ${indice + 1}`}
                  disabled={salvando || rnsEdit.length <= 1}
                  onClick={() => setRnsEdit((lista) => lista.filter((_, i) => i !== indice))}
                >
                  Remover
                </button>
              </div>
            ))}

            <button
              type="button"
              className="prd-btn-adicionar"
              disabled={salvando || rnsEdit.length >= LIMITES_PRD.maxItensLista}
              onClick={() =>
                setRnsEdit((lista) => [
                  ...lista,
                  {
                    codigo: `RN-${String(lista.length + 1).padStart(2, '0')}`,
                    descricao: '',
                  },
                ])
              }
            >
              + Adicionar Regra de Negócio
            </button>

            {renderizarRodapeEditor(salvarRns)}
          </div>
        ) : (
          <ul className="prd-lista-estruturada">
            {conteudo.regrasNegocio.map((rn, indice) => (
              <li key={`${indice}-${rn.codigo}`} className="prd-item-linha">
                <div className="prd-item-topo">
                  <span className="prd-codigo-badge codigo-mono">{rn.codigo}</span>
                </div>
                <p className="prd-item-texto">{rn.descricao}</p>
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* 5. Fora do Escopo (MVP) */}
      <section className="prd-secao-card" aria-label="Fora do Escopo (MVP)">
        <div className="prd-secao-cabecalho">
          <div>
            <h2 className="prd-secao-titulo">
              Fora do Escopo (MVP){' '}
              <span className="prd-contagem codigo-mono">{conteudo.foraDoEscopoMvp.length}</span>
            </h2>
            <p className="prd-secao-subtitulo">Itens explicitamente excluídos desta entrega</p>
          </div>
          {podeAbrirOutraSecao ? (
            <button
              type="button"
              className="prd-btn-secundario"
              onClick={() => iniciarSecao('foraDoEscopoMvp')}
            >
              Editar
            </button>
          ) : null}
        </div>

        {secaoEmEdicao === 'foraDoEscopoMvp' ? (
          <div className="prd-editor-bloco">
            {renderizarNotaReaprovacao()}
            {foraEscopoEdit.map((item, indice) => (
              <div key={indice} className="prd-editor-item-linha">
                <input
                  type="text"
                  aria-label={`Item fora do escopo ${indice + 1}`}
                  placeholder="Ex.: Integração com gateway de pagamento"
                  maxLength={LIMITES_PRD.itemForaEscopo}
                  disabled={salvando}
                  value={item}
                  onChange={(evento) =>
                    setForaEscopoEdit((lista) =>
                      lista.map((atual, i) => (i === indice ? evento.target.value : atual))
                    )
                  }
                  className="prd-input prd-input-expandido"
                />
                <button
                  type="button"
                  className="prd-btn-remover"
                  aria-label={`Remover item fora do escopo ${indice + 1}`}
                  disabled={salvando}
                  onClick={() =>
                    setForaEscopoEdit((lista) => lista.filter((_, i) => i !== indice))
                  }
                >
                  Remover
                </button>
              </div>
            ))}

            <button
              type="button"
              className="prd-btn-adicionar"
              disabled={salvando || foraEscopoEdit.length >= LIMITES_PRD.maxItensLista}
              onClick={() => setForaEscopoEdit((lista) => [...lista, ''])}
            >
              + Adicionar Item Fora do Escopo
            </button>

            {renderizarRodapeEditor(salvarForaEscopo)}
          </div>
        ) : conteudo.foraDoEscopoMvp.length === 0 ? (
          <p className="prd-lista-vazia">Nenhum item registrado fora do escopo do MVP.</p>
        ) : (
          <ul className="prd-lista-simples">
            {conteudo.foraDoEscopoMvp.map((item, indice) => (
              <li key={`${indice}-${item}`} className="prd-item-simples">
                {item}
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* 6. Premissas em Aberto */}
      <section
        id="secao-premissas-prd"
        className="prd-secao-card"
        aria-label="Premissas em Aberto"
      >
        <div className="prd-secao-cabecalho">
          <div>
            <h2 className="prd-secao-titulo">
              Premissas em Aberto{' '}
              <span className="prd-contagem codigo-mono">
                {conteudo.premissasEmAberto.length}
              </span>
            </h2>
            <p className="prd-secao-subtitulo">
              Pontos assumidos pela IA que exigem validação humana antes de aprovar
            </p>
          </div>
          {podeAbrirOutraSecao ? (
            <button
              type="button"
              className="prd-btn-secundario"
              onClick={() => iniciarSecao('premissasEmAberto')}
            >
              Editar
            </button>
          ) : null}
        </div>

        {secaoEmEdicao === 'premissasEmAberto' ? (
          <div className="prd-editor-bloco">
            {renderizarNotaReaprovacao()}
            {premissasEdit.map((item, indice) => (
              <div key={indice} className="prd-editor-item-linha">
                <textarea
                  rows={2}
                  aria-label={`Premissa em aberto ${indice + 1}`}
                  placeholder="Descreva a premissa em aberto"
                  maxLength={LIMITES_PRD.itemPremissa}
                  disabled={salvando}
                  value={item}
                  onChange={(evento) =>
                    setPremissasEdit((lista) =>
                      lista.map((atual, i) => (i === indice ? evento.target.value : atual))
                    )
                  }
                  className="prd-textarea prd-input-expandido"
                />
                <button
                  type="button"
                  className="prd-btn-remover"
                  aria-label={`Remover premissa em aberto ${indice + 1}`}
                  disabled={salvando}
                  onClick={() =>
                    setPremissasEdit((lista) => lista.filter((_, i) => i !== indice))
                  }
                >
                  Remover
                </button>
              </div>
            ))}

            <button
              type="button"
              className="prd-btn-adicionar"
              disabled={salvando || premissasEdit.length >= LIMITES_PRD.maxItensLista}
              onClick={() => setPremissasEdit((lista) => [...lista, ''])}
            >
              + Adicionar Premissa
            </button>

            {renderizarRodapeEditor(salvarPremissas)}
          </div>
        ) : conteudo.premissasEmAberto.length === 0 ? (
          <p className="prd-lista-vazia">
            Nenhuma premissa em aberto. Todos os pontos críticos foram definidos.
          </p>
        ) : (
          <ul className="prd-lista-simples prd-lista-premissas">
            {conteudo.premissasEmAberto.map((item, indice) => (
              <li key={`${indice}-${item}`} className="prd-item-simples">
                {item}
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  );
}
