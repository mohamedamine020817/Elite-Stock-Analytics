"""
Fonctions d'analyse partagées par le notebook, l'API FastAPI et l'interface Streamlit.
Modules : nettoyage | ventes (06) | rentabilité (07) | stock (08)
Toutes les opérations numériques sont vectorisées avec NumPy / pandas.
"""
from pathlib import Path
import numpy as np
import pandas as pd

RACINE = Path(__file__).resolve().parents[1]
DATA = RACINE / "data"


# ------------------------------------------------------------------ chargement
def charger_brut(chemin=DATA / "ventes_stock.csv"):
    return pd.read_csv(chemin)


def charger_produits(chemin=DATA / "produits.csv"):
    return pd.read_csv(chemin)


# ------------------------------------------------------------------ nettoyage
def nettoyer(df_brut, produits):
    """Nettoie le CSV et renvoie (df_propre, rapport) ; rapport = dict des corrections."""
    df = df_brut.copy()
    rapport = {"lignes_initiales": len(df)}

    # 1. Noms de produits : espaces et casse -> nom officiel du catalogue
    officiels = {p.lower(): p for p in produits["produit"]}
    df["produit"] = df["produit"].str.strip().str.lower().map(officiels)
    rapport["produits_inconnus"] = int(df["produit"].isna().sum())
    df = df.dropna(subset=["produit"])

    # 2. Dates : deux formats présents (AAAA-MM-JJ et JJ/MM/AAAA)
    d1 = pd.to_datetime(df["date"], format="%Y-%m-%d", errors="coerce")
    d2 = pd.to_datetime(df["date"], format="%d/%m/%Y", errors="coerce")
    rapport["dates_reformatees"] = int(d1.isna().sum())
    df["date"] = d1.fillna(d2)
    df = df.dropna(subset=["date"])

    # 3. Doublons exacts (après harmonisation)
    avant = len(df)
    df = df.drop_duplicates()
    rapport["doublons_supprimes"] = avant - len(df)
    # Doublons sur la clé (date, magasin, produit) : on garde la première ligne
    df = df.drop_duplicates(subset=["date", "magasin", "produit"], keep="first")

    # 4. Quantités négatives : erreur de signe -> valeur absolue
    neg = df["quantite_vendue"] < 0
    rapport["quantites_negatives_corrigees"] = int(neg.sum())
    df.loc[neg, "quantite_vendue"] = df.loc[neg, "quantite_vendue"].abs()

    # 5. Remise manquante -> 0 (pas de promotion enregistrée)
    rapport["remises_manquantes"] = int(df["remise"].isna().sum())
    df["remise"] = df["remise"].fillna(0.0)

    # 6. Prix manquant -> prix médian du même produit et du même mois
    rapport["prix_manquants"] = int(df["prix_unitaire"].isna().sum())
    mois = df["date"].dt.to_period("M")
    df["prix_unitaire"] = df["prix_unitaire"].fillna(
        df.groupby([df["produit"], mois])["prix_unitaire"].transform("median"))

    df = df.sort_values(["magasin", "produit", "date"]).reset_index(drop=True)
    rapport["lignes_finales"] = len(df)
    return df, rapport


def preparer(df_propre, produits):
    """Ajoute les colonnes calculées (CA, coût, marge) par opérations vectorisées."""
    df = df_propre.merge(produits[["produit", "cout_unitaire", "seuil_alerte"]],
                         on="produit", how="left")
    q = df["quantite_vendue"].to_numpy(dtype=float)
    p = df["prix_unitaire"].to_numpy(dtype=float)
    r = df["remise"].to_numpy(dtype=float)
    c = df["cout_unitaire"].to_numpy(dtype=float)
    df["ca"] = q * p * (1 - r)              # produit élément par élément
    df["cout_total"] = q * c
    df["marge_brute"] = df["ca"] - df["cout_total"]
    df["mois"] = df["date"].dt.to_period("M").astype(str)
    return df


def charger_tout():
    produits = charger_produits()
    df, rapport = nettoyer(charger_brut(), produits)
    return preparer(df, produits), produits, rapport


