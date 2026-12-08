import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';

export type WorkspaceMode = 'gtm' | 'public_sector';

const STORAGE_KEY = 'vee_workspace_mode';

interface WorkspaceModeContextValue {
  mode: WorkspaceMode;
  setMode: (mode: WorkspaceMode) => void;
  toggle: () => void;
  isPublicSector: boolean;
}

const WorkspaceModeContext = createContext<WorkspaceModeContextValue | null>(null);

function readMode(): WorkspaceMode {
  if (typeof window === 'undefined') return 'public_sector';
  const v = window.localStorage.getItem(STORAGE_KEY);
  if (v === 'public_sector') return 'public_sector';
  if (v === 'gtm') return 'gtm';
  // Default: public sector — Made Tech Autonomy is the primary product.
  return 'public_sector';
}

export function WorkspaceModeProvider({ children }: { children: ReactNode }) {
  const [mode, setModeState] = useState<WorkspaceMode>(() => readMode());

  useEffect(() => {
    const root = document.documentElement;
    root.setAttribute('data-mode', mode);
    return () => { root.removeAttribute('data-mode'); };
  }, [mode]);

  const setMode = useCallback((next: WorkspaceMode) => {
    setModeState(next);
    try { localStorage.setItem(STORAGE_KEY, next); } catch { /* noop */ }
  }, []);

  const toggle = useCallback(() => {
    setMode(mode === 'gtm' ? 'public_sector' : 'gtm');
  }, [mode, setMode]);

  const value = useMemo<WorkspaceModeContextValue>(
    () => ({ mode, setMode, toggle, isPublicSector: mode === 'public_sector' }),
    [mode, setMode, toggle]
  );

  return <WorkspaceModeContext.Provider value={value}>{children}</WorkspaceModeContext.Provider>;
}

export function useWorkspaceMode(): WorkspaceModeContextValue {
  const ctx = useContext(WorkspaceModeContext);
  if (!ctx) {
    // Safe fallback for components mounted outside the provider (e.g. legacy trees)
    return { mode: 'gtm', setMode: () => {}, toggle: () => {}, isPublicSector: false };
  }
  return ctx;
}
