"""
Module IA (projet 09 + lien avec le projet 08).

Modèle : RandomForestRegressor qui prévoit les ventes journalières
d'un produit dans un magasin à partir de l'historique (décalages, moyennes
mobiles), du calendrier et du prix/remise.

Il est comparé à trois méthodes de référence :
  - prévision naïve          : ventes de la veille
  - naïve saisonnière         : ventes du même jour la semaine précédente
  - moyenne mobile 7 jours
avec une découpe chronologique (apprentissage jan.–oct., test nov.–déc.).

Usage :  python -m app.modele      (entraîne et sauvegarde le modèle)
"""
from pathlib import Path
import numpy as np
import pandas as pd
import joblib
from sklearn.ensemble import RandomForestRegressor

from app.analyse import charger_tout, serie_stock

DOSSIER_MODELES = Path(__file__).resolve().parent / "models"
CHEMIN_MODELE = DOSSIER_MODELES / "modele_prevision.joblib"
DATE_COUPURE = pd.Timestamp("2025-11-01")
VARIABLES = ["lag_1", "lag_7", "lag_14", "mm_7", "mm_28", "jour_semaine", "mois_num",
             "remise", "prix_unitaire", "magasin_code", "produit_code"]


def construire_variables(df, codes_produits, codes_magasins):
    """Ajoute les variables explicatives (calculées SANS regarder le futur)."""
    df = df.sort_values(["magasin", "produit", "date"]).copy()
    g = df.groupby(["magasin", "produit"])["quantite_vendue"]
    df["lag_1"] = g.shift(1)
    df["lag_7"] = g.shift(7)
    df["lag_14"] = g.shift(14)
    df["mm_7"] = g.transform(lambda s: s.shift(1).rolling(7).mean())
    df["mm_28"] = g.transform(lambda s: s.shift(1).rolling(28).mean())
    df["jour_semaine"] = df["date"].dt.dayofweek
    df["mois_num"] = df["date"].dt.month
    df["produit_code"] = df["produit"].map(codes_produits)
    df["magasin_code"] = df["magasin"].map(codes_magasins)
    return df.dropna(subset=VARIABLES)


def mae(y, yp):
    return float(np.mean(np.abs(y - yp)))


def rmse(y, yp):
    return float(np.sqrt(np.mean((y - yp) ** 2)))


def entrainer(df=None, sauvegarder=True):
    if df is None:
        df, _, _ = charger_tout()
    codes_produits = {p: i for i, p in enumerate(sorted(df["produit"].unique()))}
    codes_magasins = {m: i for i, m in enumerate(sorted(df["magasin"].unique()))}
    X_df = construire_variables(df, codes_produits, codes_magasins)

    app = X_df[X_df["date"] < DATE_COUPURE]
    test = X_df[X_df["date"] >= DATE_COUPURE]

    modele = RandomForestRegressor(n_estimators=300, min_samples_leaf=5,
                                   random_state=0, n_jobs=-1)
    modele.fit(app[VARIABLES], app["quantite_vendue"])

    y = test["quantite_vendue"].to_numpy(dtype=float)
    predictions = {
        "Naïve (J-1)": test["lag_1"].to_numpy(),
        "Naïve saisonnière (J-7)": test["lag_7"].to_numpy(),
        "Moyenne mobile 7 j": test["mm_7"].to_numpy(),
        "Random Forest (IA)": modele.predict(test[VARIABLES]),
    }
    scores = pd.DataFrame({nom: {"MAE": mae(y, p), "RMSE": rmse(y, p)}
                           for nom, p in predictions.items()}).T

    importance = pd.Series(modele.feature_importances_, index=VARIABLES).sort_values(ascending=False)
    paquet = {"modele": modele, "codes_produits": codes_produits,
              "codes_magasins": codes_magasins, "scores": scores,
              "importance": importance}
    if sauvegarder:
        DOSSIER_MODELES.mkdir(exist_ok=True)
        joblib.dump(paquet, CHEMIN_MODELE)
    test = test.assign(**{f"pred_{k}": v for k, v in predictions.items()})
    return paquet, test


