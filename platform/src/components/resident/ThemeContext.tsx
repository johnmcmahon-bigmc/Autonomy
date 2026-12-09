/**
 * Resident Experience — theme context
 * Components read colours from here so the whole surface can be retargeted
 * per service brand (civic / justice) from a single prop on ResidentSurface.
 */
import { createContext, useContext, type ReactNode } from 'react';
import { civicTheme, type ResidentTheme } from './theme';

const ResidentThemeContext = createContext<ResidentTheme>(civicTheme);

export function ResidentThemeProvider({ theme, children }: { theme: ResidentTheme; children: ReactNode }) {
  return <ResidentThemeContext.Provider value={theme}>{children}</ResidentThemeContext.Provider>;
}

export function useResidentTheme(): ResidentTheme {
  return useContext(ResidentThemeContext);
}
