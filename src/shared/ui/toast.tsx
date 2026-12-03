import { createContext, useCallback, useContext, useState, type ReactNode } from 'react'
import { Alert, Snackbar } from '@mui/material'

type Toast = { message: string; severity: 'success' | 'error' | 'info' | 'warning'; key: number }
type Notify = (message: string, severity?: Toast['severity']) => void

const ToastContext = createContext<Notify>(() => {})

/** One snackbar for the whole app. Use `useToast()` to show a short confirmation or error. */
export function ToastProvider({ children }: { children: ReactNode }) {
  const [toast, setToast] = useState<Toast | null>(null)
  const notify = useCallback<Notify>((message, severity = 'success') => setToast({ message, severity, key: Date.now() }), [])
  return (
    <ToastContext value={notify}>
      {children}
      <Snackbar
        key={toast?.key}
        open={!!toast}
        autoHideDuration={4000}
        onClose={(_, reason) => reason !== 'clickaway' && setToast(null)}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}
      >
        {toast ? (
          <Alert severity={toast.severity} variant="filled" onClose={() => setToast(null)} sx={{ alignItems: 'center' }}>
            {toast.message}
          </Alert>
        ) : undefined}
      </Snackbar>
    </ToastContext>
  )
}

// oxlint-disable-next-line react/only-export-components
export const useToast = () => useContext(ToastContext)
