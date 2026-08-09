# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Repo layout

Monorepo for the FitMate service, orchestrated together via a root `docker-compose.yml`:
- `frontend-react/` — React + Vite frontend (current, actively developed)
- `backend/` — Spring Boot (Java), Gradle
- `nginx/` — reverse proxy config, the single entry point in front of frontend + backend
- `frontend/` — legacy pre-React frontend (plain HTML/CSS/JS). Superseded by `frontend-react/`; absent from `docker-compose.yml` and CI, kept for reference only. Don't add new work here.

## Frontend (`frontend-react/`)

React 19 + Vite. ESLint for linting, Vitest + Testing Library + MSW for tests.

- Run locally: `npm run dev` from `frontend-react/`. Lint: `npm run lint`. Test: `npm test` (or `npx vitest run`).
- Layout: `src/pages/<PageName>/` per route, `src/components/` for shared UI, `src/context/` for the Auth/Notification/NotificationToast/Toast providers, `src/hooks/`, `src/api/` (fetch wrappers), `src/utils/`.
- `src/api/request.js` reads the backend base URL from `import.meta.env.VITE_API_URL` — no hardcoded localhost. Local dev (`.env`) points straight at `http://localhost:8080`; the production build (`.env.production`) uses `/api`, proxied by nginx. Both `.env*` files are gitignored, so check them locally rather than assuming a value.
- Auth convention: JWT from `localStorage.getItem('accessToken')` is sent as `Authorization: Bearer <token>` on every request except paths listed in `NO_AUTH_PATHS` (`request.js`). Add new public (no-auth) endpoints there or they'll get an auth header they shouldn't.
- Error convention: `handleResponse()` in `request.js` throws a plain `Error` with `.status` and `.field` attached (not a custom error class) — callers catch and inspect these. A 401 on an authenticated path also dispatches a global `auth:unauthorized` event.
- UI text and code comments are in Korean.

## Backend (`backend/`)

Spring Boot 3.5, Java 25 toolchain, Gradle, Spring Security + JWT (`jjwt`), Spring Data JPA, MySQL, AWS S3 (file uploads).

- Run: `./gradlew bootRun` from `backend/`. Test: `./gradlew test`.
- Requires env vars: `JWT_SECRET`, `MYSQL_DATABASE`/`MYSQL_USER`/`MYSQL_PASSWORD`, `AWS_ACCESS_KEY_ID`/`AWS_SECRET_ACCESS_KEY`/`AWS_S3_REGION`/`AWS_S3_BUCKET` — the app won't start without them.
- The datasource is hardcoded to `jdbc:mysql://mysql:3306/...` (`application.properties`); that hostname only resolves inside the `docker-compose` network. Running `bootRun` standalone needs a MySQL instance reachable as host `mysql` (e.g. via docker-compose, or a local hosts-file alias). The `h2`/`h2-console` settings left in the same file are unused leftovers from an earlier H2-based setup — don't rely on them.
- DB schema is managed via `src/main/resources/schema.sql`, auto-run on startup (`spring.sql.init.mode=always`, `defer-datasource-initialization=true`). JPA DDL auto-generation is disabled (`ddl-auto=none`) — schema changes go in `schema.sql`, not entity annotations.
- Code is organized by domain under `homework.week4` (`Auth`, `User`, `Post`, `Comment`, `Notification`, `Security`, `FileUpload`), each typically with `controller/`, `service/`, `repository/`, `dto/`, `entity/` subpackages.
- `Notification` includes SSE push (`GET /notifications/subscribe`, backed by `SseEmitterRegistry`, with `Last-Event-ID`-based replay of missed notifications on reconnect). nginx has a dedicated proxy config for this route (see `nginx/nginx.conf`) — buffering off, long read timeout — since the standard `/api/` proxy settings would drop idle SSE connections.
- Controllers wrap responses in `ApiResponse<T>` (`{ message, data }`) — match this shape for new endpoints since the frontend's `request.js` expects it.

## Infra

- `docker-compose.yml` (repo root) runs `mysql`, `nginx`, `backend`, `frontend` containers together.
- `nginx/nginx.conf` is the single entry point: `/` → frontend container, `/api/notifications/subscribe` → backend (SSE-tuned settings), `/api/` → backend (everything else, prefix stripped).

## Workflow

Full convention lives in `CONTRIBUTING.md`; summary:
- GitHub Flow: `main` stays deployable; work happens on short-lived `feature/<issue>_<desc>` / `fix/<issue>_<desc>` / `test/<issue>_<desc>` branches, squash-merged via PR.
- Commit messages: `<type>: <설명>` (type in English, description in Korean), e.g. `feat: 로그인 기능 추가`; add `Closes #<issue>` when a commit closes an issue.
- Push to `main` triggers GitHub Actions (`.github/workflows/deploy.yml`): backend build/test → frontend lint/test → SSH deploy to EC2.
