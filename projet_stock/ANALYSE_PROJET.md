# Analyse du projet Elite Stock Analytics

**Date des vérifications : 18 décembre 2026.** Les chemins et numéros de ligne cités ci-dessous sont relatifs à la racine `projet_stock/`. Les sorties chiffrées ont été recalculées depuis les CSV avec `projet_stock/.venv`, sauf mention d’une sortie du notebook ou de l’API. Les montants sont en TND et arrondis à deux décimales.

## 1. Résumé

1. `data/ventes_stock.csv` contient **11 020 lignes × 10 colonnes**; après nettoyage, il reste **10 950 observations** couvrant 2025, 2 magasins et 15 produits.
2. Le chiffre d’affaires recalculé est de **1 727 363,32 TND**; la marge brute atteint **500 284,32 TND (28,96 %)** et le bénéfice après frais fixes **481 584,32 TND**.
3. Le mois de CA maximal est mai (**188 236,50 TND**); le minimum est novembre (**113 859,98 TND**). Dix produits sur quinze cumulent 80 % du CA.
4. Les stocks reconstitués couvrent 30 couples magasin-produit; on compte **929 jours-produits en rupture (8,48 %)** et **3 473 sous le seuil**. Les 10 920 transitions vers le stock initial du lendemain sont exactes.
5. La Random Forest obtient **MAE 0,69** et **RMSE 0,93** sur nov.–déc. 2025, soit **18,98 %** et **30,32 %** de gain vs la naïve J−1.
6. Le notebook a été exécuté sans erreur en **34,32 s** dans une copie temporaire; 12 figures PNG sont présentes dans `figures/`.
7. Les 11 routes GET de l’API ont répondu 200, sauf le magasin inconnu (404 attendu); `/alertes` est lente (**20 407,85 ms**).
8. Le frontend web compile et ses **2 tests** passent. L’import réussi d’un CSV n’a pas été tenté car le POST remplace le CSV du projet.

## 2. Inventaire et environnement

### 2.1 Arborescence et rôle des fichiers

Inventaire effectué en excluant `.venv/`, `web/node_modules/`, `__pycache__/` et `web/dist/`, comme demandé. Le projet comprend 47 fichiers avant création de ce rapport. Les figures, le modèle sérialisé et les fichiers de configuration sont inclus.

| Fichier | Rôle observé |
|---|---|
| `app/__init__.py` | Initialisation du package Python; fichier vide. |
| `app/analyse.py` | Chargement/nettoyage, transformations commerciales, rentabilité et stock. |
| `app/main.py` | API FastAPI et état chargé au démarrage. |
| `app/modele.py` | Variables temporelles, entraînement, scores, prévision et risque. |
| `app/models/modele_prevision.joblib` | Modèle et métadonnées sérialisés utilisés par l’API. |
| `data/produits.csv` | Catalogue, coût unitaire, frais fixes, seuil d’alerte. |
| `data/ventes_stock.csv` | Série journalière simulée ventes/stock. |
| `figures/fig01_ca_mensuel.png` | Export du CA mensuel. |
| `figures/fig02_ca_categories.png` | Export du CA par catégorie et magasin. |
| `figures/fig03_pareto.png` | Export Pareto produits. |
| `figures/fig04_ca_couts_benefice.png` | Export CA, coûts et bénéfice par produit. |
| `figures/fig05_prix_marge.png` | Export coût unitaire et taux de marge. |
| `figures/fig06_benefice_cumule.png` | Export du bénéfice cumulé. |
| `figures/fig07_stock_produits.png` | Export des stocks de quatre produits à Gabès. |
| `figures/fig08_entrees_sorties.png` | Export entrées/sorties pour un produit à Gabès. |
| `figures/fig09_jours_rupture.png` | Export des jours de rupture par produit et magasin. |
| `figures/fig10_reel_vs_predit.png` | Export ventes observées et prédites au test. |
| `figures/fig11_erreurs.png` | Export des erreurs et des scores de prévision. |
| `figures/fig12_importance.png` | Export de l’importance des variables du modèle. |
| `frontend/app_streamlit.py` | Ancienne interface Streamlit, qui interroge l’API. |
| `notebook/analyse_complete.ipynb` | Notebook d’exploration, analyses, graphiques et IA; 50 cellules. |
| `README.md` | Présentation, installation, lancement et routes du backend historique. |
| `requirements.txt` | Dépendances Python avec plages de versions, sans verrouillage exact. |
| `scripts/construire_notebook.py` | Générateur du notebook; écrit directement dans `notebook/analyse_complete.ipynb`. |
| `scripts/generer_donnees.py` | Générateur déterministe des deux CSV. |
| `web/.env` | URL locale de l’API pour Vite. |
| `web/.gitignore` | Règles d’exclusion propres au frontend. |
| `web/index.html` | Document HTML d’entrée de Vite. |
| `web/package.json` | Scripts et dépendances frontend. |
| `web/package-lock.json` | Verrouillage des versions npm résolues. |
| `web/postcss.config.js` | Configuration PostCSS/Tailwind. |
| `web/README.md` | Commandes de lancement du backend et du frontend. |
| `web/src/api.ts` | Types et fonctions de communication avec l’API. |
| `web/src/App.tsx` | Shell, navigation, filtres globaux et routes React. |
| `web/src/components.tsx` | Composants communs, tables, badges, skeletons et erreurs. |
| `web/src/context.tsx` | Contexte global des sélections magasin/produit. |
| `web/src/format.test.ts` | Tests Vitest de formatage TND et téléchargement CSV. |
| `web/src/format.ts` | Formatage de valeurs et export CSV côté client. |
| `web/src/hooks.ts` | Hook commun de chargement distant et d’erreur. |
| `web/src/main.tsx` | Entrée React du frontend. |
| `web/src/pages.tsx` | Implémentation des huit pages. |
| `web/src/styles.css` | Thème, responsive et réduction des animations. |
| `web/src/vite-env.d.ts` | Déclarations de types de l’environnement Vite. |
| `web/tailwind.config.js` | Configuration Tailwind CSS. |
| `web/tsconfig.json` | Configuration TypeScript. |
| `web/tsconfig.tsbuildinfo` | Cache incrémental généré par TypeScript. |
| `web/vite.config.ts` | Configuration Vite, chunks et environnement Vitest. |

`web/public/logo.png` : **NON TROUVÉ** dans l’inventaire. Le frontend utilise donc le logo textuel et l’icône de remplacement.

### 2.2 Lignes de code

Comptage physique `wc -l` (les lignes vides et commentaires sont comprises), hors dépendances et répertoires exclus.

| Fichier Python | Lignes |
|---|---:|
| `app/__init__.py` | 0 |
| `app/analyse.py` | 161 |
| `app/main.py` | 156 |
| `app/modele.py` | 157 |
| `frontend/app_streamlit.py` | 125 |
| `scripts/construire_notebook.py` | 401 |
| `scripts/generer_donnees.py` | 118 |
| **Total Python** | **1 118** |

| Fichier TypeScript/TSX | Lignes |
|---|---:|
| `web/src/App.tsx` | 164 |
| `web/src/api.ts` | 176 |
| `web/src/components.tsx` | 142 |
| `web/src/context.tsx` | 20 |
| `web/src/format.test.ts` | 33 |
| `web/src/format.ts` | 31 |
| `web/src/hooks.ts` | 30 |
| `web/src/main.tsx` | 9 |
| `web/src/pages.tsx` | 355 |
| `web/src/vite-env.d.ts` | 1 |
| `web/vite.config.ts` | 21 |
| **Total TypeScript/TSX** | **982** |

