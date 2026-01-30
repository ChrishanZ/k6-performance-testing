import { check } from 'k6';
import { Rate, Trend, Counter } from 'k6/metrics';

// Métriques personnalisées
export const errorRate = new Rate('errors');
export const successRate = new Rate('success_rate');
export const requestDuration = new Trend('request_duration');
export const requestsCounter = new Counter('total_requests');

// Configuration de base
export const BASE_URL = __ENV.BASE_URL || 'http://localhost:3000';

// Headers communs
export const defaultHeaders = {
  'Content-Type': 'application/json',
  'Accept': 'application/json',
};

// Fonction utilitaire pour vérifier les réponses
export function checkResponse(res, name, expectedStatus = 200) {
  const checks = {
    [`${name} - status is ${expectedStatus}`]: (r) => r.status === expectedStatus,
    [`${name} - response time < 500ms`]: (r) => r.timings.duration < 500,
    [`${name} - has body`]: (r) => r.body && r.body.length > 0,
  };

  const passed = check(res, checks);

  errorRate.add(!passed);
  successRate.add(passed);
  requestDuration.add(res.timings.duration);
  requestsCounter.add(1);

  return passed;
}

// Fonction pour vérifier les réponses JSON
export function checkJsonResponse(res, name, expectedStatus = 200) {
  const basicPassed = checkResponse(res, name, expectedStatus);

  let jsonParsed = false;
  try {
    JSON.parse(res.body);
    jsonParsed = true;
  } catch (e) {
    jsonParsed = false;
  }

  check(res, {
    [`${name} - valid JSON`]: () => jsonParsed,
  });

  return basicPassed && jsonParsed;
}

// Générateurs de données aléatoires
export function randomString(length = 10) {
  const chars = 'abcdefghijklmnopqrstuvwxyz';
  let result = '';
  for (let i = 0; i < length; i++) {
    result += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return result;
}

export function randomEmail() {
  return `user_${randomString(8)}@test.com`;
}

export function randomUser() {
  return {
    name: `User ${randomString(5)}`,
    email: randomEmail(),
    role: Math.random() > 0.5 ? 'user' : 'admin',
  };
}

export function randomProduct() {
  const products = ['Laptop', 'Phone', 'Tablet', 'Watch', 'Camera', 'Headphones'];
  return {
    name: `${products[Math.floor(Math.random() * products.length)]} ${randomString(3)}`,
    price: Math.round(Math.random() * 1000 * 100) / 100,
    stock: Math.floor(Math.random() * 100),
  };
}

// Fonction pour les seuils (thresholds) communs
export function getCommonThresholds() {
  return {
    http_req_duration: ['p(95)<500', 'p(99)<1000'],
    http_req_failed: ['rate<0.01'],
    errors: ['rate<0.1'],
    success_rate: ['rate>0.9'],
  };
}

// Options communes pour les scénarios
export function getScenarioOptions(vus, duration, thresholds = {}) {
  return {
    vus,
    duration,
    thresholds: {
      ...getCommonThresholds(),
      ...thresholds,
    },
  };
}
