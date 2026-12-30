"""
Génération d'un jeu de données SIMULÉ (aucune donnée réelle) pour le projet :
"Gestion commerciale d'un distributeur de vidéosurveillance"
(combinaison des projets 06, 07, 08 et 09).

Produit deux fichiers :
  data/ventes_stock.csv : une ligne par jour x magasin x produit
  data/produits.csv     : fiche produit (coût, frais fixes, seuil d'alerte)

Des défauts sont ajoutés VOLONTAIREMENT (doublons, valeurs manquantes,
formats de dates différents, espaces, quantités négatives) pour que
l'étape de nettoyage du notebook ait du sens.
"""
from pathlib import Path
import numpy as np
import pandas as pd

rng = np.random.default_rng(42)
RACINE = Path(__file__).resolve().parents[1]
DATA = RACINE / "data"
DATA.mkdir(exist_ok=True)

# produit : (catégorie, prix de vente TND, coût unitaire TND, demande moyenne/jour/magasin,
#            délai d'appro en jours, frais fixes annuels TND)
CATALOGUE = {
    "Caméra IP 2MP dôme":        ("Caméras IP",        95,  62, 3.0,  7, 1500),
    "Caméra IP 4MP bullet":      ("Caméras IP",       145,  98, 2.4,  7, 1800),
    "Caméra IP 8MP 4K":          ("Caméras IP",       320, 230, 0.8, 14, 2200),
    "Caméra PTZ 4MP":            ("Caméras IP",       890, 640, 0.25, 21, 2500),
    "Caméra analogique 2MP":     ("Caméras analogiques", 55, 38, 2.2, 5, 900),
    "Caméra analogique 5MP":     ("Caméras analogiques", 85, 60, 1.4, 5, 1000),
    "NVR 8 canaux":              ("Enregistreurs",    380, 285, 0.7, 10, 1600),
    "NVR 16 canaux":             ("Enregistreurs",    620, 470, 0.35, 14, 1800),
    "DVR 8 canaux":              ("Enregistreurs",    240, 175, 0.6,  7, 1200),
    "Disque dur 2 To":           ("Stockage",         210, 165, 1.0, 10, 800),
    "Disque dur 4 To":           ("Stockage",         330, 262, 0.6, 10, 900),
    "Câble RJ45 Cat6 (305 m)":   ("Câbles & connectique", 260, 190, 0.8, 7, 700),
    "Câble coaxial (100 m)":     ("Câbles & connectique", 75, 48, 1.1, 5, 500),
    "Switch PoE 8 ports":        ("Réseau & alimentation", 185, 132, 0.9, 10, 900),
    "Alimentation 12V 10A":      ("Réseau & alimentation", 45, 27, 2.0, 5, 400),
}
MAGASINS = {"Gabès": 1.0, "Sfax": 0.8}

dates = pd.date_range("2025-01-01", "2025-12-31", freq="D")
n = len(dates)
jour_annee = np.arange(n)
# Saisonnalité : pic au printemps / début d'été (chantiers), creux en août
saison = 1 + 0.30 * np.sin(2 * np.pi * (jour_annee - 60) / 365) \
           - 0.25 * np.exp(-((jour_annee - 222) ** 2) / (2 * 12 ** 2))
# Effet jour de la semaine : dimanche presque fermé, samedi plus calme
dow = dates.dayofweek.to_numpy()
effet_jour = np.select([dow == 6, dow == 5], [0.15, 0.7], default=1.1)
tendance = 1 + 0.15 * jour_annee / n  # croissance légère de l'activité

lignes = []
for magasin, facteur_mag in MAGASINS.items():
    for produit, (cat, prix, cout, dem, delai, ff) in CATALOGUE.items():
        lam = dem * facteur_mag * saison * effet_jour * tendance
        # Promotions : remise 10 % pendant quelques périodes -> demande +30 %
        remise = np.zeros(n)
        for debut in rng.choice(np.arange(10, n - 15), size=3, replace=False):
            remise[debut:debut + 7] = 0.10
        remise[rng.random(n) < 0.05] = 0.05
        lam = lam * (1 + 3 * remise)
        demande = rng.poisson(lam)

        # Politique de réapprovisionnement (point de commande)
        dem_moy = dem * facteur_mag * 1.1
        point_commande = int(np.ceil(dem_moy * delai * 1.0))
        qte_commande = int(np.ceil(dem_moy * 30))
        stock = int(np.ceil(dem_moy * 25))
        commandes = {}  # jour d'arrivée -> quantité
        en_cours = False
        for t in range(n):
            entree = commandes.pop(t, 0)
            if entree:
                en_cours = False
            stock_initial = stock
            dispo = stock_initial + entree
            vendu = min(demande[t], dispo)
            stock = dispo - vendu
            if stock <= point_commande and not en_cours:
                # retard fournisseur aléatoire -> ruptures possibles
                retard = rng.choice([0, 0, 0, 3, 7, 12])
                commandes[t + delai + retard] = qte_commande
                en_cours = True
            prix_jour = prix * (1 + 0.04 * (t > 180))  # hausse de prix de 4 % au 2e semestre
            lignes.append((dates[t], magasin, produit, cat, vendu, round(prix_jour, 2),
                           remise[t], stock_initial, entree, delai))

df = pd.DataFrame(lignes, columns=["date", "magasin", "produit", "categorie",
                                   "quantite_vendue", "prix_unitaire", "remise",
                                   "stock_initial", "entrees", "delai_appro_j"])
df["date"] = df["date"].dt.strftime("%Y-%m-%d")

# ----- Défauts volontaires -----
idx = rng.choice(df.index, 40, replace=False)
df.loc[idx, "date"] = pd.to_datetime(df.loc[idx, "date"]).dt.strftime("%d/%m/%Y")  # autre format
idx = rng.choice(df.index, 60, replace=False)
df.loc[idx, "remise"] = np.nan                                                      # remises manquantes
idx = rng.choice(df.index, 25, replace=False)
df.loc[idx, "prix_unitaire"] = np.nan                                               # prix manquants
idx = rng.choice(df.index, 50, replace=False)
df.loc[idx, "produit"] = "  " + df.loc[idx, "produit"].str.upper() + " "            # casse / espaces
idx = rng.choice(df[df.quantite_vendue > 0].index, 8, replace=False)
df.loc[idx, "quantite_vendue"] = -df.loc[idx, "quantite_vendue"]                    # erreurs de saisie
doublons = df.sample(70, random_state=1)
df = pd.concat([df, doublons]).sample(frac=1, random_state=2).reset_index(drop=True)  # doublons + désordre

df.to_csv(DATA / "ventes_stock.csv", index=False, encoding="utf-8")

produits = pd.DataFrame(
    [(p, c[0], c[2], c[5], int(np.ceil(c[3] * 1.1 * c[4]))) for p, c in CATALOGUE.items()],
    columns=["produit", "categorie", "cout_unitaire", "frais_fixes", "seuil_alerte"])
produits.to_csv(DATA / "produits.csv", index=False, encoding="utf-8")

print(f"ventes_stock.csv : {df.shape[0]} lignes, {df.shape[1]} colonnes")
print(f"produits.csv     : {produits.shape[0]} produits")
