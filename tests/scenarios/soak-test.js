import http from 'k6/http';
import { sleep, check, group } from 'k6';
import { BASE_URL, defaultHeaders, checkJsonResponse, randomUser, randomProduct } from '../utils/helpers.js';
import { Trend, Counter } from 'k6/metrics';

/*
 * SOAK TEST (Endurance Test)
 * ---------------------------
 * Test d'endurance pour détecter les problèmes qui n'apparaissent
 * qu'après une utilisation prolongée.
 *
 * Objectif: Identifier les fuites de mémoire, dégradation progressive,
 * épuisement des ressources, etc.
 *
 * Durée: Version courte pour la démo (15 min)
 * En production, ce test devrait durer plusieurs heures (2-8h).
 *
 * Note: Pour un vrai soak test, utilisez:
 * k6 run --duration 4h tests/scenarios/soak-test.js
 */

// Métriques personnalisées pour suivre la dégradation dans le temps
const responseTimeTrend = new Trend('response_time_over_time');
const memoryLeakIndicator = new Counter('potential_memory_issues');

export const options = {
  stages: [
    { duration: '2m', target: 30 },   // Ramp-up
    { duration: '10m', target: 30 },  // Charge soutenue (version courte)
    { duration: '3m', target: 0 },    // Ramp-down
  ],
  thresholds: {
    http_req_duration: ['p(95)<500', 'p(99)<1000'],
    http_req_failed: ['rate<0.02'],  // Seuil strict pour soak test
    response_time_over_time: ['p(95)<600'],
  },
};

// Pour suivre les performances au fil du temps
let iterationCount = 0;
let phaseStartTime = Date.now();

export default function () {
  iterationCount++;

  // Toutes les 100 itérations, log les stats (pour détecter la dégradation)
  if (iterationCount % 100 === 0) {
    const elapsed = (Date.now() - phaseStartTime) / 1000 / 60;
    console.log(`[${elapsed.toFixed(1)} min] Iteration ${iterationCount}`);
  }

  // Scénario de navigation utilisateur typique
  group('User Session Simulation', function () {
    // 1. Login
    const loginRes = http.post(
      `${BASE_URL}/api/login`,
      JSON.stringify({ email: 'alice@example.com', password: 'password' }),
      { headers: defaultHeaders, tags: { name: 'Login' } }
    );
    const loginOk = checkJsonResponse(loginRes, 'Login');
    responseTimeTrend.add(loginRes.timings.duration);

    if (!loginOk) return;

    sleep(0.5);

    // 2. Consulter le profil
    const profileRes = http.get(`${BASE_URL}/api/users/1`, {
      headers: defaultHeaders,
      tags: { name: 'GetProfile' },
    });
    checkJsonResponse(profileRes, 'Get Profile');
    responseTimeTrend.add(profileRes.timings.duration);

    sleep(0.3);

    // 3. Parcourir les produits
    const productsRes = http.get(`${BASE_URL}/api/products`, {
      headers: defaultHeaders,
      tags: { name: 'BrowseProducts' },
    });
    checkJsonResponse(productsRes, 'Browse Products');
    responseTimeTrend.add(productsRes.timings.duration);

    sleep(0.3);

    // 4. Voir un produit spécifique
    const productId = Math.floor(Math.random() * 4) + 1;
    const productRes = http.get(`${BASE_URL}/api/products/${productId}`, {
      headers: defaultHeaders,
      tags: { name: 'ViewProduct' },
    });
    checkJsonResponse(productRes, 'View Product');
    responseTimeTrend.add(productRes.timings.duration);

    sleep(0.3);

    // 5. Parfois créer une commande (10% des sessions)
    if (Math.random() < 0.1) {
      const orderRes = http.post(
        `${BASE_URL}/api/orders`,
        JSON.stringify({
          userId: 1,
          items: [{ productId: productId, quantity: 1 }],
        }),
        { headers: defaultHeaders, tags: { name: 'CreateOrder' } }
      );

      // Si erreur de stock, ce n'est pas une vraie erreur
      check(orderRes, {
        'Order created or stock issue': (r) => r.status === 201 || r.status === 400,
      });
      responseTimeTrend.add(orderRes.timings.duration);
    }

    // 6. Voir ses commandes
    const ordersRes = http.get(`${BASE_URL}/api/orders`, {
      headers: defaultHeaders,
      tags: { name: 'ViewOrders' },
    });
    checkJsonResponse(ordersRes, 'View Orders');
    responseTimeTrend.add(ordersRes.timings.duration);

    // Détecter les temps de réponse anormalement longs (possible fuite mémoire)
    if (ordersRes.timings.duration > 1000) {
      memoryLeakIndicator.add(1);
    }
  });

  // Pause entre les sessions utilisateur
  sleep(Math.random() * 2 + 1);
}

export function handleSummary(data) {
  console.log('\n========================================');
  console.log('        SOAK TEST - RÉSUMÉ');
  console.log('========================================\n');

  const duration = data.metrics.http_req_duration;
  const failed = data.metrics.http_req_failed;
  const reqs = data.metrics.http_reqs;
  const customDuration = data.metrics.response_time_over_time;

  const failRate = failed.values.rate * 100;

  console.log(`📊 Statistiques globales:`);
  console.log(`   Durée du test: ~15 minutes`);
  console.log(`   Total requêtes: ${reqs.values.count}`);
  console.log(`   Débit moyen: ${reqs.values.rate.toFixed(2)} req/s`);
  console.log(`   Taux d'échec: ${failRate.toFixed(2)}%`);
  console.log('');
  console.log(`⏱️  Temps de réponse (global):`);
  console.log(`   Moyenne: ${duration.values.avg.toFixed(2)}ms`);
  console.log(`   P95: ${duration.values['p(95)'].toFixed(2)}ms`);
  console.log(`   P99: ${duration.values['p(99)'].toFixed(2)}ms`);
  console.log(`   Max: ${duration.values.max.toFixed(2)}ms`);
  console.log('');

  // Analyse de la stabilité
  console.log(`🔍 Analyse de stabilité:`);

  if (customDuration) {
    const p95Variation = customDuration.values['p(95)'] / duration.values['p(95)'];
    console.log(`   Ratio P95 custom/global: ${p95Variation.toFixed(2)}`);

    if (p95Variation > 1.5) {
      console.log('   ⚠️  Dégradation des performances détectée au fil du temps');
    } else {
      console.log('   ✅ Performances stables');
    }
  }

  const memoryIssues = data.metrics.potential_memory_issues;
  if (memoryIssues && memoryIssues.values.count > 10) {
    console.log(`   ⚠️  ${memoryIssues.values.count} requêtes avec temps > 1s`);
    console.log('   Possible problème de mémoire ou de ressources');
  } else {
    console.log('   ✅ Pas de signes de fuite de mémoire');
  }

  console.log('');
  console.log('💡 Pour un soak test complet, exécutez:');
  console.log('   k6 run --duration 4h tests/scenarios/soak-test.js');

  return {};
}
