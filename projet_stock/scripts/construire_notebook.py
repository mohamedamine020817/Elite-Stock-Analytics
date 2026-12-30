"""Construit notebook/analyse_complete.ipynb (exécuté ensuite avec nbconvert)."""
from pathlib import Path
import nbformat as nbf

nb = nbf.v4.new_notebook()
C = []
md = lambda s: C.append(nbf.v4.new_markdown_cell(s.strip()))
code = lambda s: C.append(nbf.v4.new_code_cell(s.strip()))

md("""
# Gestion commerciale d'un distributeur de vidéosurveillance
### Ventes · Rentabilité · Stock · Prévision par IA
*Atelier informatique et calcul scientifique — combinaison des mini-projets 06, 07, 08 et 09*

**Données :** simulées (aucune donnée réelle), un an d'activité (2025) de 2 magasins (Gabès, Sfax) et 15 références de matériel de vidéosurveillance.

**Questions d'analyse**
1. Comment évolue le chiffre d'affaires (CA) au cours de l'année et quels produits pèsent le plus ? *(projet 06)*
2. Quels produits sont réellement rentables une fois les coûts et frais fixes déduits ? *(projet 07)*
3. Quand et pour quels produits le stock passe-t-il sous le seuil d'alerte ou en rupture ? *(projet 08)*
4. Un modèle d'IA prévoit-il la demande mieux que les méthodes simples, et peut-il anticiper les ruptures ? *(projet 09)*
""")

code("""
import sys
from pathlib import Path
RACINE = Path.cwd().parent if Path.cwd().name == "notebook" else Path.cwd()
sys.path.insert(0, str(RACINE))
FIG = RACINE / "figures"; FIG.mkdir(exist_ok=True)

import numpy as np
import pandas as pd
import matplotlib.pyplot as plt
import seaborn as sns
sns.set_theme(style="whitegrid", palette="deep")
plt.rcParams["figure.dpi"] = 110
pd.set_option("display.width", 140, "display.max_columns", 20)

def sauver(fig, nom):
    fig.tight_layout()
    fig.savefig(FIG / f"{nom}.png", dpi=150, bbox_inches="tight")
""")

md("## 1. Importation et exploration du CSV")
code("""
brut = pd.read_csv(RACINE / "data" / "ventes_stock.csv")
produits = pd.read_csv(RACINE / "data" / "produits.csv")
print("Dimensions :", brut.shape)
brut.head(10)
""")
code("brut.tail()")
code("brut.info()")
code("brut.describe()")
code("""
print("Types :\\n", brut.dtypes, sep="")
print("\\nValeurs manquantes :\\n", brut.isna().sum(), sep="")
print("\\nDoublons exacts :", brut.duplicated().sum())
print("Quantités négatives :", (brut["quantite_vendue"] < 0).sum())
print("Exemples de dates non standard :", brut.loc[~brut["date"].str.match(r"^\\d{4}-\\d{2}-\\d{2}$"), "date"].head(3).tolist())
print("Nombre de libellés produits distincts :", brut["produit"].nunique(), "(15 attendus)")
""")
code("produits")
md("""
**Constats :** la colonne `date` est lue comme texte et mélange deux formats ; certains libellés produits ont des majuscules/espaces en trop (d'où plus de 15 libellés) ; il y a des remises et des prix manquants, des doublons et quelques quantités négatives (impossibles pour une vente).
""")

