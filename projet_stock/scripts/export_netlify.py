"""Export the existing FastAPI read endpoints for the Netlify runtime."""
import json
import sys
from pathlib import Path

from app import main as api


def export(destination):
    # Avoid creating a worker pool for each single-row prediction.
    api.ETAT["paquet"]["modele"].n_jobs = 1
    overview = api.accueil()
    responses = {
        "/": overview,
        "/ventes/mensuel": api.ventes_mensuel(),
        "/ventes/categories": api.ventes_categories(),
        "/ventes/pareto": api.ventes_pareto(),
        "/rentabilite": api.rentabilite(),
        "/stock/synthese": api.stock_synthese(),
        "/modele/scores": api.modele_scores(),
    }
    alerts = []
    for (store, product), _ in api.ETAT["df"].groupby(["magasin", "produit"]):
        key = f"{store}/{product}"
        responses[f"/stock/{key}"] = api.stock_produit(store, product)
        responses[f"/prevision/{key}"] = api.prevision(store, product, 60)
        risk = api.risque(store, product)
        responses[f"/risque/{key}"] = risk
        alerts.append({key: value for key, value in risk.items() if key != "projection"})
    order = {"RUPTURE": 0, "ÉLEVÉ": 1, "MOYEN": 2, "FAIBLE": 3}
    responses["/alertes"] = sorted(alerts, key=lambda risk: order[risk["niveau_risque"]])
    destination.write_text(json.dumps(responses, ensure_ascii=False, allow_nan=False), encoding="utf-8")


if __name__ == "__main__":
    export(Path(sys.argv[1]))
