import http from 'k6/http';
import { sleep, check } from 'k6';
import { BASE_URL, defaultHeaders, checkJsonResponse, randomUser } from '../utils/helpers.js';

/*
 * STRESS TEST
 * ------------
 * Test pour déterminer les limites du système en augmentant
 * progressivement la charge jusqu'à un niveau extrême.
 *
 * Objectif: Identifier le point de rupture et observer comment
 * le système récupère après une surcharge.
 *
 * Phases:
 * 1. Warm-up: 10 VUs (1 min)
 * 2. Charge normale: 50 VUs (2 min)
 * 3. Haute charge: 100 VUs (2 min)
 * 4. Stress: 200 VUs (2 min)
 * 5. Pic extrême: 300 VUs (1 min)
 * 6. Récupération: Descente vers 0 (2 min)
 */

export const options = {
  stages: [
    { duration: '1m', target: 10 },    // Warm-up
    { duration: '2m', target: 50 },    // Charge normale
    { duration: '2m', target: 100 },   // Haute charge
    { duration: '2m', target: 200 },   // Stress
    { duration: '1m', target: 300 },   // Pic extrême
    { duration: '2m', target: 0 },     // Récupération
  ],
  thresholds: {
    http_req_duration: ['p(95)<2000'],  // Seuils plus tolérants pour le stress
    http_req_failed: ['rate<0.15'],     // On accepte jusqu'à 15% d'erreurs
  },
};

export default function () {
  // Mix de requêtes pour simuler une utilisation réaliste

  // 40% - Lecture (GET)
  if (Math.random() < 0.4) {
    const endpoints = [
      '/api/users',
      '/api/products',
      '/api/users/1',
      '/api/products/1',
      '/health',
    ];
    const endpoint = endpoints[Math.floor(Math.random() * endpoints.length)];

    const res = http.get(`${BASE_URL}${endpoint}`, {
      headers: defaultHeaders,
      tags: { operation: 'read' },
    });
    checkJsonResponse(res, `GET ${endpoint}`);
  }

  // 30% - Écriture (POST)
  else if (Math.random() < 0.7) {
    const user = randomUser();
    const res = http.post(
      `${BASE_URL}/api/users`,
      JSON.stringify(user),
      {
        headers: defaultHeaders,
        tags: { operation: 'write' },
      }
    );
    check(res, {
      'Create user - status 201 or 429': (r) => r.status === 201 || r.status === 429,
    });
  }

  // 20% - Login
  else if (Math.random() < 0.9) {
    const res = http.post(
      `${BASE_URL}/api/login`,
      JSON.stringify({ email: 'bob@example.com', password: 'password' }),
      {
        headers: defaultHeaders,
        tags: { operation: 'auth' },
      }
    );
    checkJsonResponse(res, 'Login');
  }

  // 10% - Endpoint instable (pour tester la résilience)
  else {
    const res = http.get(`${BASE_URL}/api/unstable`, {
      headers: defaultHeaders,
      tags: { operation: 'unstable' },
    });
    check(res, {
      'Unstable endpoint responded': (r) => r.status !== 0,
    });
  }

  // Pause courte entre les requêtes
  sleep(Math.random() * 0.5 + 0.1);
}

export function handleSummary(data) {
  console.log('\n========================================');
  console.log('       STRESS TEST - RÉSUMÉ');
  console.log('========================================\n');

  const duration = data.metrics.http_req_duration;
  const failed = data.metrics.http_req_failed;
  const reqs = data.metrics.http_reqs;

  const failRate = failed.values.rate * 100;
  let status = '✅ SUCCÈS';
  if (failRate > 10) status = '⚠️  DÉGRADATION';
  if (failRate > 20) status = '❌ ÉCHEC';

  console.log(`Status: ${status}`);
  console.log('');
  console.log(`📊 Statistiques:`);
  console.log(`   Total requêtes: ${reqs.values.count}`);
  console.log(`   Débit max: ${reqs.values.rate.toFixed(2)} req/s`);
  console.log(`   Taux d'échec: ${failRate.toFixed(2)}%`);
  console.log('');
  console.log(`⏱️  Temps de réponse sous stress:`);
  console.log(`   Moyenne: ${duration.values.avg.toFixed(2)}ms`);
  console.log(`   P95: ${duration.values['p(95)'].toFixed(2)}ms`);
  console.log(`   P99: ${duration.values['p(99)'].toFixed(2)}ms`);
  console.log(`   Max: ${duration.values.max.toFixed(2)}ms`);

  if (duration.values['p(95)'] > 1000) {
    console.log('\n⚠️  Alerte: P95 > 1s - Dégradation des performances détectée');
  }

  return {};
}
