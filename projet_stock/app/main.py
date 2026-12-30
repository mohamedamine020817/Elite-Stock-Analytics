"""
Backend FastAPI : gestion commerciale d'un distributeur de vidéosurveillance.

Lancer :  uvicorn app.main:app --reload
Documentation interactive : http://127.0.0.1:8000/docs
"""
import io
import numpy as np
import pandas as pd
from fastapi import FastAPI, HTTPException, UploadFile, File
from fastapi.middleware.cors import CORSMiddleware

from app import analyse as A
from app import modele as M

app = FastAPI(title="Elite Stock Analytics",
              description="Ventes, rentabilité, stock et prévision IA (projets 06-07-08-09)",
              version="1.0")
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173"],
    allow_methods=["*"],
    allow_headers=["*"],
)

ETAT = {}


def _charger():
    df, produits, rapport = A.charger_tout()
    ETAT.update(df=df, produits=produits, rapport=rapport, paquet=M.charger_modele())


_charger()


def _json(df: pd.DataFrame):
    """DataFrame -> liste de dicts JSON (NaN -> None, dates -> texte)."""
    d = df.copy()
    for c in d.columns:
        if pd.api.types.is_datetime64_any_dtype(d[c]):
            d[c] = d[c].dt.strftime("%Y-%m-%d")
    d = d.astype(object).where(d.notna(), None)
    return d.to_dict(orient="records")


def _verifier(magasin, produit):
    df = ETAT["df"]
    if magasin not in df["magasin"].unique():
        raise HTTPException(404, f"Magasin inconnu : {magasin}")
    if produit not in df["produit"].unique():
        raise HTTPException(404, f"Produit inconnu : {produit}")


# ----------------------------------------------------------------- général
@app.get("/")
def accueil():
    df = ETAT["df"]
    return {"application": "Elite Stock Analytics",
            "periode": [df["date"].min().strftime("%Y-%m-%d"), df["date"].max().strftime("%Y-%m-%d")],
            "magasins": sorted(df["magasin"].unique().tolist()),
            "produits": sorted(df["produit"].unique().tolist()),
            "nettoyage": ETAT["rapport"]}


@app.post("/upload")
async def upload(fichier: UploadFile = File(...)):
    """Remplace le CSV de ventes, le nettoie et réentraîne le modèle."""
    contenu = await fichier.read()
    try:
        brut = pd.read_csv(io.BytesIO(contenu))
    except Exception as e:
        raise HTTPException(400, f"CSV illisible : {e}")
    attendues = {"date", "magasin", "produit", "categorie", "quantite_vendue", "prix_unitaire",
                 "remise", "stock_initial", "entrees", "delai_appro_j"}
    manquantes = attendues - set(brut.columns)
    if manquantes:
        raise HTTPException(400, f"Colonnes manquantes : {sorted(manquantes)}")
    brut.to_csv(A.DATA / "ventes_stock.csv", index=False)
    df, rapport = A.nettoyer(brut, ETAT["produits"])
    df = A.preparer(df, ETAT["produits"])
    paquet, _ = M.entrainer(df)
    ETAT.update(df=df, rapport=rapport, paquet=paquet)
    return {"message": "Données chargées et modèle réentraîné", "nettoyage": rapport,
            "scores": paquet["scores"].round(3).to_dict(orient="index")}


# ----------------------------------------------------------------- 06 ventes
@app.get("/ventes/mensuel")
def ventes_mensuel():
    return _json(A.ca_mensuel(ETAT["df"]).round(2))


@app.get("/ventes/categories")
def ventes_categories():
    s = A.ca_par_categorie(ETAT["df"]).round(2)
    return [{"categorie": k, "ca": v} for k, v in s.items()]


@app.get("/ventes/pareto")
def ventes_pareto():
    return _json(A.pareto(ETAT["df"]).round(2))


# ----------------------------------------------------------------- 07 rentabilité
@app.get("/rentabilite")
def rentabilite():
    r = A.rentabilite(ETAT["df"], ETAT["produits"]).round(2).reset_index()
    return _json(r)


# ----------------------------------------------------------------- 08 stock
@app.get("/stock/synthese")
def stock_synthese():
    return _json(A.synthese_stock(ETAT["df"]))


@app.get("/stock/{magasin}/{produit}")
def stock_produit(magasin: str, produit: str):
    _verifier(magasin, produit)
    return _json(A.serie_stock(ETAT["df"], magasin, produit).round(2))


# ----------------------------------------------------------------- 09 IA
@app.get("/modele/scores")
def modele_scores():
    p = ETAT["paquet"]
    return {"scores": p["scores"].round(3).to_dict(orient="index"),
            "importance_variables": p["importance"].round(3).to_dict()}


@app.get("/prevision/{magasin}/{produit}")
def prevision(magasin: str, produit: str, jours: int = 14):
    _verifier(magasin, produit)
    if not 1 <= jours <= 60:
        raise HTTPException(400, "jours doit être entre 1 et 60")
    return _json(M.prevoir(ETAT["df"], ETAT["paquet"], magasin, produit, jours))


@app.get("/alertes")
def alertes():
    """Risque de rupture de chaque produit dans chaque magasin (prévision IA + stock)."""
    df, paquet = ETAT["df"], ETAT["paquet"]
    res = []
    for (mag, prod), _ in df.groupby(["magasin", "produit"]):
        r = M.risque_rupture(df, paquet, mag, prod)
        r.pop("projection")
        res.append(r)
    ordre = {"RUPTURE": 0, "ÉLEVÉ": 1, "MOYEN": 2, "FAIBLE": 3}
    return sorted(res, key=lambda r: ordre[r["niveau_risque"]])


@app.get("/risque/{magasin}/{produit}")
def risque(magasin: str, produit: str):
    _verifier(magasin, produit)
    return M.risque_rupture(ETAT["df"], ETAT["paquet"], magasin, produit)
