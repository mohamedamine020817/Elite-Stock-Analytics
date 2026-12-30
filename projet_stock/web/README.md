# Elite Stock Analytics — interface web

## Lancement local

Depuis `projet_stock/` :

```bash
# Terminal 1 — backend
source .venv/bin/activate && uvicorn app.main:app --reload
```

```bash
# Terminal 2 — frontend
cd web && npm install && npm run dev
# http://localhost:5173
```

L'URL du backend est configurable dans `web/.env` avec `VITE_API_URL`.

## Netlify

Le déploiement calcule les réponses à partir du CSV et du modèle du dépôt avec
le code Python existant. Une fonction Netlify les sert sous `/api`. Les
données sont recalculées à chaque déploiement. L’import CSV et le
réentraînement à la demande restent disponibles avec le backend FastAPI.
