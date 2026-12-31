# CoinJar 365 — Multi-User Saving Chart

Built by **Kishan Tiwari** ([GitHub](https://github.com/kishantiwari-dev)) with **Spring Boot 4.1.1**, **Java 21**, animated glass coin jar UI, and per-user isolated jars.

## Real-User Ready Features
- **Every user starts from `0 / 365` (`₹0`):** Each browser receives a unique private `X-Jar-Id` (`cj_...`), isolated on the server under `data/jars/<jarId>.json` (strict regex validation blocks path traversal).
- **Strict Classic 365 Rule:** No custom amounts allowed — cutting Day `N` adds exact `N` into that user's jar (`1 + 2 + ... + 365 = ₹66,795`). Enforced server-side on cut & import.
- **Zero Data Loss on Free Hosts:** Each user's jar is mirrored privately in `localStorage` and automatically rehydrated to Spring Boot if Render restarts/sleeps and clears ephemeral disk. Users can also copy/paste their **Jar Sync Code** across devices.
- **Live Rewards ("Can Buy Right Now"):** 16 items from `₹10 Kurkure Pack` and `₹20 Dairy Milk` up to `₹66,795 Dream Goal Fund`.
- **Production Hardening:** CORS config (`CORS_ALLOWED_ORIGINS`), security headers, sliding-window rate limiting on `/api/savings/**`, client-timezone streak calculation (`X-Client-Date`), and `/api/health`.

## Run Locally
```cmd
set PORT=8085
run.cmd
```
Open **http://localhost:8085**.

## Deploy Split Architecture (Render Backend + Vercel Frontend)
1. **Backend on Render:**
   - Connect this GitHub repo to Render as a **Web Service** (or Blueprint using `render.yaml`).
   - Uses `Dockerfile` (multi-stage Maven + Java 21 JRE Alpine) with `healthCheckPath: /api/health`.
   - Set `CORS_ALLOWED_ORIGINS` to your Vercel URL (default allows `https://*.vercel.app` and `http://localhost:*`).
2. **Frontend on Vercel:**
   - Import the repo on Vercel (`vercel.json` serves `src/main/resources/static`).
   - Set `window.COINJAR_API_BASE` in `src/main/resources/static/config.js` to your live Render URL (e.g. `https://coinjar-365-api.onrender.com`), **or** add a Vercel `/api/:path*` rewrite pointing to Render.
3. **Optional Future Upgrade (Cross-Device Login):**
   - Swap `JsonFileSavingsRepository` for a Spring Data JPA / PostgreSQL implementation of `SavingsRepository` (interface already accepts `jarId`).
