# CodeBench Static Deployment Guide

CodeBench builds as a self-contained static web application hosted on GitHub Pages with no backend servers or external databases required.

## 1. Build Configuration

- [`vite.config.ts`](../vite.config.ts) reads `VITE_BASE_PATH` (defaulting to `/`; set to `/<repository-name>/` for subpath hosting on GitHub Pages).
- Production bundle output is generated into `dist/` by `npm run build` (`tsc -b && vite build`).

## 2. Local Development & Preview

```bash
npm install
npm run dev       # Vite dev server (http://localhost:5173)
npm run build     # Type-check and compile production static assets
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
8. `VITE_BASE_PATH=/<repository-name>/ npm run build`

On pushes to `main`, the `deploy` job uploads `./dist` and publishes it to your configured GitHub Pages environment.
