import { useEffect, useId, useRef, type KeyboardEvent } from 'react';
import {
  LIMITE_CARACTERES_MENSAGEM_DISCOVERY,
  obterIniciaisNome,
} from '../services/validacao-discovery.ts';
import type { MensagemDiscoveryResponse } from '../types/discovery.ts';

interface ChatDiscoveryProps {
  mensagens: MensagemDiscoveryResponse[];
  nomeUsuario: string;
  resposta: string;
  enviando: boolean;
  cancelando: boolean;
  gerandoPrd?: boolean;
  modoZeroApi: boolean;
  erroEnvio: string | null;
  onAlterarResposta: (valor: string) => void;
  onEnviarResposta: () => void;
  onSolicitarCancelamento: () => void;
}

/**
 * Area de conversa da entrevista adaptativa de Discovery com compositor de resposta e acao de cancelamento.
 */
export default function ChatDiscovery({
  mensagens,
  nomeUsuario,
  resposta,
  enviando,
  cancelando,
  gerandoPrd = false,
  modoZeroApi,
  erroEnvio,
  onAlterarResposta,
  onEnviarResposta,
  onSolicitarCancelamento,
}: ChatDiscoveryProps) {
  const idResposta = useId();
  const fimMensagensRef = useRef<HTMLDivElement>(null);

  const iniciaisUsuario = obterIniciaisNome(nomeUsuario);
  const mensagensOrdenadas = [...mensagens].sort((a, b) => a.ordem - b.ordem || a.id - b.id);
  const quantidadeAnteriorRef = useRef(mensagensOrdenadas.length);
  const desabilitado = enviando || cancelando || gerandoPrd;

  useEffect(() => {
    if (mensagensOrdenadas.length > quantidadeAnteriorRef.current) {
      fimMensagensRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
    }
    quantidadeAnteriorRef.current = mensagensOrdenadas.length;
  }, [mensagensOrdenadas.length]);

  function aoPressionarTecla(evento: KeyboardEvent<HTMLTextAreaElement>) {
    if ((evento.ctrlKey || evento.metaKey) && evento.key === 'Enter' && !desabilitado) {
      evento.preventDefault();
      onEnviarResposta();
    }
  }

  return (
    <section className="discovery-chat-card" aria-label="Conversa da entrevista de Discovery">
      <div className="discovery-mensagens" role="log" aria-live="polite">
        {mensagensOrdenadas.length === 0 ? (
          <div className="discovery-mensagens-vazio">
            Nenhuma mensagem registrada nesta sessão ainda.
          </div>
        ) : (
          mensagensOrdenadas.map((mensagem) => {
            const ehAssistente = mensagem.papel === 'ASSISTENTE';
            return (
              <article key={mensagem.id} className="discovery-mensagem">
                <div
                  className={`discovery-avatar${
                    ehAssistente ? ' discovery-avatar-ia' : ' discovery-avatar-usuario'
                  }`}
                  aria-hidden="true"
                >
                  {ehAssistente ? (
                    <svg
                      width="14"
                      height="14"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="1.9"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    >
                      <rect x="4" y="7" width="16" height="12" rx="3" />
                      <path d="M12 3v4" />
                      <circle cx="9.5" cy="13" r="1" fill="currentColor" />
                      <circle cx="14.5" cy="13" r="1" fill="currentColor" />
                    </svg>
                  ) : (
                    <span>{iniciaisUsuario}</span>
                  )}
                </div>

                <div className="discovery-mensagem-corpo">
                  <span className="discovery-mensagem-autor">
                    {ehAssistente ? 'Engenheiro de Requisitos IA' : nomeUsuario}
                  </span>
                  <p
                    className={`discovery-mensagem-texto${
                      ehAssistente ? ' discovery-mensagem-texto-ia' : ''
                    }`}
                  >
                    {mensagem.conteudo}
                  </p>
                </div>
              </article>
            );
          })
        )}
        <div ref={fimMensagensRef} />
      </div>

      <div className="discovery-compositor">
        <label htmlFor={idResposta} className="discovery-sr-only">
          Sua resposta para refinar o escopo
        </label>
        <textarea
          id={idResposta}
          rows={4}
          maxLength={LIMITE_CARACTERES_MENSAGEM_DISCOVERY}
          disabled={desabilitado}
          value={resposta}
          onChange={(evento) => onAlterarResposta(evento.target.value)}
          onKeyDown={aoPressionarTecla}
          placeholder={
            modoZeroApi
              ? 'Registre sua resposta no histórico antes de gerar o próximo turno na IA web...'
              : 'Responda para refinar o escopo...'
          }
          className="discovery-textarea"
        />

        {erroEnvio ? (
          <div className="discovery-alerta discovery-alerta-erro" role="alert">
            {erroEnvio}
          </div>
        ) : null}

        <div className="discovery-compositor-rodape">
          <button
            type="button"
            className="discovery-btn-fantasma"
            disabled={desabilitado}
            onClick={onSolicitarCancelamento}
          >
            Cancelar Sessão
          </button>

          <button
            type="button"
            className="discovery-btn-primario"
            disabled={desabilitado}
            onClick={onEnviarResposta}
          >
            {enviando
              ? modoZeroApi
                ? 'Registrando...'
                : 'Enviando...'
              : modoZeroApi
                ? 'Registrar Resposta'
                : 'Enviar Resposta'}
          </button>
        </div>
      </div>
    </section>
  );
}
