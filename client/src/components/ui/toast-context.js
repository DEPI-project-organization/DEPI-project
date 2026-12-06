import { createContext, useContext } from 'react';

export const ToastContext = createContext(null);

function noop() {}

const NOOP_TOAST = {
  show: noop,
  success: noop,
  error: noop,
  warning: noop,
  info: noop,
  dismiss: noop,
};

export function useToast() {
  return useContext(ToastContext) || NOOP_TOAST;
}
