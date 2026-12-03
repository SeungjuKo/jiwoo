import { useEffect, useRef } from 'react';

/** 칭찬 배너 + 토스트 + 확인 대화상자 */
export default function FeedbackLayer({ praise, toast, onDismissToast, confirmState, onResolveConfirm }) {
  return (
    <>
      <div className="sr-live" aria-live="polite" role="status">
        {praise ? praise.text : ''}
      </div>
      {praise && (
        <div key={praise.id} className="praise-banner" aria-hidden="true">
          <span className="praise-sparkles">✨</span>
          <span>{praise.text}</span>
          <span className="praise-sparkles">👏</span>
        </div>
      )}

      {toast && (
        <div key={toast.id} className="toast" role="status" aria-live="polite">
          <span>{toast.message}</span>
          {toast.action && (
            <button
              type="button"
              className="toast-action"
              onClick={() => {
                toast.action.onClick();
                onDismissToast();
              }}
            >
              {toast.action.label}
            </button>
          )}
          <button type="button" className="toast-close" aria-label="알림 닫기" onClick={onDismissToast}>
            ×
          </button>
        </div>
      )}

      {confirmState && <ConfirmDialog {...confirmState} onResolve={onResolveConfirm} />}
    </>
  );
}

function ConfirmDialog({ title, message, confirmText = '확인', cancelText = '취소', danger, onResolve }) {
  const confirmBtnRef = useRef(null);

  useEffect(() => {
    const previous = document.activeElement;
    confirmBtnRef.current?.focus();
    const onKey = (e) => {
      if (e.key === 'Escape') onResolve(false);
    };
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('keydown', onKey);
      if (previous instanceof HTMLElement) previous.focus();
    };
  }, [onResolve]);

  return (
    <div className="modal-backdrop" onClick={() => onResolve(false)}>
      <div
        className="modal-card"
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="confirm-title"
        aria-describedby="confirm-message"
        onClick={(e) => e.stopPropagation()}
      >
        <h3 id="confirm-title">{title}</h3>
        {message && <p id="confirm-message">{message}</p>}
        <div className="modal-actions">
          <button type="button" className="btn btn-secondary" onClick={() => onResolve(false)}>
            {cancelText}
          </button>
          <button
            ref={confirmBtnRef}
            type="button"
            className={`btn ${danger ? 'btn-danger' : 'btn-primary'}`}
            onClick={() => onResolve(true)}
          >
            {confirmText}
          </button>
        </div>
      </div>
    </div>
  );
}
