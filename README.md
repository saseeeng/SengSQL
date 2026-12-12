# SengSQL

A simple, no-login, browser-based SQL practice playground (inspired by Oracle FreeSQL).

- **Backend:** Java 17+ (built-in HTTP server) + SQLite (`sqlite-jdbc`) — `backend/`
- **Frontend:** Next.js (React, TypeScript) — `frontend/`
- Each browser gets its own private SQLite database (id kept in `localStorage`), pre-loaded with sample tables
  (`employees`, `departments`, `customers`, `products`, `orders`).

## Run with Docker

```bash
docker compose up --build
```
Open http://localhost:3000. Databases persist in the `sengsql-data` volume.

## Run

```powershell
# 1. Backend (port 8080)
cd backend
mvn package            
java -jar target/sengsql.jar


cd frontend
npm install
npm run dev
```