md("## 2. Nettoyage des données (et justification)")
code("""
df = brut.copy()

# (a) Libellés produits : suppression des espaces + casse -> nom officiel du catalogue
officiels = {p.lower(): p for p in produits["produit"]}
df["produit"] = df["produit"].str.strip().str.lower().map(officiels)

# (b) Dates : on essaie les deux formats rencontrés
d1 = pd.to_datetime(df["date"], format="%Y-%m-%d", errors="coerce")
d2 = pd.to_datetime(df["date"], format="%d/%m/%Y", errors="coerce")
df["date"] = d1.fillna(d2)

# (c) Doublons (recherchés APRÈS harmonisation, sinon certains passent inaperçus)
n_avant = len(df)
df = df.drop_duplicates()
df = df.drop_duplicates(subset=["date", "magasin", "produit"])

# (d) Quantités négatives : erreur de signe à la saisie -> valeur absolue
df["quantite_vendue"] = df["quantite_vendue"].abs()

# (e) Remise manquante -> 0 : une remise non saisie signifie l'absence de promotion
df["remise"] = df["remise"].fillna(0.0)

# (f) Prix manquant -> médiane du même produit sur le même mois (le prix varie peu dans un mois)
mois = df["date"].dt.to_period("M")
df["prix_unitaire"] = df["prix_unitaire"].fillna(
    df.groupby([df["produit"], mois])["prix_unitaire"].transform("median"))

df = df.sort_values(["magasin", "produit", "date"]).reset_index(drop=True)
print(f"Lignes : {n_avant} -> {len(df)}  ({n_avant - len(df)} doublons supprimés)")
print("Manquants restants :", int(df.isna().sum().sum()))
print("Produits distincts :", df["produit"].nunique(), "| Magasins :", df["magasin"].nunique())
print("Contrôle : 365 jours x 2 magasins x 15 produits =", 365 * 2 * 15)
""")
md("""
| Problème | Traitement | Justification |
|---|---|---|
| Libellés mal saisis | `strip` + correspondance avec le catalogue | sinon un même produit compte pour deux |
| 2 formats de date | conversion avec les deux formats | les dates sont indispensables aux séries temporelles |
| Doublons | suppression | ils gonflent artificiellement le CA |
| Quantités < 0 | valeur absolue | erreur de signe ; un retour serait enregistré dans `entrees` |
| Remise manquante | 0 | absence de promotion |
| Prix manquant | médiane produit-mois | robuste et proche du vrai prix |

On obtient exactement 365 × 2 × 15 = 10 950 lignes : chaque jour, magasin et produit est présent une seule fois.
""")

md("## 3. Vecteurs NumPy et colonnes calculées")
code("""
df = df.merge(produits[["produit", "cout_unitaire", "seuil_alerte"]], on="produit", how="left")

q = df["quantite_vendue"].to_numpy(dtype=float)   # vecteur des quantités
p = df["prix_unitaire"].to_numpy(dtype=float)     # vecteur des prix
r = df["remise"].to_numpy(dtype=float)            # vecteur des remises
c = df["cout_unitaire"].to_numpy(dtype=float)     # vecteur des coûts unitaires

ca = q * p * (1 - r)          # produit élément par élément, sans boucle
cout = q * c
marge = ca - cout

df["ca"], df["cout_total"], df["marge_brute"] = ca, cout, marge
df["mois"] = df["date"].dt.to_period("M").astype(str)

print(f"Taille des vecteurs : {q.shape}")
print(f"CA total        : {ca.sum():>12,.0f} TND")
print(f"Coût d'achat    : {cout.sum():>12,.0f} TND")
print(f"Marge brute     : {marge.sum():>12,.0f} TND  ({marge.sum() / ca.sum():.1%} du CA)")
print(f"Remises accordées : {(q * p * r).sum():,.0f} TND")
""")

