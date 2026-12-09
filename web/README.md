# MediBridge AI — Web client

A futuristic, 3D web front end for the MediBridge FastAPI backend. It uses React 19, three.js / react-three-fiber and Framer Motion, and supports English, Urdu and Sindhi (with RTL).

```powershell
npm install
npm run dev      # http://localhost:5173, proxies /api to http://127.0.0.1:8000
npm test         # unit tests (vitest)
npm run build    # type check + production build in dist/
```

- Start the API first (see the root README). The API's `CORS_ORIGINS` must include `http://localhost:5173`.
- Set `MEDIBRIDGE_API=http://host:port` to proxy to a different backend.
- Each browser gets a random device ID, which gives it its own guest account. Data is stored encrypted on the server and can be erased from **Settings → Delete My Data**.

Full details are in [../docs/IMPLEMENTATION_REPORT.md](../docs/IMPLEMENTATION_REPORT.md) and [../docs/TESTING_REPORT.md](../docs/TESTING_REPORT.md).
