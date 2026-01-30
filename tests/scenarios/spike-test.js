import http from 'k6/http';
import { sleep, check } from 'k6';
import { BASE_URL, defaultHeaders, checkJsonResponse } from '../utils/helpers.js';

/*
 * SPIKE TEST
 * -----------
 * Test pour évaluer la réaction du système face à des pics
 * soudains et importants de trafic.
 *
 * Objectif: Vérifier que le système peut gérer des augmentations
 * brutales de charge et récupérer rapidement.
 *
 * Scénario:
 * - Charge normale puis pic soudain à 500 VUs
 * - Retour à la normale et observation de la récupération
 */

export const options = {
  stages: [
    { duration: '30s', target: 10 },   // Charge normale
    { duration: '10s', target: 500 },  // SPIKE! Montée brutale
    { duration: '1m', target: 500 },   // Maintien du pic
    { duration: '10s', target: 10 },   // Retour brutal à la normale
    { duration: '1m', target: 10 },    // Récupération
    { duration: '30s', target: 0 },    // Descente
  ],
  thresholds: {
    http_req_duration: ['p(95)<3000'],  // Seuils très tolérants pendant le spike
    http_req_failed: ['rate<0.30'],     // On accepte jusqu'à 30% d'erreurs
  },
};

// Variables pour suivre les métriques pendant le spike
let spikeStarted = false;
let spikeMetrics = {
  before: { count: 0, errors: 0, totalDuration: 0 },
  during: { count: 0, errors: 0, totalDuration: 0 },
  after: { count: 0, errors: 0, totalDuration: 0 },
};

export default function () {
  // Scénario simple: lecture intensive pendant le spike

  // Health check
  const healthRes = http.get(`${BASE_URL}/health`, {
    headers: defaultHeaders,
    tags: { name: 'HealthCheck' },
  });
  check(healthRes, {
    'Health check OK': (r) => r.status === 200,
  });

  sleep(0.1);

  // Liste des utilisateurs
  const usersRes = http.get(`${BASE_URL}/api/users`, {
    headers: defaultHeaders,
    tags: { name: 'GetUsers' },
  });
  checkJsonResponse(usersRes, 'Get Users');

  sleep(0.1);

  // Liste des produits
  const productsRes = http.get(`${BASE_URL}/api/products`, {
    headers: defaultHeaders,
    tags: { name: 'GetProducts' },
  });
  checkJsonResponse(productsRes, 'Get Products');

  sleep(0.1);

  // Endpoint de calcul (CPU intensif)
  const computeRes = http.get(`${BASE_URL}/api/compute?iterations=10000`, {
    headers: defaultHeaders,
    tags: { name: 'Compute' },
    timeout: '5s',
  });
  check(computeRes, {
    'Compute responded': (r) => r.status === 200 || r.status === 0,
  });

  sleep(0.1);
}

export function handleSummary(data) {
  console.log('\n========================================');
  console.log('        SPIKE TEST - RÉSUMÉ');
  console.log('========================================\n');

  const duration = data.metrics.http_req_duration;
  const failed = data.metrics.http_req_failed;
  const reqs = data.metrics.http_reqs;

  const failRate = failed.values.rate * 100;

  console.log(`📊 Statistiques globales:`);
  console.log(`   Total requêtes: ${reqs.values.count}`);
  console.log(`   Débit moyen: ${reqs.values.rate.toFixed(2)} req/s`);
  console.log(`   Taux d'échec: ${failRate.toFixed(2)}%`);
  console.log('');
  console.log(`⏱️  Temps de réponse:`);
  console.log(`   Moyenne: ${duration.values.avg.toFixed(2)}ms`);
  console.log(`   P50 (médiane): ${duration.values.med.toFixed(2)}ms`);
  console.log(`   P90: ${duration.values['p(90)'].toFixed(2)}ms`);
  console.log(`   P95: ${duration.values['p(95)'].toFixed(2)}ms`);
  console.log(`   P99: ${duration.values['p(99)'].toFixed(2)}ms`);
  console.log(`   Max: ${duration.values.max.toFixed(2)}ms`);
  console.log('');

  // Analyse du comportement pendant le spike
  if (failRate < 10) {
    console.log('✅ Le système a bien géré le spike!');
  } else if (failRate < 30) {
    console.log('⚠️  Dégradation acceptable pendant le spike');
  } else {
    console.log('❌ Le système a eu des difficultés avec le spike');
  }

  if (duration.values.max > 5000) {
    console.log('⚠️  Temps de réponse max > 5s détecté');
  }

  return {};
}
