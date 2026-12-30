import { useEffect, useRef, useState, type FormEvent } from 'react';
import { ErroApi } from '../../infrastructure/api/cliente-http.ts';
import { atualizarProjeto, criarProjeto } from '../services/servico-projeto.ts';
import {
  mapearErrosCamposApiProjeto,
  montarPayloadProjeto,
  obterMensagemErroProjeto,
  validarFormularioProjeto,
  type MapaErrosCamposProjeto,
} from '../services/validacao-projeto.ts';
import type { ProjetoResponse } from '../types/projeto.ts';

interface ModalProjetoProps {
  projetoEmEdicao: ProjetoResponse | null;
  onFechar: () => void;
  onSalvo: () => Promise<void>;
  onSessaoExpirada: () => void;
}

const SELETOR_FOCAVEIS =
  'button:not([disabled]), input:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

/**
 * Modal de criacao e edicao de projeto usando ProjetoRequestDTO (sem campo id).
 */
export default function ModalProjeto({
  projetoEmEdicao,
  onFechar,
  onSalvo,
  onSessaoExpirada,
}: ModalProjetoProps) {
  const modoEdicao = projetoEmEdicao !== null;

  const [nome, setNome] = useState(projetoEmEdicao?.nome ?? '');
  const [descricao, setDescricao] = useState(projetoEmEdicao?.descricao ?? '');
  const [stackDeclarada, setStackDeclarada] = useState(
    projetoEmEdicao?.stackDeclarada ?? ''
  );

  const [errosCampos, setErrosCampos] = useState<MapaErrosCamposProjeto>({});
  const [erroGeral, setErroGeral] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);

  const dialogRef = useRef<HTMLElement>(null);
  const inputNomeRef = useRef<HTMLInputElement>(null);
  const enviandoRef = useRef(false);
  const onFecharRef = useRef(onFechar);

  useEffect(() => {
    enviandoRef.current = enviando;
  }, [enviando]);

  useEffect(() => {
    onFecharRef.current = onFechar;
  }, [onFechar]);

  useEffect(() => {
    const focoAnterior = document.activeElement as HTMLElement | null;
    inputNomeRef.current?.focus();

    function aoPressionarTecla(evento: KeyboardEvent) {
      if (evento.key === 'Escape' && !enviandoRef.current) {
        onFecharRef.current();
        return;
      }

      if (evento.key !== 'Tab' || !dialogRef.current) {
        return;
      }

      const focaveis = Array.from(
        dialogRef.current.querySelectorAll<HTMLElement>(SELETOR_FOCAVEIS)
      ).filter((el) => el.offsetParent !== null);

      if (focaveis.length === 0) {
        evento.preventDefault();
        return;
      }

      const primeiro = focaveis[0];
      const ultimo = focaveis[focaveis.length - 1];

      if (evento.shiftKey && document.activeElement === primeiro) {
        evento.preventDefault();
        ultimo.focus();
      } else if (!evento.shiftKey && document.activeElement === ultimo) {
        evento.preventDefault();
        primeiro.focus();
      }
    }

    document.addEventListener('keydown', aoPressionarTecla);
    return () => {
      document.removeEventListener('keydown', aoPressionarTecla);
      focoAnterior?.focus();
    };
  }, []);

  function limparErroCampo(campo: string) {
    if (errosCampos[campo]) {
      setErrosCampos((anterior) => ({ ...anterior, [campo]: undefined }));
    }
  }

  async function aoSubmeter(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    if (enviandoRef.current) {
      return;
    }
    setErroGeral(null);

    const dadosFormulario = { nome, descricao, stackDeclarada };
    const errosLocais = validarFormularioProjeto(dadosFormulario);

    if (Object.keys(errosLocais).length > 0) {
      setErrosCampos(errosLocais);
      return;
    }

    setErrosCampos({});
    enviandoRef.current = true;
    setEnviando(true);

    try {
      const payload = montarPayloadProjeto(dadosFormulario);
      if (modoEdicao && projetoEmEdicao) {
        await atualizarProjeto(projetoEmEdicao.id, payload);
      } else {
        await criarProjeto(payload);
      }
      await onSalvo();
    } catch (erro) {
      if (erro instanceof ErroApi) {
        if (erro.status === 401) {
          onSessaoExpirada();
          return;
        }
        const { erros, naoMapeados } = mapearErrosCamposApiProjeto(erro.campos);
        if (Object.keys(erros).length > 0) {
          setErrosCampos(erros);
          if (naoMapeados.length > 0) {
            setErroGeral(naoMapeados.join(' '));
          }
        } else {
          setErroGeral(
            obterMensagemErroProjeto(
              erro,
              'Não foi possível salvar os dados do projeto.'
            )
          );
        }
      } else {
        setErroGeral(
          obterMensagemErroProjeto(
            erro,
            'Não foi possível salvar os dados do projeto.'
          )
        );
      }
    } finally {
      enviandoRef.current = false;
      setEnviando(false);
    }
  }

  return (
    <div
      className="projetos-modal-backdrop"
      onClick={(evento) => {
        if (evento.target === evento.currentTarget && !enviando) {
          onFechar();
        }
      }}
    >
      <section
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="projetos-modal-titulo"
        className="projetos-modal"
      >
        <header className="projetos-modal-cabecalho">
          <h2 id="projetos-modal-titulo" className="projetos-modal-titulo">
            {modoEdicao ? 'Editar projeto' : 'Novo projeto'}
          </h2>
          <button
            type="button"
            className="projetos-btn-icone"
            aria-label="Fechar modal"
            disabled={enviando}
            onClick={onFechar}
          >
            <svg
              width="18"
              height="18"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="M18 6 6 18" />
              <path d="m6 6 12 12" />
            </svg>
          </button>
        </header>

        <form className="projetos-form" onSubmit={aoSubmeter} noValidate>
          {erroGeral ? (
            <div className="projetos-alerta projetos-alerta-erro" role="alert">
              <span>{erroGeral}</span>
            </div>
          ) : null}

          <div className="projetos-campo">
            <label htmlFor="projeto-nome" className="projetos-label">
              Nome do projeto
            </label>
            <input
              ref={inputNomeRef}
              id="projeto-nome"
              name="nome"
              type="text"
              maxLength={120}
              placeholder="Ex.: Barbearia Agendamentos"
              className={`projetos-input${errosCampos.nome ? ' projetos-input-erro' : ''}`}
              value={nome}
              aria-invalid={Boolean(errosCampos.nome)}
              aria-describedby={errosCampos.nome ? 'projeto-nome-erro' : undefined}
              disabled={enviando}
              onChange={(evento) => {
                setNome(evento.target.value);
                limparErroCampo('nome');
              }}
            />
            {errosCampos.nome ? (
              <span id="projeto-nome-erro" className="projetos-erro-campo" role="alert">
                {errosCampos.nome}
              </span>
            ) : null}
          </div>

          <div className="projetos-campo">
            <label htmlFor="projeto-descricao" className="projetos-label">
              Descrição <span className="projetos-ajuda">(opcional)</span>
            </label>
            <textarea
              id="projeto-descricao"
              name="descricao"
              maxLength={1000}
              placeholder="Sistema web para agendamento e gestão de horários."
              className={`projetos-textarea${
                errosCampos.descricao ? ' projetos-input-erro' : ''
              }`}
              value={descricao}
              aria-invalid={Boolean(errosCampos.descricao)}
              aria-describedby={
                errosCampos.descricao ? 'projeto-descricao-erro' : undefined
              }
              disabled={enviando}
              onChange={(evento) => {
                setDescricao(evento.target.value);
                limparErroCampo('descricao');
              }}
            />
            {errosCampos.descricao ? (
              <span
                id="projeto-descricao-erro"
                className="projetos-erro-campo"
                role="alert"
              >
                {errosCampos.descricao}
              </span>
            ) : null}
          </div>

          <div className="projetos-campo">
            <label htmlFor="projeto-stack" className="projetos-label">
              Stack declarada <span className="projetos-ajuda">(opcional)</span>
            </label>
            <input
              id="projeto-stack"
              name="stackDeclarada"
              type="text"
              maxLength={300}
              placeholder="Java 21, Spring Boot, PostgreSQL, React"
              className={`projetos-input projetos-input-mono${
                errosCampos.stackDeclarada ? ' projetos-input-erro' : ''
              }`}
              value={stackDeclarada}
              aria-invalid={Boolean(errosCampos.stackDeclarada)}
              aria-describedby={
                errosCampos.stackDeclarada
                  ? 'projeto-stack-erro'
                  : 'projeto-stack-ajuda'
              }
              disabled={enviando}
              onChange={(evento) => {
                setStackDeclarada(evento.target.value);
                limparErroCampo('stackDeclarada');
              }}
            />
            {errosCampos.stackDeclarada ? (
              <span id="projeto-stack-erro" className="projetos-erro-campo" role="alert">
                {errosCampos.stackDeclarada}
              </span>
            ) : (
              <span id="projeto-stack-ajuda" className="projetos-ajuda">
                Separe as tecnologias por vírgula.
              </span>
            )}
          </div>

          {!modoEdicao ? (
            <div className="projetos-nota-release">
              <svg
                width="16"
                height="16"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <circle cx="12" cy="12" r="9" />
                <path d="M12 8v4" />
                <path d="M12 16h.01" />
              </svg>
              <span>
                A release inicial <strong className="codigo-mono">v1.0 - MVP</strong>{' '}
                será criada automaticamente como ativa.
              </span>
            </div>
          ) : null}

          <footer className="projetos-modal-rodape">
            <button
              type="button"
              className="projetos-btn-secundario"
              disabled={enviando}
              onClick={onFechar}
            >
              Cancelar
            </button>
            <button type="submit" className="projetos-btn-primario" disabled={enviando}>
              {enviando
                ? 'Salvando...'
                : modoEdicao
                  ? 'Salvar alterações'
                  : 'Criar projeto'}
            </button>
          </footer>
        </form>
      </section>
    </div>
  );
}
