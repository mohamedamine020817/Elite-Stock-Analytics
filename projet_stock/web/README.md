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
