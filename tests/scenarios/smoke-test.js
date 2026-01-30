import http from 'k6/http';
import { sleep } from 'k6';
import { BASE_URL, defaultHeaders, checkJsonResponse } from '../utils/helpers.js';

/*
 * SMOKE TEST
 * -----------
 * Test minimal pour vérifier que le système fonctionne correctement
 * sous une charge très légère (1-2 VUs).
 *
 * Objectif: Valider que l'API répond correctement avant d'exécuter
 * des tests plus intensifs.
 */

export const options = {
  vus: 1,
  duration: '30s',
  thresholds: {
    http_req_duration: ['p(95)<200'],
    http_req_failed: ['rate<0.01'],
  },
};

export default function () {
  // Test du health check
  const healthRes = http.get(`${BASE_URL}/health`);
  checkJsonResponse(healthRes, 'Health Check');

  sleep(1);

  // Test GET users
  const usersRes = http.get(`${BASE_URL}/api/users`, { headers: defaultHeaders });
  checkJsonResponse(usersRes, 'Get Users');

  sleep(1);

  // Test GET products
  const productsRes = http.get(`${BASE_URL}/api/products`, { headers: defaultHeaders });
  checkJsonResponse(productsRes, 'Get Products');

  sleep(1);

  // Test GET un utilisateur spécifique
  const userRes = http.get(`${BASE_URL}/api/users/1`, { headers: defaultHeaders });
  checkJsonResponse(userRes, 'Get User by ID');

  sleep(1);
}

export function handleSummary(data) {
  console.log('\n========================================');
  console.log('        SMOKE TEST - RÉSUMÉ');
  console.log('========================================\n');

  const duration = data.metrics.http_req_duration;
  const failed = data.metrics.http_req_failed;

  console.log(`Durée moyenne des requêtes: ${duration.values.avg.toFixed(2)}ms`);
  console.log(`Durée P95: ${duration.values['p(95)'].toFixed(2)}ms`);
  console.log(`Taux d'échec: ${(failed.values.rate * 100).toFixed(2)}%`);
  console.log(`Total requêtes: ${data.metrics.http_reqs.values.count}`);

  return {};
}