md("## 4. Ventes (projet 06)\n### 4.1 Tableau de synthèse mensuel")
code("""
mensuel = df.groupby("mois").agg(ca=("ca", "sum"), quantite=("quantite_vendue", "sum"),
                                  marge=("marge_brute", "sum"))
v = mensuel["ca"].to_numpy()
mensuel["variation_%"] = np.concatenate([[np.nan], np.diff(v) / v[:-1] * 100])  # variation relative
mensuel["indice_saison"] = v / v.mean()                                          # 1 = mois moyen
mensuel.round(2)
""")
code("""
fig, ax = plt.subplots(figsize=(10, 4))
ax.plot(mensuel.index, mensuel["ca"] / 1000, "o-", lw=2, label="CA mensuel")
ax.axhline(mensuel["ca"].mean() / 1000, ls="--", color="grey", label="Moyenne annuelle")
ax.set(title="Figure 1 – Chiffre d'affaires mensuel 2025", xlabel="Mois", ylabel="CA (milliers TND)")
ax.legend(); plt.xticks(rotation=45)
sauver(fig, "fig01_ca_mensuel"); plt.show()
""")
md("""**Interprétation (fig. 1).** Le CA suit une saisonnalité nette : il monte de février (116 k TND, creux de début d'année) jusqu'au pic de **mai (188 k TND, indice 1,31)**, reste élevé en juin-juillet, chute de 21,5 % en août (congés, chantiers à l'arrêt), rebondit en septembre puis baisse en fin d'année. Le printemps et le début de l'été, période des chantiers, sont donc les mois où le stock doit être le mieux préparé.""")
code("""
cat = df.groupby(["categorie", "magasin"])["ca"].sum().unstack() / 1000
cat = cat.loc[cat.sum(axis=1).sort_values().index]
fig, ax = plt.subplots(figsize=(9, 4))
cat.plot.barh(stacked=True, ax=ax)
ax.set(title="Figure 2 – CA par catégorie et par magasin", xlabel="CA (milliers TND)", ylabel="")
sauver(fig, "fig02_ca_categories"); plt.show()
(cat.sum(axis=1) / cat.values.sum() * 100).round(1).sort_values(ascending=False).rename("part du CA (%)")
""")
md("""**Interprétation (fig. 2).** Les **caméras IP représentent 37,7 % du CA**, devant les enregistreurs (21,7 %) et le stockage (14,2 %). Les caméras analogiques ne pèsent que 8 % alors qu'elles se vendent en grand nombre : petits prix, technologie en déclin. Gabès réalise la plus grande part du CA dans toutes les catégories.""")
code("""
par_prod = df.groupby("produit")["ca"].sum().sort_values(ascending=False)
cumul = np.cumsum(par_prod.to_numpy()) / par_prod.sum() * 100
fig, ax = plt.subplots(figsize=(11, 4.5))
x = np.arange(len(par_prod))
ax.bar(x, par_prod / 1000, color="#4C72B0", label="CA du produit")
ax2 = ax.twinx(); ax2.grid(False)
ax2.plot(x, cumul, "o-", color="#C44E52", label="CA cumulé (%)")
ax2.axhline(80, ls="--", color="grey"); ax2.set_ylim(0, 130); ax2.set_yticks(range(0, 101, 20)); ax2.set_ylabel("CA cumulé (%)")
ax.set_ylim(0, par_prod.max() / 1000 * 1.3)
ax.set_xticks(x); ax.set_xticklabels(par_prod.index, rotation=60, ha="right", fontsize=8)
ax.set(title="Figure 3 – Diagramme de Pareto des produits", ylabel="CA (milliers TND)")
h1, l1 = ax.get_legend_handles_labels(); h2, l2 = ax2.get_legend_handles_labels()
ax.legend(h1 + h2, l1 + l2, loc="upper center", ncol=2)
sauver(fig, "fig03_pareto"); plt.show()
n80 = int(np.argmax(cumul >= 80)) + 1
print(f"{n80} produits sur {len(par_prod)} ({n80 / len(par_prod):.0%}) réalisent 80 % du CA")
""")
md("""**Interprétation (fig. 3).** Il faut **10 produits sur 15 pour atteindre 80 % du CA** : la règle des « 20/80 » ne s'applique pas ici, le CA est assez réparti. Pour un distributeur, c'est logique : une installation vend un *ensemble* (caméras + enregistreur + disque + câble + switch), donc beaucoup de références sont indispensables. La Caméra IP 4MP bullet arrive en tête (11,7 % du CA).""")