# ------------------------------------------------------------------ 06 : ventes
def ca_mensuel(df):
    m = df.groupby("mois")["ca"].sum()
    ca = m.to_numpy()
    variation = np.empty_like(ca)
    variation[0] = np.nan
    variation[1:] = np.diff(ca) / ca[:-1] * 100  # variation relative en %
    return pd.DataFrame({"mois": m.index, "ca": ca, "variation_pct": variation})


def ca_par_categorie(df):
    return df.groupby("categorie")["ca"].sum().sort_values(ascending=False)


def pareto(df):
    s = df.groupby("produit")["ca"].sum().sort_values(ascending=False)
    cumul = np.cumsum(s.to_numpy()) / s.sum() * 100
    return pd.DataFrame({"produit": s.index, "ca": s.to_numpy(), "cumul_pct": cumul})


# ------------------------------------------------------------------ 07 : rentabilité
def rentabilite(df, produits):
    g = df.groupby("produit").agg(quantite=("quantite_vendue", "sum"),
                                  ca=("ca", "sum"), cout_variable=("cout_total", "sum"))
    g = g.join(produits.set_index("produit")[["frais_fixes", "cout_unitaire"]])
    ca, cv, ff = g["ca"].to_numpy(), g["cout_variable"].to_numpy(), g["frais_fixes"].to_numpy()
    q = g["quantite"].to_numpy()
    g["benefice"] = ca - cv - ff
    g["marge_pct"] = np.where(ca > 0, (ca - cv) / ca * 100, np.nan)
    prix_moyen_net = np.where(q > 0, ca / q, np.nan)
    marge_unitaire = prix_moyen_net - g["cout_unitaire"].to_numpy()
    # Seuil de rentabilité (en unités) = frais fixes / marge unitaire
    g["seuil_rentabilite_u"] = np.ceil(ff / marge_unitaire)
    g["prix_moyen_net"] = prix_moyen_net
    return g.sort_values("benefice", ascending=False)


def benefice_cumule(df, produits):
    """Bénéfice cumulé jour par jour (frais fixes répartis uniformément sur l'année)."""
    jour = df.groupby("date")["marge_brute"].sum()
    ff_jour = produits["frais_fixes"].sum() / 365
    return pd.Series(np.cumsum(jour.to_numpy() - ff_jour), index=jour.index)


# ------------------------------------------------------------------ 08 : stock
def serie_stock(df, magasin, produit, fenetre=7):
    s = df[(df["magasin"] == magasin) & (df["produit"] == produit)].sort_values("date")
    entrees = s["entrees"].to_numpy(dtype=float)
    sorties = s["quantite_vendue"].to_numpy(dtype=float)
    stock0 = s["stock_initial"].iloc[0]
    # Reconstitution : stock fin de jour = stock initial + somme cumulée des flux
    stock = stock0 + np.cumsum(entrees - sorties)
    seuil = s["seuil_alerte"].iloc[0]
    noyau = np.ones(fenetre) / fenetre
    mm_sorties = np.convolve(sorties, noyau, mode="full")[:len(sorties)]  # moyenne mobile causale
    mm_sorties[:fenetre - 1] = np.nan
    return pd.DataFrame({"date": s["date"].to_numpy(), "entrees": entrees, "sorties": sorties,
                         "stock": stock, "variation": np.concatenate([[np.nan], np.diff(stock)]),
                         "mm_sorties": mm_sorties, "sous_seuil": stock < seuil,
                         "rupture": stock <= 0, "seuil": seuil})


def synthese_stock(df):
    lignes = []
    for (mag, prod), _ in df.groupby(["magasin", "produit"]):
        s = serie_stock(df, mag, prod)
        lignes.append({"magasin": mag, "produit": prod,
                       "stock_actuel": int(s["stock"].iloc[-1]), "seuil": int(s["seuil"].iloc[0]),
                       "jours_sous_seuil": int(s["sous_seuil"].sum()),
                       "jours_rupture": int(s["rupture"].sum()),
                       "sorties_moy_7j": round(float(s["sorties"].iloc[-7:].mean()), 2)})
    return pd.DataFrame(lignes).sort_values("jours_rupture", ascending=False)
