# K6 Performance Testing

Tests de performance avec k6 + API Express locale.

## Structure

```
k6-performance-testing/
├── api/
│   └── server.js
├── tests/
│   ├── scenarios/
│   │   ├── smoke-test.js
│   │   ├── load-test.js
│   │   ├── stress-test.js
│   │   ├── spike-test.js
│   │   └── soak-test.js
│   └── utils/
│       └── helpers.js
├── reports/
└── package.json
```

## Installation

### Prérequis

- Node.js (v18+)
- k6

```bash
# macOS
brew install k6

# Windows
choco install k6

# Linux (Debian/Ubuntu)
sudo gpg -k
sudo gpg --no-default-keyring --keyring /usr/share/keyrings/k6-archive-keyring.gpg --keyserver hkp://keyserver.ubuntu.com:80 --recv-keys C5AD17C747E3415A3642D57D77C6C491D6AC1D69
echo "deb [signed-by=/usr/share/keyrings/k6-archive-keyring.gpg] https://dl.k6.io/deb stable main" | sudo tee /etc/apt/sources.list.d/k6.list
sudo apt-get update
sudo apt-get install k6

# Docker
docker pull grafana/k6
```

### Deps

```bash
cd k6-performance-testing
npm install
```

## Utilisation

### 1. Lancer l'API

```bash
npm start
# ou
npm run dev
```

API dispo sur `http://localhost:3000`

### 2. Lancer les tests

```bash
npm run test:smoke      # validation rapide
npm run test:load       # charge normale
npm run test:stress     # trouver les limites
npm run test:spike      # pics soudains
npm run test:soak       # endurance
npm run test:all        # smoke + load + stress
```

## Types de tests

| Test | Durée | VUs | But |
|------|-------|-----|-----|
| Smoke | 30s | 1 | Valider que ca marche |
| Load | ~8min | 0 → 50 → 0 | Perf sous charge normale |
| Stress | ~10min | 10 → 300 → 0 | Trouver le point de rupture |
| Spike | ~4min | 10 → 500 → 10 | Réaction aux pics (Black Friday) |
| Soak | 15min+ | 30 | Détecter les memory leaks |

## Endpoints

| Méthode | Endpoint | Description |
|---------|----------|-------------|
| GET | `/health` | Health check |
| GET | `/api/users` | Liste users |
| GET | `/api/users/:id` | User par id |
| POST | `/api/users` | Créer user |
| PUT | `/api/users/:id` | Update user |
| DELETE | `/api/users/:id` | Delete user |
| GET | `/api/products` | Liste produits |
| GET | `/api/products/:id` | Produit par id |
| POST | `/api/products` | Créer produit |
| GET | `/api/orders` | Liste commandes |
| POST | `/api/orders` | Créer commande |
| POST | `/api/login` | Auth |
| GET | `/api/slow?delay=ms` | Simule latence |
| GET | `/api/unstable` | Erreurs random |
| GET | `/api/compute?iterations=n` | Charge CPU |

## Options

```bash
# Export JSON
k6 run --out json=reports/results.json tests/scenarios/load-test.js

# InfluxDB + Grafana
k6 run --out influxdb=http://localhost:8086/k6 tests/scenarios/load-test.js

# Custom VUs/duration
k6 run --vus 100 --duration 5m tests/scenarios/smoke-test.js

# Autre URL
BASE_URL=https://api.example.com k6 run tests/scenarios/load-test.js
```

## Thresholds

| Métrique | Smoke | Load | Stress | Spike |
|----------|-------|------|--------|-------|
| P95 | <200ms | <500ms | <2000ms | <3000ms |
| Error rate | <1% | <5% | <15% | <30% |

## Docs

- https://k6.io/docs/
- https://k6.io/docs/testing-guides/api-load-testing/
