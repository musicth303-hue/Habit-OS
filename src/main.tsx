import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import './index.css';

// Progressive enhancement fallback for <dialog closedby="any"> light dismiss
if (typeof HTMLDialogElement !== 'undefined' && !('closedBy' in HTMLDialogElement.prototype)) {
  const outside = (e: PointerEvent, dialog: HTMLDialogElement) => {
    const r = dialog.getBoundingClientRect();
    return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
  };
  let pressedTarget: HTMLDialogElement | null = null;
  document.addEventListener(
    'pointerdown',
    (e) => {
      const dialog = e.target instanceof HTMLDialogElement ? e.target : null;
      pressedTarget =
        dialog && dialog.open && dialog.getAttribute('closedby') === 'any' && outside(e, dialog)
          ? dialog
          : null;
    },
    true,
  );
  document.addEventListener(
    'pointerup',
    (e) => {
      if (pressedTarget && outside(e, pressedTarget)) {
        pressedTarget.close();
      }
      pressedTarget = null;
    },
    true,
  );
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