def charger_modele():
    if not CHEMIN_MODELE.exists():
        paquet, _ = entrainer()
        return paquet
    return joblib.load(CHEMIN_MODELE)


def prevoir(df, paquet, magasin, produit, horizon=14):
    """Prévision récursive sur `horizon` jours après la dernière date connue
    (hypothèse : prix = dernier prix connu, pas de remise)."""
    s = df[(df["magasin"] == magasin) & (df["produit"] == produit)].sort_values("date")
    historique = list(s["quantite_vendue"].to_numpy(dtype=float))
    prix = float(s["prix_unitaire"].iloc[-1])
    derniere = s["date"].iloc[-1]
    modele = paquet["modele"]
    resultats = []
    for h in range(1, horizon + 1):
        d = derniere + pd.Timedelta(days=h)
        x = pd.DataFrame([{
            "lag_1": historique[-1], "lag_7": historique[-7], "lag_14": historique[-14],
            "mm_7": np.mean(historique[-7:]), "mm_28": np.mean(historique[-28:]),
            "jour_semaine": d.dayofweek, "mois_num": d.month, "remise": 0.0,
            "prix_unitaire": prix, "magasin_code": paquet["codes_magasins"][magasin],
            "produit_code": paquet["codes_produits"][produit]}])[VARIABLES]
        yp = max(0.0, float(modele.predict(x)[0]))
        historique.append(yp)
        resultats.append({"date": d.strftime("%Y-%m-%d"), "ventes_prevues": round(yp, 2)})
    return pd.DataFrame(resultats)


def risque_rupture(df, paquet, magasin, produit, horizon=14):
    """Combine la prévision IA et le stock actuel pour estimer la date de passage
    sous le seuil d'alerte et décider s'il faut commander maintenant."""
    st = serie_stock(df, magasin, produit)
    stock_actuel = float(st["stock"].iloc[-1])
    seuil = float(st["seuil"].iloc[0])
    delai = int(df.loc[df["produit"] == produit, "delai_appro_j"].iloc[0])
    prev = prevoir(df, paquet, magasin, produit, horizon=max(horizon, delai))
    stock_projete = stock_actuel - np.cumsum(prev["ventes_prevues"].to_numpy())
    prev["stock_projete"] = np.round(stock_projete, 1)
    sous = np.flatnonzero(stock_projete < seuil)
    jours_avant_seuil = int(sous[0]) + 1 if len(sous) else None
    rupt = np.flatnonzero(stock_projete <= 0)
    jours_avant_rupture = int(rupt[0]) + 1 if len(rupt) else None
    # Il faut commander si la rupture arrive avant la fin du délai d'approvisionnement
    commander = stock_actuel < seuil or (jours_avant_rupture is not None and jours_avant_rupture <= delai)
    if stock_actuel <= 0:
        niveau = "RUPTURE"
    elif commander:
        niveau = "ÉLEVÉ"
    elif jours_avant_seuil is not None:
        niveau = "MOYEN"
    else:
        niveau = "FAIBLE"
    return {"magasin": magasin, "produit": produit, "stock_actuel": stock_actuel,
            "seuil_alerte": seuil, "delai_appro_j": delai,
            "jours_avant_seuil": jours_avant_seuil, "jours_avant_rupture": jours_avant_rupture,
            "commander_maintenant": bool(commander), "niveau_risque": niveau,
            "projection": prev.to_dict(orient="records")}


if __name__ == "__main__":
    paquet, _ = entrainer()
    print("Scores sur la période de test (nov.–déc. 2025) :")
    print(paquet["scores"].round(3))
    print("\nImportance des variables :")
    print(paquet["importance"].round(3))
    print(f"\nModèle sauvegardé : {CHEMIN_MODELE}")
