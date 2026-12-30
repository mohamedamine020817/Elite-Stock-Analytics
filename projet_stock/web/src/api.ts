export interface CleaningReport {
  lignes_initiales: number;
  produits_inconnus?: number;
  doublons_supprimes: number;
  dates_reformatees: number;
  quantites_negatives_corrigees: number;
  remises_manquantes: number;
  prix_manquants: number;
  lignes_finales: number;
}

export interface Overview {
  application: string;
  periode: [string, string];
  magasins: string[];
  produits: string[];
  nettoyage: CleaningReport;
}

export interface MonthlySales {
  mois: string;
  ca: number;
  variation_pct: number | null;
}

export interface CategorySales {
  categorie: string;
  ca: number;
}

export interface ParetoProduct {
  produit: string;
  ca: number;
  cumul_pct: number;
}

export interface Profitability {
  produit: string;
  quantite: number;
  ca: number;
  cout_variable: number;
  frais_fixes: number;
  cout_unitaire: number;
  benefice: number;
  marge_pct: number;
  seuil_rentabilite_u: number;
  prix_moyen_net: number;
}

export interface StockSummary {
  magasin: string;
  produit: string;
  stock_actuel: number;
  seuil: number;
  jours_sous_seuil: number;
  jours_rupture: number;
  sorties_moy_7j: number;
}

export interface StockDay {
  date: string;
  entrees: number;
  sorties: number;
  stock: number;
  variation: number;
  mm_sorties: number;
  sous_seuil: boolean;
  rupture: boolean;
  seuil: number;
}

export type ModelName =
  | 'Naïve (J-1)'
  | 'Naïve saisonnière (J-7)'
  | 'Moyenne mobile 7 j'
  | 'Random Forest (IA)';

export interface ModelScores {
  scores: Record<ModelName, { MAE: number; RMSE: number }>;
  importance_variables: Record<string, number>;
}

export interface ForecastDay {
  date: string;
  ventes_prevues: number;
}

export type RiskLevel = 'RUPTURE' | 'ÉLEVÉ' | 'MOYEN' | 'FAIBLE';

export interface RiskProjectionDay {
  date: string;
  ventes_prevues: number;
  stock_projete: number;
}

export interface Risk {
  magasin: string;
  produit: string;
  stock_actuel: number;
  seuil_alerte: number;
  delai_appro_j: number;
  jours_avant_seuil: number | null;
  jours_avant_rupture: number | null;
  commander_maintenant: boolean;
  niveau_risque: RiskLevel;
}

export interface DetailedRisk extends Risk {
  projection: RiskProjectionDay[];
}

export interface UploadResponse {
  message: string;
  nettoyage: CleaningReport;
  scores: Record<string, { MAE: number; RMSE: number }>;
}

export const canUpload = import.meta.env.DEV || Boolean(import.meta.env.VITE_API_URL);
const API_URL = (import.meta.env.VITE_API_URL || (import.meta.env.DEV ? 'http://127.0.0.1:8000' : '/api')).replace(/\/$/, '');

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`${API_URL}${path}`, init);
  } catch {
    throw new Error('Impossible de joindre le serveur de données.');
  }
  if (!response.ok) {
    const body = await response.json().catch(() => null) as { detail?: string } | null;
    throw new Error(body?.detail || `Erreur du serveur (${response.status}).`);
  }
  return response.json() as Promise<T>;
}

export const getOverview = () => request<Overview>('/');
export const getMonthlySales = () => request<MonthlySales[]>('/ventes/mensuel');
export const getCategorySales = () => request<CategorySales[]>('/ventes/categories');
export const getPareto = () => request<ParetoProduct[]>('/ventes/pareto');
export const getProfitability = () => request<Profitability[]>('/rentabilite');
export const getStockSummary = () => request<StockSummary[]>('/stock/synthese');
export const getStockSeries = (magasin: string, produit: string) =>
  request<StockDay[]>(`/stock/${encodeURIComponent(magasin)}/${encodeURIComponent(produit)}`);
export const getModelScores = () => request<ModelScores>('/modele/scores');
export const getForecast = (magasin: string, produit: string, jours: number) =>
  request<ForecastDay[]>(`/prevision/${encodeURIComponent(magasin)}/${encodeURIComponent(produit)}?jours=${jours}`);
export const getRisk = (magasin: string, produit: string) =>
  request<DetailedRisk>(`/risque/${encodeURIComponent(magasin)}/${encodeURIComponent(produit)}`);
export const getAlerts = () => request<Risk[]>('/alertes');

export function uploadCsv(file: File, onProgress: (progress: number) => void): Promise<UploadResponse> {
  return new Promise((resolve, reject) => {
    const formData = new FormData();
    formData.append('fichier', file);
    const xhr = new XMLHttpRequest();
    xhr.open('POST', `${API_URL}/upload`);
    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable) onProgress(Math.round((event.loaded / event.total) * 100));
    };
    xhr.onerror = () => reject(new Error('Impossible de joindre le serveur de données.'));
    xhr.onload = () => {
      let body: UploadResponse & { detail?: string };
      try {
        body = JSON.parse(xhr.responseText || '{}') as UploadResponse & { detail?: string };
      } catch {
        reject(new Error('Le serveur a renvoyé une réponse illisible.'));
        return;
      }
      if (xhr.status >= 200 && xhr.status < 300) {
        onProgress(100);
        resolve(body);
      } else {
        reject(new Error(body.detail || `Erreur du serveur (${xhr.status}).`));
      }
    };
    xhr.send(formData);
  });
}