md("## 5. Rentabilité (projet 07)")
code("""
g = df.groupby("produit").agg(quantite=("quantite_vendue", "sum"), ca=("ca", "sum"),
                              cout_variable=("cout_total", "sum"))
g = g.join(produits.set_index("produit")[["cout_unitaire", "frais_fixes"]])
CA, CV, FF, Q = (g[k].to_numpy(dtype=float) for k in ["ca", "cout_variable", "frais_fixes", "quantite"])
g["benefice"] = CA - CV - FF
g["marge_%"] = (CA - CV) / CA * 100
prix_net = CA / Q
g["seuil_rentab_u"] = np.ceil(FF / (prix_net - g["cout_unitaire"].to_numpy()))   # seuil en unités
g["couverture"] = Q / g["seuil_rentab_u"]                                          # ventes / seuil
rent = g.sort_values("benefice", ascending=False)
rent.round(1)
""")
code("""
fig, ax = plt.subplots(figsize=(11, 4.5))
x = np.arange(len(rent)); w = 0.28
ax.bar(x - w, rent["ca"] / 1000, w, label="CA")
ax.bar(x, (rent["cout_variable"] + rent["frais_fixes"]) / 1000, w, label="Coûts totaux")
ax.bar(x + w, rent["benefice"] / 1000, w, label="Bénéfice")
ax.set_xticks(x); ax.set_xticklabels(rent.index, rotation=60, ha="right", fontsize=8)
ax.set(title="Figure 4 – CA, coûts et bénéfice par produit", ylabel="Milliers TND"); ax.legend()
sauver(fig, "fig04_ca_couts_benefice"); plt.show()
""")
md("""**Interprétation (fig. 4).** Tous les produits sont bénéficiaires : les frais fixes (18 700 TND au total) sont faibles devant la marge brute. Le classement par bénéfice diffère de celui par CA : le NVR 8 canaux a un CA proche de la Caméra IP 8MP 4K mais un bénéfice plus faible car sa marge est moindre. Tous les produits dépassent largement leur seuil de rentabilité (couverture de 13 à 52 fois), y compris la Caméra PTZ dont le seuil n'est que de 10 unités par an.""")
code("""
fig, ax = plt.subplots(figsize=(8, 5))
sns.scatterplot(data=rent.reset_index(), x="cout_unitaire", y="marge_%", size="ca", hue=None,
                sizes=(40, 500), legend=False, ax=ax)
for nom, ligne in rent.iterrows():
    decalage = (-62, 6) if nom == "DVR 8 canaux" else (4, 3)
    ax.annotate(nom, (ligne["cout_unitaire"], ligne["marge_%"]), fontsize=7, xytext=decalage,
                textcoords="offset points")
ax.set_xscale("log")
ax.set_xticks([30, 50, 100, 200, 500]); ax.set_xticklabels(["30", "50", "100", "200", "500"]); ax.minorticks_off()
ax.set(title="Figure 5 – Prix d'achat et taux de marge (taille = CA)",
       xlabel="Coût unitaire (TND, échelle log)", ylabel="Taux de marge (%)")
sauver(fig, "fig05_prix_marge"); plt.show()
corr = np.corrcoef(np.log(rent["cout_unitaire"]), rent["marge_%"])[0, 1]
print(f"Corrélation log(coût) / taux de marge : {corr:.2f}")
""")
md("""**Interprétation (fig. 5).** La corrélation entre le log du coût et le taux de marge est de **−0,76** : plus un produit est cher, plus sa marge en % est faible (accessoires à 36–41 %, disques durs à 21–22 %). Mais une faible marge en % peut rapporter beaucoup en valeur : une Caméra PTZ rapporte environ 250 TND par unité contre 18 TND pour une alimentation. Les produits à forte marge en % et gros volume (Caméras IP 2MP et 4MP) sont les plus intéressants.""")
code("""
jour = df.groupby("date")["marge_brute"].sum()
ff_jour = produits["frais_fixes"].sum() / 365
benef_cum = np.cumsum(jour.to_numpy() - ff_jour)
fig, ax = plt.subplots(figsize=(10, 4))
ax.plot(jour.index, benef_cum / 1000, lw=2)
ax.fill_between(jour.index, 0, benef_cum / 1000, alpha=0.15)
ax.set(title="Figure 6 – Bénéfice cumulé sur l'année", xlabel="Date", ylabel="Bénéfice cumulé (milliers TND)")
sauver(fig, "fig06_benefice_cumule"); plt.show()
print(f"Bénéfice net annuel : {benef_cum[-1]:,.0f} TND ; frais fixes totaux : {produits['frais_fixes'].sum():,} TND")
""")
md("""**Interprétation (fig. 6).** Le bénéfice cumulé croît presque linéairement pour atteindre **≈ 481 600 TND** fin 2025 ; la pente est plus forte d'avril à juillet (saison haute) et plus faible en août et en fin d'année. Il ne devient jamais négatif : l'activité couvre ses frais fixes dès les premiers jours.""")