**Total des lignes Python et TypeScript/TSX : 2 100.**

### 2.3 Environnement constaté

Les versions Python viennent de `projet_stock/.venv`; Node/npm sont les exécutables disponibles dans l’environnement de travail.

| Outil ou paquet | Version constatée |
|---|---:|
| Python | 3.12.3 |
| pandas | 3.1.2 |
| NumPy | 2.5.5 |
| scikit-learn | 1.10.0 |
| FastAPI | 0.168.3 |
| Matplotlib | 3.11.2 |
| Seaborn | 0.13.2 |
| uvicorn | 0.58.0 dans `.venv`; 0.27.1 sur le Python système |
| Jupyter | 1.1.1 |
| nbconvert | 7.18.0 |
| Node.js | v20.19.5 |
| npm | 11.7.0 |

Versions npm résolues par `npm ls --depth=0 --json` :

| Dépendance principale | Version |
|---|---:|
| React / React DOM | 18.3.1 / 18.3.1 |
| React Router DOM | 7.18.8 |
| Vite / plugin React | 6.4.6 / 4.7.0 |
| TypeScript | 5.7.3 |
| Tailwind CSS | 3.4.19 |
| Recharts | 2.15.4 |
| Framer Motion | 11.18.2 |
| lucide-react | 0.468.0 |
| Vitest / jsdom | 4.1.12 / 25.0.1 |

Le Python système ne trouve pas pandas, NumPy, scikit-learn, FastAPI, Matplotlib, Seaborn, Jupyter ou nbconvert; ces paquets sont disponibles dans l’environnement virtuel du projet. `git rev-parse --show-toplevel` échoue : **le dossier n’est pas un dépôt Git**.

## 3. Données

### 3.1 `data/ventes_stock.csv`

Chargement via `pandas.read_csv` dans `app/analyse.py::charger_brut` (lignes 15–16) et dans le notebook (cellule 3).

| Colonne | Type pandas observé | Lignes non nulles | Valeurs manquantes |
|---|---|---:|---:|
| `date` | `str` | 11 020 | 0 |
| `magasin` | `str` | 11 020 | 0 |
| `produit` | `str` | 11 020 | 0 |
| `categorie` | `str` | 11 020 | 0 |
| `quantite_vendue` | `int64` | 11 020 | 0 |
| `prix_unitaire` | `float64` | 10 995 | 25 |
| `remise` | `float64` | 10 960 | 60 |
| `stock_initial` | `int64` | 11 020 | 0 |
| `entrees` | `int64` | 11 020 | 0 |
| `delai_appro_j` | `int64` | 11 020 | 0 |

- Dimensions brutes : **(11 020, 10)**; taille observée : **779 040 octets**.
- Dates après nettoyage : **2025-01-01 à 2025-12-31**.
- Magasins : **Gabès**, **Sfax**. Après nettoyage, chaque magasin représente 5 475 observations.
- Références : **15 produits**; le CSV brut compte 30 libellés distincts avant normalisation.
- Catégories : **6** — Caméras IP, Caméras analogiques, Câbles & connectique, Enregistreurs, Réseau & alimentation, Stockage.
- Le CSV brut contient **70 doublons exacts**, **8 quantités négatives**, 25 prix absents et 60 remises absentes. Le notebook affiche les opérations `head(10)`, `tail()`, `shape`, `info()`, `describe()`, les types et les valeurs manquantes (cellules 3 à 7).

### 3.2 `data/produits.csv`

Chargement par `app/analyse.py::charger_produits` (lignes 19–20).

| Colonne | Type observé | Valeurs manquantes |
|---|---|---:|
| `produit` | `str` | 0 |
| `categorie` | `str` | 0 |
| `cout_unitaire` | `int64` | 0 |
| `frais_fixes` | `int64` | 0 |
| `seuil_alerte` | `int64` | 0 |

Le fichier contient **15 lignes × 5 colonnes**, **739 octets**. Il donne un coût, des frais fixes annuels et un seuil par produit; le seuil n’est donc pas différencié par magasin.

### 3.3 Génération des données

`scripts/generer_donnees.py` précise que les données sont simulées, et non issues de transactions réelles. Le générateur utilise `np.random.default_rng(42)` (ligne 18), les dates quotidiennes de 2025 et deux coefficients magasin Gabès 1,0 / Sfax 0,8 (lignes 44–45 et 53–54).

- **Saisonnalité** : sinusoïde annuelle de coefficient 0,30, avec creux gaussien d’amplitude 0,25 vers le jour 222 (lignes 48–50); effet du jour de semaine : dimanche 0,15, samedi 0,70, autres jours 1,10 (lignes 52–53); tendance annuelle de +15 % (ligne 54).
- **Promotions** : trois périodes tirées aléatoirement de sept jours à remise 10 %; des jours tirés aléatoirement ont une remise de 5 % (lignes 60–63). La demande moyenne est multipliée par `1 + 3 × remise`; une remise de 10 % augmente donc le paramètre de demande de 30 % (ligne 64).
- **Prix** : hausse de 4 % à partir du second semestre (ligne 88).
- **Réapprovisionnement** : seuil dérivé de la demande moyenne et du délai, commande dimensionnée pour 30 jours et stock initial pour 25 jours (lignes 68–71). Des retards simulés valent 0, 3, 7 ou 12 jours (ligne 84); la quantité vendue est plafonnée au stock disponible (`min(demande, disponible)`, ligne 81).
- **Défauts injectés** : 40 dates sont reformatées (ligne 98), 60 remises manquantes (100), 25 prix manquants (102), 50 libellés produits avec casse/espaces (104), 8 quantités positives changées en négatives (106), 70 lignes copiées en doublon et ordre mélangé (107–108). L’exécution sur le CSV constate 41 dates au format `JJ/MM/AAAA`, ce qui s’explique par une ligne à date reformatée incluse aussi dans l’échantillon des doublons.

Le script `generer_donnees.py` n’a pas été exécuté pendant cette analyse, car il réécrit les CSV du projet.

## 4. Nettoyage

Nettoyage exécuté par `app/analyse.py::nettoyer` (lignes 24–66); résultats recalculés à partir des deux CSV :

| Mesure | Avant/après | Traitement et justification |
|---|---:|---|
| Lignes initiales | 11 020 | Taille lue avec pandas. |
| Produits inconnus | 0 | Espaces supprimés, casse normalisée, correspondance au catalogue (lignes 29–33); aucune ligne rejetée pour ce motif. |
| Dates reformattées | 41 | Le parseur essaie `AAAA-MM-JJ`, puis `JJ/MM/AAAA` (35–40). |
| Doublons supprimés | 70 | Suppression après harmonisation des dates (42–47). Les doublons sur `(date, magasin, produit)` sont aussi supprimés; le résultat final concorde avec le plan complet 365 × 2 × 15. |
| Quantités négatives corrigées | 8 | Valeur absolue appliquée aux quantités négatives (49–52); justification inscrite dans le code : erreur de signe. |
| Remises manquantes | 60 | Remplacement par 0 (54–56), interprété comme absence de promotion. |
| Prix manquants | 25 | Remplacement par la médiane du même produit et du même mois (58–62). |
| Lignes finales | **10 950** | 0 valeur manquante après nettoyage; une ligne pour chaque jour, magasin et produit. |

