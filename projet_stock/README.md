# Elite Stock Analytics
Gestion commerciale d'un distributeur de vidéosurveillance : ventes, rentabilité, stock et prévision par IA.
Combinaison des mini-projets 06, 07, 08 et 09 (Atelier informatique et calcul scientifique).

## Structure
```
projet_stock/
├── data/
│   ├── ventes_stock.csv        # 1 ligne = 1 jour x 1 magasin x 1 produit (données simulées, avec défauts)
│   └── produits.csv            # coût unitaire, frais fixes, seuil d'alerte
├── notebook/analyse_complete.ipynb   # exploration, nettoyage, NumPy, 12 figures, IA, interprétations
├── app/
│   ├── analyse.py              # fonctions : nettoyage, ventes, rentabilité, stock
│   ├── modele.py               # IA : Random Forest + comparaison naïve / moyenne mobile
│   ├── main.py                 # backend FastAPI
│   └── models/                 # le modèle est créé automatiquement au 1er lancement
├── frontend/app_streamlit.py   # interface (4 onglets)
├── figures/                    # figures exportées (PNG)
└── scripts/
    ├── generer_donnees.py      # régénère le CSV simulé
    └── construire_notebook.py  # régénère le notebook
```

## Installation
```bash
pip install -r requirements.txt
```

## Lancer
Toutes les commandes se lancent depuis le dossier `projet_stock/`.

```bash
# 1. (optionnel) régénérer les données et réentraîner le modèle
python scripts/generer_donnees.py
python -m app.modele

# 2. backend (terminal 1)  -> documentation : http://127.0.0.1:8000/docs
uvicorn app.main:app --reload
# 3. interface (terminal 2) -> http://localhost:8501
streamlit run frontend/app_streamlit.py

# 4. notebook
jupyter notebook notebook/analyse_complete.ipynb
```

## Endpoints de l'API
| Méthode | Route | Rôle |
|---|---|---|
| GET | `/` | infos générales et rapport de nettoyage |
| POST | `/upload` | charger un nouveau CSV, le nettoyer, réentraîner le modèle |
| GET | `/ventes/mensuel` | CA mensuel et variation relative |
| GET | `/ventes/categories` | CA par catégorie |
| GET | `/ventes/pareto` | Pareto des produits |
| GET | `/rentabilite` | CA, coûts, bénéfice, marge, seuil de rentabilité |
| GET | `/stock/synthese` | jours sous le seuil / en rupture par produit |
| GET | `/stock/{magasin}/{produit}` | série de stock reconstituée |
| GET | `/modele/scores` | MAE / RMSE et importance des variables |
| GET | `/prevision/{magasin}/{produit}?jours=14` | prévision IA des ventes |
| GET | `/risque/{magasin}/{produit}` | projection du stock et niveau de risque |
| GET | `/alertes` | tous les produits classés par risque de rupture |

## Résultats principaux
- CA 2025 : 1,73 M TND, pic en mai ; caméras IP = 37,7 % du CA
- Marge brute 29 % ; bénéfice net ≈ 481 600 TND
- 8,5 % de jours-produits en rupture, surtout à cause des retards fournisseurs
- IA (Random Forest) : MAE 0,69 contre 0,85 pour la méthode naïve (−19 %)
