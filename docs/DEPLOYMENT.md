# CodeBench Static Deployment Guide

CodeBench builds as a self-contained static web application hosted on GitHub Pages at `/tech-assess/` with no backend servers or external databases required.

## 1. Build & SPA Routing Configuration

- [`vite.config.ts`](../vite.config.ts) reads `VITE_BASE_PATH` (defaulting to `/tech-assess/`).
- [`src/app/App.tsx`](../src/app/App.tsx) derives `BrowserRouter` `basename` from `import.meta.env.BASE_URL` so route resolution matches `/tech-assess/`.
- [`public/404.html`](../public/404.html) and [`index.html`](../index.html) implement GitHub Pages subpath SPA redirection (`pathSegmentsToKeep = 1`), preserving deep links and browser refreshes across routes such as `/tech-assess/practice`, `/tech-assess/assessment`, and `/tech-assess/recruiter/questions/new`.
- Production bundle output is generated into `dist/` by `npm run build` (`tsc -b && vite build`).

## 2. Local Development & Preview

```bash
npm install
npm run dev       # Vite dev server (http://localhost:5173/tech-assess/)
npm run build     # Type-check and compile production static assets into dist/
npm run preview   # Preview compiled static bundle locally
```

## 3. GitHub Actions CI & Pages Deployment

Every push and pull request targeting `main` or `develop` runs [`.github/workflows/deploy.yml`](../.github/workflows/deploy.yml):
1. `npm ci`
2. `npm test`
3. `npm run lint`
4. `npm run lint:eslint`
5. `npm run format:check`
6. `npm run check:docs`
7. `npm run check:hygiene`
8. `VITE_BASE_PATH=/${{ github.event.repository.name }}/ npm run build`

On pushes to `main`, the `deploy` job uploads `./dist` (including `dist/404.html` and `dist/index.html`) and publishes it to your configured GitHub Pages environment.