**Point d’attention** : la fonction journalise le nombre de doublons exacts éliminés avant l’élimination par clé; elle ne fournit pas un compteur séparé de ces éventuelles collisions de clé. Sur ce CSV précis, la taille finale est exactement 10 950, sans trous dans les couples jour-magasin-produit.

## 5. Calculs NumPy et formules

Les opérations suivantes sont visibles dans `app/analyse.py`, reprises ou adaptées dans les cellules indiquées du notebook.

| Opération vectorisée | Extrait (1–3 lignes) | Calcul et référence |
|---|---|---|
| Produit élément par élément | `ca = q * p * (1 - r)` | CA net par ligne; `analyse.py::preparer`, lignes 73–80; notebook cellule 14. |
| Coût et marge bruts | `df["cout_total"] = q * c`<br>`df["marge_brute"] = df["ca"] - df["cout_total"]` | Coût variable et marge par ligne; `preparer`, lignes 77–79. |
| Différence mensuelle | `variation[1:] = np.diff(ca) / ca[:-1] * 100` | Variation relative du CA d’un mois au précédent; `ca_mensuel`, lignes 91–97. |
| Cumul Pareto | `cumul = np.cumsum(s.to_numpy()) / s.sum() * 100` | Part cumulée des CA classés par produit; `pareto`, lignes 104–107. |
| Masque `np.where` | `np.where(ca > 0, (ca - cv) / ca * 100, np.nan)` | Marge en pourcentage, avec cas CA nul; `rentabilite`, ligne 118. |
| Seuil `np.ceil` | `np.ceil(ff / marge_unitaire)` | Arrondi supérieur du seuil de rentabilité en unités; `rentabilite`, lignes 120–123. |
| Bénéfice cumulé | `np.cumsum(jour.to_numpy() - ff_jour)` | Somme cumulée des marges journalières après allocation des frais fixes; `benefice_cumule`, lignes 127–131. |
| Stock et variation | `stock = stock0 + np.cumsum(entrees - sorties)`<br>`np.concatenate([[np.nan], np.diff(stock)])` | Reconstitution et variations quotidiennes; `serie_stock`, lignes 135–149. |
| Moyenne mobile | `np.convolve(sorties, np.ones(fenetre) / fenetre, mode="full")[:len(sorties)]` | Moyenne mobile causale des sorties; `serie_stock`, lignes 143–145. |
| Erreurs MAE / RMSE | `np.mean(np.abs(y - yp))`<br>`np.sqrt(np.mean((y - yp) ** 2))` | Erreur absolue moyenne et racine de l’erreur quadratique moyenne; `modele.py`, lignes 47–52. |
| Projection de stock | `stock_actuel - np.cumsum(prev["ventes_prevues"].to_numpy())` | Solde projeté à partir des ventes prévues; `modele.py`, lignes 127–133. |
| Détection de seuil/rupture | `np.flatnonzero(stock_projete < seuil)`<br>`np.flatnonzero(stock_projete <= 0)` | Indices du premier passage sous seuil et en rupture; `modele.py`, lignes 130–133. |
| Corrélation | `np.corrcoef(np.log(rent["cout_unitaire"]), rent["marge_%"])[0, 1]` | Corrélation de Pearson entre log(coût unitaire) et taux de marge sur les 15 produits; notebook cellule 27; générateur du notebook, ligne 224. |
| Saisonnalité | `1 + 0.30 * np.sin(...) - 0.25 * np.exp(...)` | Facteur saisonnier synthétique de demande; `generer_donnees.py`, lignes 48–50. |
| Choix vectorisé | `np.select([dow == 6, dow == 5], [0.15, 0.7], default=1.1)` | Coefficient par jour de semaine; générateur, ligne 52. |

Formules utilisées :

- \(CA_i = q_i\,p_i(1-r_i)\); \(CA_{\text{total}} = \sum_i CA_i\).
- \(CV_i = q_i c_i\); marge brute \(MB = \sum_i(CA_i-CV_i)\).
- Bénéfice par produit \(B_p = CA_p-CV_p-FF_p\); taux de marge brute \(100(CA_p-CV_p)/CA_p\).
- Seuil de rentabilité en unités \(U_p=\lceil FF_p/(\overline{p}_{net,p}-c_p)\rceil\).
- Stock de fin de journée \(S_t=S_0+\sum_{k=1}^{t}(E_k-V_k)\).
- \(MAE=\frac1n\sum_i|y_i-\hat y_i|\); \(RMSE=\sqrt{\frac1n\sum_i(y_i-\hat y_i)^2}\).
- Variation mensuelle \(100(CA_m-CA_{m-1})/CA_{m-1}\); indice saisonnier du notebook \(CA_m/\overline{CA_{\text{mensuel}}}\).
- Projection \(\hat S_{t+h}=S_t-\sum_{k=1}^{h}\hat V_{t+k}\).

Les vecteurs NumPy `q`, `p`, `r` et `c` ont chacun la taille **(10 950,)**. Les calculs ligne à ligne de CA, coût et marge sont vectorisés, sans boucle Python. Des boucles existent pour la génération séquentielle du stock et des commandes (`generer_donnees.py`, lignes 57–89), le calcul des 30 séries de stock (`analyse.py`, lignes 152–160) et les prévisions récursives (`modele.py`, lignes 106–117). Ces deux dernières réutilisent l’état précédent; la boucle de prévision ne se vectorise pas simplement sans modifier l’algorithme. La synthèse des stocks pourrait toutefois être repensée avec des opérations groupées pandas si son coût devenait important.

## 6. Résultats — Ventes (06)

Résultats recalculés avec `app/analyse.py::preparer`, `ca_mensuel`, `ca_par_categorie` et `pareto` (lignes 69–107). Le total de CA est calculé sur les lignes nettoyées.

### 6.1 CA mensuel

| Mois 2025 | CA (TND) | Variation vs mois précédent | Indice saisonnier |
|---|---:|---:|---:|
| Janvier | 123 303,25 | — | 0,86 |
| Février | 116 207,25 | −5,75 % | 0,81 |
| Mars | 144 501,50 | +24,35 % | 1,00 |
| Avril | 165 014,75 | +14,20 % | 1,15 |
| Mai | **188 236,50** | +14,07 % | **1,31** |
| Juin | 166 574,25 | −11,51 % | 1,16 |
| Juillet | 170 946,88 | +2,63 % | 1,19 |
| Août | 134 116,58 | −21,54 % | 0,93 |
| Septembre | 155 110,80 | +15,65 % | 1,08 |
| Octobre | 128 199,50 | −17,35 % | 0,89 |
| Novembre | **113 859,98** | −11,19 % | **0,79** |
| Décembre | 121 292,08 | +6,53 % | 0,84 |

**CA total : 1 727 363,32 TND.** Mai est le maximum; novembre est le minimum annuel. Les indices sont rapportés au CA mensuel moyen, sans correction de la durée différente des mois.

### 6.2 Catégories et Pareto

| Catégorie | CA (TND) | Part du CA |
|---|---:|---:|
| Caméras IP | 650 790,24 | 37,68 % |
| Enregistreurs | 375 676,80 | 21,75 % |
| Stockage | 244 711,62 | 14,17 % |
| Câbles & connectique | 169 907,44 | 9,84 % |
| Réseau & alimentation | 147 347,49 | 8,53 % |
| Caméras analogiques | 138 929,73 | 8,04 % |

