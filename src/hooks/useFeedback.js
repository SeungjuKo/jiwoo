import { useCallback, useEffect, useRef, useState } from 'react';
import { PRAISE_MESSAGES } from '../constants';

const PRAISE_DURATION = 3000;
const TOAST_DURATION = 3200;

/** 칭찬 배너, 토스트, 확인 대화상자 상태 관리 */
export function useFeedback() {
  const [praise, setPraise] = useState(null);
  const [toast, setToast] = useState(null);
  const [confirmState, setConfirmState] = useState(null);
  const praiseTimer = useRef(null);
  const toastTimer = useRef(null);

  useEffect(
    () => () => {
      clearTimeout(praiseTimer.current);
      clearTimeout(toastTimer.current);
    },
    []
  );

  const triggerPraise = useCallback(() => {
    const text = PRAISE_MESSAGES[Math.floor(Math.random() * PRAISE_MESSAGES.length)];
    setPraise({ id: Date.now(), text });
    clearTimeout(praiseTimer.current);
    praiseTimer.current = setTimeout(() => setPraise(null), PRAISE_DURATION);
  }, []);

  const showToast = useCallback((message, action) => {
    setToast({ id: Date.now(), message, action });
    clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(null), action ? 6000 : TOAST_DURATION);
  }, []);

  const dismissToast = useCallback(() => {
    clearTimeout(toastTimer.current);
    setToast(null);
  }, []);

  /** 확인 대화상자를 띄우고 사용자의 선택(true/false)을 반환 */
  const confirmResolver = useRef(null);
  const confirm = useCallback(
    (options) =>
      new Promise((resolve) => {
        confirmResolver.current?.(false);
        confirmResolver.current = resolve;
        setConfirmState(options);
      }),
    []
  );

  const resolveConfirm = useCallback((value) => {
    confirmResolver.current?.(value);
    confirmResolver.current = null;
    setConfirmState(null);
  }, []);

  return {
    praise,
    toast,
    confirmState,
    triggerPraise,
    showToast,
    dismissToast,
    confirm,
    resolveConfirm,
  };
}
