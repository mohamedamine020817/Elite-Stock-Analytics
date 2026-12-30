import { createContext, useContext } from 'react';
import type { Overview } from './api';

export interface DashboardContextValue {
  overview: Overview;
  magasin: string;
  produit: string;
  setMagasin: (value: string) => void;
  setProduit: (value: string) => void;
  refreshToken: number;
  refresh: () => void;
}

export const DashboardContext = createContext<DashboardContextValue | null>(null);

export function useDashboard() {
  const context = useContext(DashboardContext);
  if (!context) throw new Error('Le contexte du tableau de bord est indisponible.');
  return context;
}