Gabès réalise **950 469,16 TND (55,02 %)** et Sfax **776 894,16 TND (44,98 %)**. La première référence par CA est la Caméra IP 4MP bullet avec **201 775,91 TND (11,68 %)**. Le seuil de 80 % est atteint à la **10e référence sur 15** (80,69 % cumulés).

## 7. Résultats — Rentabilité (07)

Résultats de `app/analyse.py::rentabilite` (lignes 111–124), recalculés sur les données préparées. Les frais fixes sont imputés une fois à chaque produit.

| Produit | Quantité | CA (TND) | Coût variable (TND) | Frais fixes (TND) | Bénéfice (TND) | Marge brute (%) | Seuil (unités) |
|---|---:|---:|---:|---:|---:|---:|---:|
| Caméra IP 4MP bullet | 1 383 | 201 775,91 | 135 534,00 | 1 800,00 | 64 441,91 | 32,83 % | 38 |
| Caméra IP 2MP dôme | 1 781 | 171 149,15 | 110 422,00 | 1 500,00 | 59 227,15 | 35,48 % | 44 |
| Caméra IP 8MP 4K | 482 | 155 680,64 | 110 860,00 | 2 200,00 | 42 620,64 | 28,79 % | 24 |
| NVR 8 canaux | 411 | 157 317,72 | 117 135,00 | 1 600,00 | 38 582,72 | 25,54 % | 17 |
| Caméra PTZ 4MP | 136 | 122 184,54 | 87 040,00 | 2 500,00 | 32 644,54 | 28,76 % | 10 |
| Câble RJ45 Cat6 (305 m) | 449 | 117 643,24 | 85 310,00 | 700,00 | 31 633,24 | 27,48 % | 10 |
| NVR 16 canaux | 204 | 127 629,48 | 95 880,00 | 1 800,00 | 29 949,48 | 24,88 % | 12 |
| Switch PoE 8 ports | 512 | 95 765,25 | 67 584,00 | 900,00 | 27 281,25 | 29,43 % | 17 |
| Disque dur 2 To | 580 | 123 097,38 | 95 700,00 | 800,00 | 26 597,38 | 22,26 % | 17 |
| Disque dur 4 To | 366 | 121 614,24 | 95 892,00 | 900,00 | 24 822,24 | 21,15 % | 13 |
| DVR 8 canaux | 375 | 90 729,60 | 65 625,00 | 1 200,00 | 23 904,60 | 27,67 % | 18 |
| Caméra analogique 2MP | 1 318 | 73 146,70 | 50 084,00 | 900,00 | 22 162,70 | 31,53 % | 52 |
| Alimentation 12V 10A | 1 135 | 51 582,24 | 30 645,00 | 400,00 | 20 537,24 | 40,59 % | 22 |
| Câble coaxial (100 m) | 691 | 52 264,20 | 33 168,00 | 500,00 | 18 596,20 | 36,54 % | 19 |
| Caméra analogique 5MP | 770 | 65 783,03 | 46 200,00 | 1 000,00 | 18 583,03 | 29,77 % | 40 |

| Indicateur total | Valeur recalculée |
|---|---:|
| CA | 1 727 363,32 TND |
| Coût variable d’achat | 1 227 079,00 TND |
| Marge brute | 500 284,32 TND |
| Marge brute / CA | 28,96 % |
| Frais fixes annuels catalogue | 18 700,00 TND |
| Bénéfice net après frais fixes | 481 584,32 TND |
| Corrélation de Pearson `log(cout_unitaire)` / marge % (15 produits) | −0,76 |

Tous les produits ont un bénéfice positif dans ce jeu de données. Le produit le plus bénéficiaire est la Caméra IP 4MP bullet (**64 441,91 TND**); le moins bénéficiaire est la Caméra analogique 5MP (**18 583,03 TND**). La corrélation négative ne démontre pas une causalité et ne porte que sur 15 références simulées.

## 8. Résultats — Stock (08)

Le stock fin de journée est calculé avec `app/analyse.py::serie_stock` (lignes 135–149); la synthèse est calculée par `synthese_stock` (152–161). `jours_sous_seuil` correspond à `stock < seuil`; `jours_rupture` à `stock <= 0`.

| Magasin | Produit | Stock au 31/12 | Seuil | Jours sous seuil | Jours en rupture | Sorties moy. 7 j (u/j) |
|---|---|---:|---:|---:|---:|---:|
| Sfax | Caméra PTZ 4MP | 6 | 6 | 249 | 67 | 0,14 |
| Gabès | Caméra analogique 5MP | 40 | 8 | 92 | 54 | 0,71 |
| Gabès | Caméra IP 4MP bullet | 46 | 19 | 119 | 53 | 2,29 |
| Gabès | Alimentation 12V 10A | 14 | 11 | 89 | 47 | 0,86 |
| Sfax | NVR 16 canaux | 9 | 6 | 167 | 44 | 0,00 |
| Sfax | Câble RJ45 Cat6 (305 m) | 9 | 7 | 101 | 40 | 0,14 |
| Sfax | Caméra IP 4MP bullet | 50 | 19 | 128 | 39 | 2,57 |
| Gabès | NVR 8 canaux | 19 | 8 | 122 | 39 | 0,29 |
| Gabès | NVR 16 canaux | 15 | 6 | 141 | 38 | 0,14 |
| Sfax | Caméra analogique 2MP | 25 | 13 | 91 | 35 | 1,86 |
| Sfax | Câble coaxial (100 m) | 29 | 7 | 91 | 35 | 1,00 |
| Sfax | Alimentation 12V 10A | 23 | 11 | 88 | 35 | 1,14 |
| Sfax | Caméra IP 2MP dôme | 21 | 24 | 108 | 34 | 1,86 |
| Gabès | Switch PoE 8 ports | 25 | 10 | 125 | 34 | 0,71 |
| Sfax | Switch PoE 8 ports | 0 | 10 | 130 | 34 | 0,86 |
| Gabès | Câble coaxial (100 m) | 6 | 7 | 87 | 33 | 0,43 |
| Sfax | Caméra analogique 5MP | 16 | 8 | 84 | 30 | 1,14 |
| Sfax | Disque dur 4 To | 10 | 7 | 143 | 29 | 0,57 |
| Gabès | DVR 8 canaux | 3 | 5 | 80 | 27 | 0,71 |
| Sfax | Caméra IP 8MP 4K | 11 | 13 | 201 | 25 | 0,57 |
| Gabès | Caméra IP 8MP 4K | 11 | 13 | 170 | 24 | 0,29 |
| Sfax | DVR 8 canaux | 13 | 5 | 100 | 24 | 0,14 |
| Gabès | Câble RJ45 Cat6 (305 m) | 24 | 7 | 74 | 22 | 0,43 |
| Gabès | Caméra IP 2MP dôme | 68 | 24 | 92 | 22 | 2,29 |
| Sfax | NVR 8 canaux | 12 | 8 | 112 | 19 | 0,43 |
| Gabès | Disque dur 4 To | 15 | 7 | 89 | 18 | 0,57 |
| Gabès | Disque dur 2 To | 12 | 11 | 97 | 13 | 0,86 |
| Sfax | Disque dur 2 To | 26 | 11 | 120 | 9 | 0,71 |
| Gabès | Caméra analogique 2MP | 28 | 13 | 44 | 4 | 2,29 |
| Gabès | Caméra PTZ 4MP | 6 | 6 | 139 | 2 | 0,43 |