md("""
## 6. Stock et risque de rupture (projet 08)
Le stock de fin de journée se reconstitue par **somme cumulée des flux** :
$S_t = S_0 + \\sum_{k \\le t} (E_k - V_k)$ où $E$ = entrées et $V$ = ventes.
""")
code("""
def serie_stock(magasin, produit, fenetre=7):
    s = df[(df["magasin"] == magasin) & (df["produit"] == produit)]
    E = s["entrees"].to_numpy(dtype=float)
    V = s["quantite_vendue"].to_numpy(dtype=float)
    S = s["stock_initial"].iloc[0] + np.cumsum(E - V)
    mm = np.convolve(V, np.ones(fenetre) / fenetre, mode="full")[:len(V)]   # moyenne mobile causale
    mm[:fenetre - 1] = np.nan
    return pd.DataFrame({"date": s["date"].to_numpy(), "E": E, "V": V, "stock": S,
                         "dS": np.concatenate([[np.nan], np.diff(S)]), "mm7": mm,
                         "seuil": s["seuil_alerte"].iloc[0]})

# Vérification : le stock reconstitué correspond au stock_initial du lendemain
t = serie_stock("Gabès", "Caméra IP 2MP dôme")
s_lendemain = df[(df.magasin == "Gabès") & (df.produit == "Caméra IP 2MP dôme")]["stock_initial"].to_numpy()[1:]
print("Reconstitution exacte :", np.array_equal(t["stock"].to_numpy()[:-1], s_lendemain))
""")
code("""
choix = ["Caméra IP 4MP bullet", "Caméra analogique 5MP", "Disque dur 2 To", "NVR 8 canaux"]
fig, axes = plt.subplots(2, 2, figsize=(12, 6.5), sharex=True)
for ax, prod in zip(axes.ravel(), choix):
    s = serie_stock("Gabès", prod)
    ax.plot(s["date"], s["stock"], lw=1.4, label="Stock")
    ax.axhline(s["seuil"].iloc[0], color="red", ls="--", lw=1, label="Seuil d'alerte")
    ax.fill_between(s["date"], 0, s["stock"].max(), where=s["stock"] <= 0, color="red", alpha=0.2,
                    label="Rupture")
    ax.set_title(prod, fontsize=10); ax.set_ylabel("Unités")
axes[0, 0].legend(fontsize=8)
fig.suptitle("Figure 7 – Niveau de stock (magasin de Gabès)", fontsize=12)
sauver(fig, "fig07_stock_produits"); plt.show()
""")
md("""**Interprétation (fig. 7).** On retrouve le profil « en dents de scie » typique : le stock baisse au rythme des ventes, puis remonte d'un coup à chaque réception. Les zones rouges montrent les ruptures : elles se produisent quand la commande, passée au point de commande, arrive **en retard** (retard fournisseur). La Caméra IP 4MP bullet, très vendue, subit le plus de ruptures : son stock de sécurité est trop faible pour absorber un retard.""")
code("""
s = serie_stock("Gabès", "Caméra IP 4MP bullet")
fig, (ax1, ax) = plt.subplots(2, 1, figsize=(11, 5.5), sharex=True, height_ratios=[1, 2])
ax1.vlines(s["date"], 0, s["E"], color="#55A868", lw=2.5)
ax1.set(ylabel="Entrées (u)", title="Figure 8 – Entrées et sorties : Caméra IP 4MP bullet (Gabès)")
ax.plot(s["date"], s["V"], lw=0.6, color="grey", alpha=0.6, label="Ventes journalières")
ax.plot(s["date"], s["mm7"], lw=2, color="#C44E52", label="Moyenne mobile 7 j des ventes")
ax.set(xlabel="Date", ylabel="Sorties (unités / jour)"); ax.legend()
sauver(fig, "fig08_entrees_sorties"); plt.show()
print(f"{int((s['E'] > 0).sum())} réceptions de {int(s['E'].max())} unités ; ventes moyennes {s['V'].mean():.2f} u/jour")
""")
md("""**Interprétation (fig. 8).** 9 réceptions de 80 unités sur l'année pour environ 2 ventes par jour, soit une réception toutes les 5–6 semaines. La moyenne mobile 7 jours lisse le bruit journalier et fait apparaître la saisonnalité (hausse au printemps, creux en août) : c'est cette tendance qu'il faut suivre pour décider des commandes, pas les ventes d'un seul jour.""")
code("""
lignes = []
for (mag, prod), _ in df.groupby(["magasin", "produit"]):
    s = serie_stock(mag, prod)
    S, seuil = s["stock"].to_numpy(), s["seuil"].iloc[0]
    lignes.append({"magasin": mag, "produit": prod, "jours_sous_seuil": int((S < seuil).sum()),
                   "jours_rupture": int((S <= 0).sum()), "delai_appro_j": int(df.loc[df.produit == prod, "delai_appro_j"].iloc[0])})
synth_stock = pd.DataFrame(lignes)
piv = synth_stock.pivot(index="produit", columns="magasin", values="jours_rupture")
piv = piv.loc[piv.sum(axis=1).sort_values().index]
fig, ax = plt.subplots(figsize=(9, 5.5))
piv.plot.barh(ax=ax)
ax.set(title="Figure 9 – Nombre de jours en rupture de stock en 2025", xlabel="Jours", ylabel="")
sauver(fig, "fig09_jours_rupture"); plt.show()
taux = synth_stock["jours_rupture"].sum() / (365 * len(synth_stock)) * 100
print(f"Taux de rupture global : {taux:.1f} % des jours-produits")
print("Corrélation délai d'appro / jours de rupture :",
      round(np.corrcoef(synth_stock["delai_appro_j"], synth_stock["jours_rupture"])[0, 1], 2))
synth_stock.sort_values("jours_rupture", ascending=False).head(8)
""")
md("""**Interprétation (fig. 9).** Le **taux de rupture global est de 8,5 %** des jours-produits. La corrélation entre le délai d'approvisionnement nominal et le nombre de jours de rupture est quasi nulle (−0,03) : ce ne sont pas les longs délais qui créent les ruptures (ils sont prévus par le point de commande), mais les **retards imprévus**. La Caméra PTZ à Sfax (67 jours) montre un autre problème : le seuil d'alerte est le même pour les deux magasins alors que Sfax vend moins, ce qui fausse le réapprovisionnement. **Amélioration proposée : un seuil par magasin et un stock de sécurité qui tient compte des retards.**""")

