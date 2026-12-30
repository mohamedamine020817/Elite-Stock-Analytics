"""
Interface Streamlit (frontend) : elle interroge le backend FastAPI.

1) Lancer le backend :   uvicorn app.main:app --reload
2) Lancer l'interface :  streamlit run frontend/app_streamlit.py
"""
from urllib.parse import quote
import pandas as pd
import requests
import streamlit as st
import matplotlib.pyplot as plt

API = "http://127.0.0.1:8000"
st.set_page_config(page_title="Elite Stock Analytics", layout="wide")


def get(chemin, **params):
    r = requests.get(API + chemin, params=params, timeout=60)
    r.raise_for_status()
    return r.json()


def url(magasin, produit):
    return f"/{quote(magasin, safe='')}/{quote(produit, safe='')}"


try:
    info = get("/")
except Exception:
    st.error("Backend injoignable. Lance d'abord : uvicorn app.main:app --reload")
    st.stop()

st.title("📹 Elite Stock Analytics")
st.caption(f"Période : {info['periode'][0]} → {info['periode'][1]} · données simulées")

with st.sidebar:
    st.header("Données")
    fichier = st.file_uploader("Charger un nouveau CSV de ventes", type="csv")
    if fichier and st.button("Envoyer et réentraîner"):
        r = requests.post(API + "/upload", files={"fichier": (fichier.name, fichier.getvalue())})
        st.write(r.json())
    with st.expander("Rapport de nettoyage"):
        st.json(info["nettoyage"])

ong1, ong2, ong3, ong4 = st.tabs(["📈 Ventes", "💰 Rentabilité", "📦 Stock", "🤖 Prévision IA"])

# ------------------------------------------------------------------ ventes
with ong1:
    m = pd.DataFrame(get("/ventes/mensuel"))
    c1, c2, c3 = st.columns(3)
    c1.metric("CA annuel (TND)", f"{m['ca'].sum():,.0f}".replace(",", " "))
    meilleur = m.loc[m["ca"].idxmax()]
    c2.metric("Meilleur mois", meilleur["mois"], f"{meilleur['ca']:,.0f} TND".replace(",", " "))
    c3.metric("CA moyen / mois", f"{m['ca'].mean():,.0f}".replace(",", " "))
    st.subheader("Chiffre d'affaires mensuel")
    st.line_chart(m.set_index("mois")["ca"])
    col_a, col_b = st.columns(2)
    with col_a:
        st.subheader("CA par catégorie")
        st.bar_chart(pd.DataFrame(get("/ventes/categories")).set_index("categorie"))
    with col_b:
        st.subheader("Pareto des produits")
        p = pd.DataFrame(get("/ventes/pareto"))
        fig, ax = plt.subplots(figsize=(6, 4))
        ax.bar(range(len(p)), p["ca"] / 1000, color="#4C72B0")
        ax2 = ax.twinx()
        ax2.plot(range(len(p)), p["cumul_pct"], "o-", color="#C44E52")
        ax2.axhline(80, ls="--", color="grey")
        ax.set_xticks(range(len(p)))
        ax.set_xticklabels(p["produit"], rotation=75, fontsize=7)
        ax.set_ylabel("CA (milliers TND)")
        ax2.set_ylabel("CA cumulé (%)")
        fig.tight_layout()
        st.pyplot(fig)

# ------------------------------------------------------------------ rentabilité
with ong2:
    r = pd.DataFrame(get("/rentabilite"))
    st.subheader("Rentabilité par produit (TND)")
    st.dataframe(r[["produit", "quantite", "ca", "cout_variable", "frais_fixes", "benefice",
                    "marge_pct", "seuil_rentabilite_u"]], width="stretch", hide_index=True)
    st.bar_chart(r.set_index("produit")[["ca", "cout_variable", "benefice"]])

# ------------------------------------------------------------------ stock
with ong3:
    c1, c2 = st.columns(2)
    mag = c1.selectbox("Magasin", info["magasins"], key="mag_stock")
    prod = c2.selectbox("Produit", info["produits"], key="prod_stock")
    s = pd.DataFrame(get("/stock" + url(mag, prod)))
    s["date"] = pd.to_datetime(s["date"])
    fig, ax = plt.subplots(figsize=(10, 3.5))
    ax.plot(s["date"], s["stock"], label="Stock fin de jour")
    ax.axhline(s["seuil"].iloc[0], color="red", ls="--", label="Seuil d'alerte")
    ax.fill_between(s["date"], 0, s["stock"].max(), where=s["sous_seuil"], color="red", alpha=0.08,
                    label="Sous le seuil")
    ax.set_ylabel("Unités")
    ax.legend()
    fig.tight_layout()
    st.pyplot(fig)
    k1, k2, k3 = st.columns(3)
    k1.metric("Stock actuel", int(s["stock"].iloc[-1]))
    k2.metric("Jours sous le seuil", int(s["sous_seuil"].sum()))
    k3.metric("Jours en rupture", int(s["rupture"].sum()))
    st.subheader("Synthèse tous produits")
    st.dataframe(pd.DataFrame(get("/stock/synthese")), width="stretch", hide_index=True)

# ------------------------------------------------------------------ IA
with ong4:
    st.subheader("🚨 Alertes de rupture (prévision IA + stock actuel)")
    al = pd.DataFrame(get("/alertes"))
    st.dataframe(al, width="stretch", hide_index=True)

    c1, c2 = st.columns(2)
    mag = c1.selectbox("Magasin", info["magasins"], key="mag_ia")
    prod = c2.selectbox("Produit", info["produits"], key="prod_ia")
    rq = get("/risque" + url(mag, prod))
    st.write(f"**Niveau de risque : {rq['niveau_risque']}** · stock actuel {rq['stock_actuel']:.0f} · "
             f"seuil {rq['seuil_alerte']:.0f} · délai d'appro {rq['delai_appro_j']} j")
    pr = pd.DataFrame(rq["projection"]).set_index("date")
    st.line_chart(pr[["ventes_prevues", "stock_projete"]])

    st.subheader("Performance du modèle (test nov.–déc.)")
    sc = get("/modele/scores")
    st.dataframe(pd.DataFrame(sc["scores"]).T)
    st.bar_chart(pd.Series(sc["importance_variables"], name="importance"))