**Synthèse** : 3 473 jours sous seuil sur 10 950 jours-produits; 929 jours en rupture, soit **8,48 %**. La corrélation délai d’approvisionnement nominal / jours en rupture sur les 30 couples magasin-produit est **−0,03**. Cela ne permet pas d’attribuer causalement les ruptures aux retards; le jeu généré simule explicitement des retards fournisseurs.

**Contrôle de reconstitution** : le notebook affiche `Reconstitution exacte : True` pour Gabès / Caméra IP 2MP dôme (cellule 32). Un contrôle additionnel sur les 30 séries compare les 10 920 stocks de fin de jour avec le `stock_initial` du lendemain : **0 divergence**, différence maximale 0 unité.

## 9. Résultats — IA (09)

### 9.1 Variables, découpe et modèle

Les variables sont construites dans `app/modele.py::construire_variables` (lignes 31–44) à partir des retards J−1, J−7, J−14, moyennes mobiles passées 7/28 jours, jour de semaine, mois, remise, prix, codes magasin/produit. Les moyennes mobiles utilisent `shift(1)`, excluant la demande du jour à prédire.

- Date de coupure : **2025-11-01** (`DATE_COUPURE`, ligne 26).
- Observations effectivement utilisées après suppression des premières fenêtres incomplètes : apprentissage **2025-01-29–2025-10-31, 8 280 lignes**; test **2025-11-01–2025-12-31, 1 830 lignes**.
- Modèle : `RandomForestRegressor(n_estimators=300, min_samples_leaf=5, random_state=0, n_jobs=-1)` (`entrainer`, lignes 65–67); `max_depth=None`, `max_features=1.0`, critère `squared_error` (valeurs sklearn observées).
- Méthodes comparées : naïve J−1, naïve saisonnière J−7, moyenne mobile 7 jours et Random Forest.

### 9.2 Scores recalculés et gain vs J−1

Gain calculé comme \(100(1-\text{score méthode}/\text{score naïve J−1})\).

| Méthode | MAE (u/j) | Gain MAE | RMSE (u/j) | Gain RMSE |
|---|---:|---:|---:|---:|
| Naïve (J−1) | 0,85 | 0,00 % | 1,34 | 0,00 % |
| Naïve saisonnière (J−7) | 0,83 | 2,88 % | 1,27 | 5,01 % |
| Moyenne mobile 7 j | 0,75 | 12,71 % | 1,02 | 23,97 % |
| Random Forest (IA) | **0,69** | **18,98 %** | **0,93** | **30,32 %** |

Valeurs non arrondies de la réexécution : MAE 0,8541 / 0,8295 / 0,7455 / 0,6920; RMSE 1,3394 / 1,2722 / 1,0184 / 0,9333. Sources : cellule 40 du notebook et `app/modele.py::entrainer`, lignes 69–77.

### 9.3 Importance des variables et alertes

| Variable | Importance (somme = 1) |
|---|---:|
| `mm_28` | 0,39 |
| `jour_semaine` | 0,19 |
| `mm_7` | 0,10 |
| `prix_unitaire` | 0,07 |
| `mois_num` | 0,06 |
| `lag_1` | 0,05 |
| `lag_14` | 0,04 |
| `lag_7` | 0,04 |
| `produit_code` | 0,03 |
| `remise` | 0,02 |
| `magasin_code` | 0,02 |

Les valeurs exactes calculées sont : 0,393739; 0,190558; 0,104667; 0,074416; 0,058393; 0,046178; 0,037239; 0,036055; 0,025913; 0,017413; 0,015429, dans le même ordre. La cellule 45 visualise ces variables; l’importance numérique a été recalculée avec le modèle.

| Niveau de risque | Nombre sur 30 couples |
|---|---:|
| RUPTURE | 1 |
| ÉLEVÉ | 5 |
| MOYEN | 13 |
| FAIBLE | 11 |

**Commander maintenant (6 couples)** :

| Magasin | Produit | Stock actuel | Seuil | Délai (j) | Jours avant rupture |
|---|---|---:|---:|---:|---:|
| Sfax | Switch PoE 8 ports | 0 | 10 | 10 | 1 |
| Gabès | Caméra IP 8MP 4K | 11 | 13 | 14 | non prévue dans l’horizon utilisé |
| Gabès | Câble coaxial (100 m) | 6 | 7 | 5 | 7 |
| Gabès | DVR 8 canaux | 3 | 5 | 7 | 7 |
| Sfax | Caméra IP 2MP dôme | 21 | 24 | 7 | 10 |
| Sfax | Caméra IP 8MP 4K | 11 | 13 | 14 | non prévue dans l’horizon utilisé |

Les deux produits indiqués « non prévue » franchissent déjà le seuil d’alerte; l’algorithme peut donc les signaler sans prévoir une rupture à court terme. Seuil et commande : `app/modele.py::risque_rupture`, lignes 120–148.

## 10. Figures

Les figures listées sont présentes dans `figures/` au format PNG. Leur source de génération est `scripts/construire_notebook.py`; les cellules indiquées sont celles du notebook exécuté. Les douze exports ont des dimensions comprises entre 1 175 × 576 et 1 770 × 958 pixels. Pour l’exécution demandée, le notebook a été copié avec `app/`, `data/` et `figures/` dans `/tmp`; il n’a pas écrasé l’original.

| Fichier | Contenu / observation principale chiffrée | Titre | Axes et unités | Légende | Interprétation dans le notebook |
|---|---|:---:|---|:---:|:---:|
| `fig01_ca_mensuel.png` | CA mensuel; pic de mai **188 236,50 TND**, indice 1,31; minimum novembre 113 859,98 TND. | Oui | Mois; CA en milliers TND. | Oui | Oui, cellule 18. |
| `fig02_ca_categories.png` | CA par catégorie et magasin; Caméras IP **37,68 %** du CA. | Oui | CA en milliers TND; catégories sur l’axe vertical, libellé vertical vide. | Oui | Oui, cellule 20. |
| `fig03_pareto.png` | Barres par produit et cumul; **10/15** références pour atteindre 80 %. | Oui | CA en milliers TND, cumul en %, produits en abscisse. | Oui; ligne 80 % sans entrée de légende. | Oui, cellule 22. |
| `fig04_ca_couts_benefice.png` | CA, coûts et bénéfice par produit; bénéfice maximal **64 441,91 TND**. | Oui | Milliers TND; produits indiqués par les graduations. | Oui | Oui, cellule 26. |
| `fig05_prix_marge.png` | Nuage coût unitaire / marge; corrélation log(coût)-marge **−0,76**. | Oui | Coût unitaire en TND (log), taux de marge en %. | Non; taille liée au CA, mais légende désactivée. | Oui, cellule 28. |
| `fig06_benefice_cumule.png` | Bénéfice cumulé, fin d’année **481 584,32 TND**. | Oui | Date; bénéfice cumulé en milliers TND. | Non | Oui, cellule 30. |
| `fig07_stock_produits.png` | Quatre stocks de Gabès et seuils; Camera IP 4MP bullet a 53 jours de rupture dans le calcul annuel. | Oui (titre global et titres de panneaux) | Stock en unités; dates partagées. | Partielle : légende sur le premier panneau seulement. | Oui, cellule 34. |
| `fig08_entrees_sorties.png` | Flux pour Caméra IP 4MP bullet à Gabès; 9 réceptions de 80 unités, ventes moyennes 2,03 u/j. | Oui | Date, entrées/sorties en unités; sorties par jour. | Partielle : ventes légendées, barres d’entrées non nommées dans la légende. | Oui, cellule 36. |
| `fig09_jours_rupture.png` | Jours de rupture par magasin/produit; maximum Sfax / Caméra PTZ 4MP : **67 jours**. | Oui | Jours; produits en abscisse catégorielle verticale, libellé d’axe vide. | Oui (magasins) | Oui, cellule 38. |
| `fig10_reel_vs_predit.png` | Agrégat journalier nov.–déc. 2025; RF MAE 0,69 vs naïve 0,85 u/j. | Oui | Date; unités vendues/jour. | Oui | Oui, cellule 42. |
| `fig11_erreurs.png` | Histogrammes d’erreurs et comparaison des scores; RF RMSE 0,93 u/j. | Oui | Erreur en unités/effectif; scores en unités/jour. | Oui pour l’histogramme et méthodes. | Oui, cellule 44. |
| `fig12_importance.png` | Importance; `mm_28` en tête à **0,393739**, puis jour semaine 0,190558. | Oui | Importance (somme = 1); noms des variables. | Non; une seule série. | Oui, cellule 46. |