md("""
## 7. Prévision de la demande par IA (projet 09)
**Objectif :** prévoir les ventes du lendemain pour chaque couple magasin-produit.

**Variables explicatives** (calculées uniquement avec le passé) : ventes à J-1, J-7, J-14 ; moyennes mobiles 7 et 28 jours ; jour de la semaine ; mois ; prix ; remise ; magasin ; produit.

**Découpe chronologique** : apprentissage du 1er janvier au 31 octobre, test sur novembre-décembre (on ne mélange jamais futur et passé).

**Modèle** : forêt aléatoire (`RandomForestRegressor`, 300 arbres), comparée à trois méthodes de référence.
Erreurs : $MAE = \\frac1n\\sum|y-\\hat y|$ et $RMSE = \\sqrt{\\frac1n\\sum(y-\\hat y)^2}$.
""")
code("""
from app.modele import entrainer, risque_rupture
paquet, test = entrainer(df, sauvegarder=True)
scores = paquet["scores"]
scores["gain_MAE_vs_naive_%"] = (1 - scores["MAE"] / scores.loc["Naïve (J-1)", "MAE"]) * 100
scores.round(3)
""")
code("""
# Réel vs prédit : total journalier tous produits/magasins sur la période de test
cols = ["quantite_vendue", "pred_Naïve (J-1)", "pred_Moyenne mobile 7 j", "pred_Random Forest (IA)"]
tot = test.groupby("date")[cols].sum()
fig, ax = plt.subplots(figsize=(11, 4))
ax.plot(tot.index, tot["quantite_vendue"], "k-", lw=2, label="Réel")
ax.plot(tot.index, tot["pred_Naïve (J-1)"], lw=1, alpha=0.7, label="Naïve (J-1)")
ax.plot(tot.index, tot["pred_Moyenne mobile 7 j"], lw=1.2, label="Moyenne mobile 7 j")
ax.plot(tot.index, tot["pred_Random Forest (IA)"], lw=2, label="Random Forest (IA)")
ax.set(title="Figure 10 – Ventes réelles et prévues (total journalier, nov.–déc. 2025)",
       xlabel="Date", ylabel="Unités vendues / jour"); ax.legend(ncol=2)
sauver(fig, "fig10_reel_vs_predit"); plt.show()
""")
md("""**Interprétation (fig. 10).** La forêt aléatoire suit bien le rythme hebdomadaire (creux le dimanche, baisse le samedi), que la moyenne mobile 7 jours écrase complètement et que la prévision naïve reproduit avec un jour de décalage. Les pics exceptionnels (≈ 45 unités) ne sont prévus par aucune méthode : ils sont dus au hasard de la demande.""")
code("""
err = {nom: (test["quantite_vendue"] - test[f"pred_{nom}"]).to_numpy()
       for nom in ["Naïve (J-1)", "Moyenne mobile 7 j", "Random Forest (IA)"]}
fig, axes = plt.subplots(1, 2, figsize=(12, 4))
for nom, e in err.items():
    axes[0].hist(e, bins=np.arange(-6.5, 7.5, 1), histtype="step", lw=2, label=nom)
axes[0].set(title="Distribution des erreurs (réel - prévu)", xlabel="Erreur (unités)", ylabel="Effectif"); axes[0].legend(fontsize=8)
sc = scores[["MAE", "RMSE"]]
sc.plot.bar(ax=axes[1], rot=20)
axes[1].set(title="Comparaison des erreurs", ylabel="Unités / jour"); axes[1].tick_params(axis="x", labelsize=8)
fig.suptitle("Figure 11 – Erreurs de prévision sur la période de test", fontsize=12)
sauver(fig, "fig11_erreurs"); plt.show()
""")
md("""**Interprétation (fig. 11).** Les erreurs de l'IA sont les plus concentrées autour de 0. Sur la période de test, la forêt aléatoire obtient **MAE = 0,69 et RMSE = 0,93 unité/jour**, soit **19 % d'erreur en moins** que la prévision naïve et 7 % de moins que la moyenne mobile. Le gain est modeste en valeur absolue car les ventes journalières par produit sont petites (souvent 0 à 3 unités) et en partie aléatoires : aucune méthode ne peut prévoir le hasard.""")
code("""
imp = paquet["importance"].sort_values()
fig, ax = plt.subplots(figsize=(8, 4))
imp.plot.barh(ax=ax, color="#8172B2")
ax.set(title="Figure 12 – Importance des variables dans la forêt aléatoire", xlabel="Importance (somme = 1)")
sauver(fig, "fig12_importance"); plt.show()
""")
md("""**Interprétation (fig. 12).** La variable la plus utile est la **moyenne mobile 28 jours** (niveau de fond de la demande), suivie du **jour de la semaine** (effet hebdomadaire) et de la moyenne 7 jours. Les ventes de la veille (`lag_1`) apportent peu : la demande d'un jour dépend peu de celle de la veille. C'est cohérent avec la fig. 10.""")

