import { useEffect, useRef, type RefObject } from 'react';

const SELETOR_FOCAVEIS =
  'button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

interface OpcoesUseModalFoco {
  dialogRef: RefObject<HTMLElement | null>;
  focoInicialRef?: RefObject<HTMLElement | null>;
  bloqueado: boolean;
  onFechar: () => void;
}

/**
 * Gerencia focus trap (Tab/Shift+Tab), fechamento por Escape e restauracao de foco ao fechar modais.
 * Usa refs internas para manter os listeners estaveis mesmo quando o pai passa callbacks inline.
 */
export function useModalFoco({
  dialogRef,
  focoInicialRef,
  bloqueado,
  onFechar,
}: OpcoesUseModalFoco): void {
  const bloqueadoRef = useRef(bloqueado);
  const onFecharRef = useRef(onFechar);

  useEffect(() => {
    bloqueadoRef.current = bloqueado;
  }, [bloqueado]);

  useEffect(() => {
    onFecharRef.current = onFechar;
  }, [onFechar]);

  useEffect(() => {
    const focoAnterior = document.activeElement as HTMLElement | null;
    focoInicialRef?.current?.focus();

    function aoPressionarTecla(evento: KeyboardEvent) {
      if (evento.key === 'Escape' && !bloqueadoRef.current) {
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
      if (focoAnterior?.isConnected) {
        focoAnterior.focus();
      }
    };
  }, [dialogRef, focoInicialRef]);
}