Pour le critère scolaire strict « au moins trois figures avec titre, axes, unités et légende », les figures 1, 3, 4, 10 et 11 fournissent les éléments les plus complets. Plusieurs autres figures sont lisibles mais n’ont pas de légende ou de libellé d’axe explicite; cela est relevé ci-dessus plutôt que supposé conforme.

**Figures à retenir pour un rapport de 4–6 pages** : fig. 1 (saisonnalité du CA), fig. 3 (concentration Pareto), fig. 9 (ruptures magasin/produit), fig. 11 (comparaison des méthodes IA). La fig. 5 peut remplacer la fig. 3 si l’analyse des marges est prioritaire.

## 11. Application : backend et frontend

### 11.1 Backend FastAPI

Routes lues dans `app/main.py`. Temps mesurés par `curl` sur `127.0.0.1:8000` pendant une exécution réelle, sérialisés en millisecondes. Les temps dépendent de la machine et ne sont pas des garanties de performance.

| Méthode et route | Paramètres / rôle | Code | Temps | Exemple tronqué de réponse |
|---|---|---:|---:|---|
| `GET /` | Informations, période, magasins, produits, rapport de nettoyage; `main.py::accueil` (56–63). | 200 | 27,06 ms | `{"application":"Elite Stock Analytics","periode":["2025-01-01","2025-12-31"],"magasins":["Gabès","Sfax"],...}` |
| `POST /upload` | Multipart champ `fichier`; remplace le CSV puis nettoie et réentraîne; `upload` (66–85). **Non appelé**, car la route écrit dans `data/ventes_stock.csv`. | NON TESTÉ | — | Succès documenté dans le code : `message`, `nettoyage`, `scores`. |
| `GET /ventes/mensuel` | CA et variation mensuels; 89–91. | 200 | 7,62 ms | `[{"mois":"2025-01","ca":123303.25,"variation_pct":null}, ...]` |
| `GET /ventes/categories` | CA agrégé par catégorie; 94–97. | 200 | 4,15 ms | `[{"categorie":"Caméras IP","ca":650790.24}, ...]` |
| `GET /ventes/pareto` | CA et cumul par produit; 100–102. | 200 | 6,20 ms | `[{"produit":"Caméra IP 4MP bullet","ca":201775.91,"cumul_pct":11.68}, ...]` |
| `GET /rentabilite` | Quantité, CA, coûts, bénéfice, marge et seuil; 106–109. | 200 | 18,18 ms | `[{"produit":"Caméra IP 4MP bullet","quantite":1383,"ca":201775.91,...}]` |
| `GET /stock/synthese` | Synthèse par magasin-produit; 113–115. | 200 | 93,70 ms | `[{"magasin":"Sfax","produit":"Caméra PTZ 4MP","jours_rupture":67,...}, ...]` |
| `GET /stock/{magasin}/{produit}` | Deux paramètres de chemin; série quotidienne; 118–121. | 200 | 23,98 ms | `[{ "date":"2025-01-01","entrees":0.0,"sorties":5.0,"stock":51.0,...}, ...]` |
| `GET /modele/scores` | Scores et importance; 125–129. | 200 | 2,79 ms | `{"scores":{"Naïve (J-1)":{"MAE":0.854,"RMSE":1.339},...},...}` |
| `GET /prevision/{magasin}/{produit}?jours=14` | Chemin magasin/produit; `jours` par défaut 14, accepté de 1 à 60; 132–137. | 200 | 704,63 ms | `[{"date":"2026-01-01","ventes_prevues":1.98}, ...]` |
| `GET /risque/{magasin}/{produit}` | Stock actuel, délai, décision et projection; 153–156. | 200 | 660,57 ms | `{"stock_actuel":14.0,"seuil_alerte":11.0,"jours_avant_rupture":12,"niveau_risque":"MOYEN",...}` |
| `GET /alertes` | Risques des 30 couples triés par gravité; 140–150. | 200 | **20 407,85 ms** | `[{"magasin":"Sfax","produit":"Switch PoE 8 ports","niveau_risque":"RUPTURE",...}, ...]` |
| `GET /stock/Inconnu/Alimentation%2012V%2010A` | Magasin inconnu, test de validation. | **404 attendu** | 2,11 ms | `{"detail":"Magasin inconnu : Inconnu"}` |

L’API a été lancée sur le port 8000 pour ces mesures, puis arrêtée; le port ne répondait plus après l’arrêt. Toutes les routes GET documentées ont été testées. Un avertissement non bloquant est apparu sur la route stock : `DataFrame.round` ne modifie pas les types datetime (`main.py:121`). Il n’a pas empêché la réponse 200.

Le middleware CORS autorise `http://localhost:5173`, méthodes et en-têtes `*` (`main.py:19–24`). Le chargement initial peuple un état global `ETAT` au démarrage (`main.py:26–34`).

**Risque visible dans `/upload`** : après validation du seul jeu de colonnes obligatoires, le contenu est écrit dans le CSV d’origine avant le nettoyage et l’entraînement (`main.py:74–83`). Un CSV de colonnes valides mais de contenu inutilisable pourrait donc remplacer le fichier avant que la suite échoue. Cette voie n’a pas été exécutée.

### 11.2 Frontend `web/`

Stack déclarée dans `web/package.json` : React + TypeScript + Vite, Tailwind CSS, Recharts, Lucide, Framer Motion, React Router. URL API dans `web/.env`; client et contrats TypeScript dans `web/src/api.ts`. Les paramètres magasin/produit sont encodés avec `encodeURIComponent`.

| Page | Fonctionnalités principales constatées |
|---|---|
| `/` | CA, marge, alertes, MAE et graphe mensuel. |
| `/ventes` | CA mensuel, catégories, Pareto, export CSV. |
| `/rentabilite` | Tableau filtrable/triable, export CSV, drawer produit. |
| `/stock` | Série stock, seuil, KPIs et tableau synthèse exportable. |
| `/prevision` | Sélecteurs, horizon 7–60 jours, exécution de prévision, scores et risque. |
| `/alertes` | Filtres et navigation vers stock/prévision. |
| `/donnees` | Dépôt fichier CSV, progression XHR, résultats, erreurs/toasts. |
| `/a-propos` | Description des modules et coordonnées. |