md("""
## 8. De la prévision à l'alerte de rupture
Pour chaque produit, on projette le stock : $\\hat S_{t+h} = S_t - \\sum_{k=1}^{h} \\hat V_{t+k}$ (ventes prévues par l'IA).
Si la rupture arrive avant la fin du délai d'approvisionnement, **il faut commander maintenant**.
""")
code("""
alertes = []
for (mag, prod), _ in df.groupby(["magasin", "produit"]):
    a = risque_rupture(df, paquet, mag, prod); a.pop("projection"); alertes.append(a)
alertes = pd.DataFrame(alertes)
ordre = {"RUPTURE": 0, "ÉLEVÉ": 1, "MOYEN": 2, "FAIBLE": 3}
alertes = alertes.sort_values("niveau_risque", key=lambda s: s.map(ordre))
print(alertes["niveau_risque"].value_counts().to_string())
alertes[alertes["commander_maintenant"]]
""")

md("""## 9. Conclusion

| Question | Réponse |
|---|---|
| Évolution du CA (06) | 1,73 M TND en 2025, pic en mai (+31 % au-dessus de la moyenne), creux en août et en fin d'année |
| Produits majeurs (06) | Caméras IP = 37,7 % du CA ; 10 produits sur 15 font 80 % du CA |
| Rentabilité (07) | Marge brute 29 %, bénéfice net ≈ 481 600 TND ; marge en % d'autant plus faible que le produit est cher (r = −0,76) |
| Stock (08) | 8,5 % de jours en rupture, causés par les retards fournisseurs plutôt que par les délais nominaux |
| IA (09) | La forêt aléatoire réduit l'erreur de 19 % par rapport à la méthode naïve et permet de déclencher des alertes de commande |

**Limites.** Les données sont simulées. Les ventes observées pendant une rupture sous-estiment la vraie demande (une vente perdue n'est pas enregistrée). La projection de stock ne tient pas compte des commandes déjà passées.

**Perspectives.** Seuil d'alerte par magasin ; stock de sécurité calculé à partir de la variabilité des retards ; tester d'autres modèles (gradient boosting) ; intégrer les promotions prévues dans la prévision.""")

nb["cells"] = C
nb["metadata"]["kernelspec"] = {"name": "python3", "display_name": "Python 3", "language": "python"}
sortie = Path(__file__).resolve().parents[1] / "notebook" / "analyse_complete.ipynb"
nbf.write(nb, sortie)
print("écrit :", sortie)