Les composants partagés sont dans `web/src/components.tsx`; les sélections globales dans `context.tsx`; les appels chargement/erreur dans `hooks.ts`; le routage et layout dans `App.tsx`. Les skeletons et un bouton de nouvelle tentative sont présents. Les états de chargement et messages d’erreur ont un traitement explicite dans `api.ts` et `pages.tsx`. La feuille de style désactive ou réduit animations/transitions si `prefers-reduced-motion` est activé (`styles.css:501`). Les boutons d’icônes et sélecteurs portent des `aria-label`.

Tests exécutés dans une copie temporaire de `web/` afin de ne pas créer `dist/` ni mettre à jour le cache TypeScript du projet :

| Commande | Résultat exact |
|---|---|
| `npm run build` | code de sortie 0; `tsc -b` et Vite réussis; **2 366 modules transformés**; build Vite en 5,04 s. |
| `npm test` | code de sortie 0; **1 fichier de test passé, 2 tests passés**; durée Vitest 0,658 s. |

Les deux tests de `format.test.ts` vérifient le formatage TND français et le téléchargement CSV avec révocation différée de l’URL. Il n’y a pas de test Python trouvé (`test_*.py`, `*_test.py` ou répertoire `tests/` hors dépendances). Le parcours réussi de dépôt CSV n’a pas été essayé pour ne pas modifier le CSV source; `/upload` n’a donc pas de validation end-to-end dans cette analyse.

## 12. Conformité aux exigences et au barème

| Exigence | Respectée (oui/non) | Preuve |
|---|---|---|
| CSV importé avec pandas; `head`, `tail`, `shape`, `info`, `describe`, types, valeurs manquantes. | Oui | Notebook cellules 3–7; code d’exploration généré dans `scripts/construire_notebook.py` lignes 46–55. |
| Nettoyage des doublons, manquants et formats avec justification. | Oui | `app/analyse.py::nettoyer` lignes 24–66; notebook cellules 11–12; résultats 11 020 → 10 950 lignes. |
| Au moins deux vecteurs NumPy et calculs vectorisés. | Oui | Vecteurs `q`, `p`, `r`, `c` taille (10 950,), produit élément par élément, `np.cumsum`, `np.diff`, `np.where`, etc.; `app/analyse.py` lignes 73–80 et 91–149. |
| Tableau de synthèse et au moins quatre résultats commentés. | Oui | Tableau mensuel notebook cellule 16; CA total, bénéfice, Pareto, stockout, scores commentés dans cellules 18–49. |
| Au moins trois figures avec titre, axes, unités, légende et interprétation. | Oui, mais à compléter sur certaines figures | Figures 1, 3, 4, 10 et 11 répondent le mieux aux critères; descriptions et défauts détaillés section 10; interprétations en cellules 18, 22, 26, 42, 44. |
| Notebook exécutable. | Oui | Réexécution nbconvert réussie, code 0, 34,32 s, 50 cellules; original non écrasé. |
| CSV fourni. | Oui | `data/ventes_stock.csv` et `data/produits.csv`. |
| Figures exportées. | Oui | 12 PNG dans `figures/`, produites par `sauver` (`scripts/construire_notebook.py:39–42`). |
| Exploration et nettoyage du CSV (4 points du barème). | Oui, éléments probants présents | Mesures brutes, compteurs de nettoyage, justifications et lignes finales; sections 3–4. |
| Vecteurs NumPy et justesse des calculs (5 points). | Oui, calculs observés | Formules, fonctions et rapprochement stock détaillés sections 5–9. |
| Qualité des figures et tableaux (5 points). | Partiellement | 12 figures interprétées, mais axes/legendes manquent sur plusieurs exports; section 10. |
| Interprétation scientifique (4 points). | Partiellement | Interprétations numériques présentes; quelques causalités suggérées sont non démontrées et limites de simulation à expliciter. |
| Qualité notebook/rapport (2 points). | Partiellement | Notebook exécutable et structuré; tests Python absents; ce fichier est une analyse préparatoire, pas le rapport académique final. |

Ce tableau établit la présence des preuves, pas une note attribuée par l’enseignant.

## 13. Qualité du code et limites scientifiques

### 13.1 Points forts et faiblesses observables

**Points forts**

- `app/analyse.py` sépare nettoyage, préparation, agrégats, rentabilité et stock; ces fonctions sont réutilisées par le backend.
- Calculs numériques de CA, marge, Pareto, variation, stock et erreurs vectorisés avec pandas/NumPy.
- Découpe temporelle plutôt qu’aléatoire; variables retardées et moyennes mobiles sont décalées d’un jour.
- Réponses API typées côté frontend; segments URL magasins/produits encodés; backend retourne 404 pour magasin/produit inconnu.
- Le notebook comporte des interprétations, sauvegarde ses figures dans `figures/`, et a passé une exécution complète.

**Faiblesses et risques constatés**

- Aucun test Python n’a été trouvé. Les tests web sont deux tests unitaires de formatage/export; aucun test d’intégration de pages ou de contrat API dans le projet.
- `/alertes` calcule le risque pour 30 couples en appelant plusieurs prévisions récursives; mesure observée : **20,41 s**. La génération une par une est visible dans `main.py:143–150`.
- `/upload` écrit d’abord le fichier source et réentraîne le modèle ensuite (`main.py:79–85`); validation limitée aux noms de colonnes avant écriture. C’est le principal risque d’écrasement/perte de données repéré.
- `app/analyse.py::rentabilite` ne protège pas le seuil si la marge unitaire est nulle ou négative (`np.ceil(ff / marge_unitaire)`, lignes 120–123). Pas d’erreur sur les 15 produits actuels, dont toutes les marges unitaires sont positives.
- Les fichiers CSV et le catalogue ne sont pas accompagnés d’un schéma de validation dédié; un CSV très incomplet peut provoquer des erreurs de traitement après son écriture.
- Le notebook ne possède pas d’environnement verrouillé par versions; `requirements.txt` utilise des bornes larges. Les versions constatées sont celles de `.venv` le jour du test.
- La source du notebook est aussi régénérable par `scripts/construire_notebook.py`, qui écrase le fichier notebook destination quand exécuté (ligne finale du script). Il faut sauvegarder le notebook avant de régénérer.
- L’API produit un avertissement pandas sur `.round(2)` appliqué à une colonne date dans `GET /stock/{magasin}/{produit}`; comportement HTTP correct, mais l’arrondi de la date est sans effet.
- Le stock et les délais sont exposés par des endpoints synchrones; le coût de calcul des alertes peut retarder la page qui les attend.

### 13.2 Limites scientifiques

- **Simulation** : toutes les observations sont synthétiques (`generer_donnees.py`, lignes 2–3); la distribution et les effets proviennent des règles du générateur et de la graine 42. Les résultats ne décrivent pas une entreprise observée.
- **Demande censurée** : `vendu = min(demande, disponible)` (`generer_donnees.py:81`). Pendant une rupture, les ventes observées sont plafonnées par le stock; elles sous-estiment alors la demande potentielle et peuvent entraîner des prévisions basses.
- **Seuils non différenciés** : `seuil_alerte` est défini par produit dans `produits.csv`, puis joint pour les deux magasins. L’intensité de demande varie pourtant entre Gabès et Sfax.
- **Commandes en cours absentes de la projection** : le CSV contient les entrées effectivement reçues mais pas le stock des commandes en attente/date promise. `risque_rupture` projette `stock_actuel − cumul(prévisions)` sans ajouter de réceptions futures (`modele.py:127–129`).
- **Corrélation ≠ causalité** : r = −0,76 entre log(coût) et marge est calculé sur seulement 15 références; r = −0,03 entre délai nominal et jours de rupture sur 30 groupes. Ni l’un ni l’autre ne démontre un mécanisme causal.
- **Validation IA limitée** : un seul découpage, novembre–décembre 2025; aucune validation croisée, comparaison multi-années ou intervalle d’incertitude constaté.
- **Évaluation un pas vs prévision récursive** : pendant le test, les retards/moyennes mobiles des jours de test sont calculés à partir des ventes précédentes observées. La route `/prevision`, elle, réinjecte ses prédictions dans les jours suivants (`modele.py:97–117`). Les scores de test ne mesurent donc pas directement l’erreur à horizon récursif 14–60 jours.
- **Variables catégorielles codées en entiers** : `produit_code` et `magasin_code` sont des nombres utilisés par le Random Forest comme variables numériques, pouvant créer un ordre artificiel entre catégories.
- **Projection simplifiée** : dernier prix maintenu constant, remise fixée à 0, absence de promotions futures; la prévision est bornée à zéro. Ces hypothèses sont explicites dans `modele.py:97–116`.
- **Mois de longueur différente** : l’indice saisonnier est CA mensuel divisé par la moyenne des CA mensuels; il n’est pas normalisé par jour ouvré/calendaire.

## 14. Annexes

### 14.1 Statistiques `describe()` du CSV brut

Sortie de `brut.describe()` (notebook cellule 6), arrondie à deux décimales :

| Colonne numérique | Count | Moyenne | Écart-type | Min | Q1 | Médiane | Q3 | Max |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| `quantite_vendue` | 11 020 | 0,97 | 1,33 | −3,00 | 0,00 | 1,00 | 1,00 | 10,00 |
| `prix_unitaire` | 10 995 | 267,67 | 228,30 | 45,00 | 88,40 | 218,40 | 332,80 | 925,60 |
| `remise` | 10 960 | 0,01 | 0,02 | 0,00 | 0,00 | 0,00 | 0,00 | 0,10 |
| `stock_initial` | 11 020 | 18,14 | 17,58 | 0,00 | 6,00 | 13,00 | 24,00 | 113,00 |
| `entrees` | 11 020 | 0,93 | 6,93 | 0,00 | 0,00 | 0,00 | 0,00 | 100,00 |
| `delai_appro_j` | 11 020 | 9,13 | 4,30 | 5,00 | 5,00 | 7,00 | 10,00 | 21,00 |

### 14.2 Valeurs numériques des cellules du notebook exécuté

Cellules répertoriées à partir de la sortie nbconvert. `head(10)` et `tail(5)` affichent des échantillons bruts (cellules 3–4); les lignes d’échantillon sont tronquées ici car elles ne sont pas des agrégats.

| Cellule | Valeurs / résultats numériques affichés |
|---:|---|
| 3 | Dimensions `(11020, 10)`; `head(10)` affiche dix lignes. Première ligne montrée : 2025-07-04, Sfax, Caméra IP 4MP bullet, quantité 6, prix 150,80 TND, remise 0, stock initial 31, entrée 0, délai 7 j. |
| 4 | `tail(5)` affiche cinq lignes; dernière : 2025-02-06, Sfax, Caméra analogique 5MP, quantité 0, prix 85,00 TND, remise 0, stock initial 4, entrée 37, délai 5 j. |
| 5 | `info()`: RangeIndex 11 020; 10 colonnes; 11 020 valeurs non nulles dans 8 colonnes, 10 995 prix, 10 960 remises; 2 `float64`, 4 `int64`, 4 `str`; mémoire 1,3 MB. |
| 6 | `describe()`: statistiques complètes des six variables numériques en annexe 14.1. |
| 7 | 70 doublons exacts; 8 quantités négatives; 25 prix manquants; 60 remises manquantes; 30 libellés produit distincts (15 attendus); 41 dates affichées au format non standard. |
| 8 | Tableau catalogue : 15 produits × 5 colonnes; aucune valeur manquante. Les valeurs sont dans la table des produits et les tableaux de rentabilité/stock. |
| 11 | Lignes `11020 → 10950`; 70 doublons supprimés; 0 valeur manquante restante; 15 produits, 2 magasins; contrôle `365 × 2 × 15 = 10950`. |
| 14 | Taille des vecteurs `(10950,)`; CA 1 727 363 TND; coût d’achat 1 227 079 TND; marge brute 500 284 TND, 29,0 %; remises accordées 17 233 TND. |
| 16 | Tableau mensuel complet en section 6.1 : CA, quantité, marge, variation et indice saisonnier pour les 12 mois. |
| 17 | Figure 1 : un axe. Aucune autre sortie scalaire. |
| 19 | Figure 2; parts : Caméras IP 37,7 %, Enregistreurs 21,7 %, Stockage 14,2 %, Câbles 9,8 %, Réseau/alimentation 8,5 %, analogiques 8,0 %. |
| 21 | Figure 3; `10 produits sur 15 (67%)` pour réaliser 80 % du CA. |
| 24 | Tableau complet rentabilité en section 7; chiffres de bénéfice/marge/seuil et couverture par produit. |
| 25 | Figure 4 : un axe. |
| 27 | Figure 5; corrélation log(coût) / marge : −0,76. |
| 29 | Figure 6; bénéfice net annuel 481 584 TND; frais fixes totaux 18 700 TND. |
| 32 | Contrôle d’un groupe : `Reconstitution exacte : True`. |
| 33 | Figure 7 : quatre axes. |
| 35 | Figure 8; 9 réceptions, maximum 80 unités; ventes moyennes 2,03 u/j. |
| 37 | Figure 9; rupture 8,5 % des jours-produits; corrélation délai/jours de rupture −0,03; huit couples les plus touchés reproduits section 8. |
| 40 | Tableau MAE, RMSE et gain MAE; reproduit section 9.2. |
| 41 | Figure 10 : un axe. |
| 43 | Figure 11 : deux axes. |
| 45 | Figure 12 : un axe; les valeurs d’importance recalculées sont en section 9.3. |
| 48 | Comptes de risque : MOYEN 13, FAIBLE 11, ÉLEVÉ 5, RUPTURE 1; six lignes `commander_maintenant=True`, reproduites section 9.3. |

### 14.3 Sorties de commandes et traces

- Notebook : `jupyter nbconvert --to notebook --execute notebook/analyse_complete.ipynb --output analyse_complete.executed.ipynb --ExecutePreprocessor.timeout=600`; code de sortie **0**, durée **34,32 s**, **50 cellules**, aucune cellule en erreur. La sortie de 1 387 862 octets a été écrite sous `/tmp`; l’avertissement du kernel sur TCP sans chiffrement n’a pas interrompu l’exécution.
- API : les sondes `curl` et leurs codes/temps sont dans le tableau de la section 11.1; magasin inconnu renvoie `404` avec `{"detail":"Magasin inconnu : Inconnu"}`.
- Frontend : `npm run build` et `npm test` réussis dans une copie temporaire; détails exacts section 11.2.
- Empreintes avant validation : ventes `cac31082139b3e3a27c4d347c1041ac5ef7e6c7947d3e9b6d2a4b71765f67477`; produits `2ce0230e7e882a0507c8906f2792b0f5f81e2790562a3dbdc42a30d3e45ec8ec`; modèle `9b80180620da13317a8f8bf36bdd9b9a28bcc3c564c74d40732b6a68617f9cb4`; notebook `c69a55d0ef7fc8ad15bd0cb7a45821c03dd4d755f4e1326401158a819ab707ca`.

