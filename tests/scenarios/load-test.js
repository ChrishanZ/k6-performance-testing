import http from 'k6/http';
import { sleep, check, group } from 'k6';
import { BASE_URL, defaultHeaders, checkJsonResponse, randomUser, randomProduct } from '../utils/helpers.js';

/*
 * LOAD TEST
 * ----------
 * Test de charge standard pour évaluer les performances du système
 * sous une charge normale/attendue.
 *
 * Phases:
 * 1. Ramp-up: Montée progressive de 0 à 50 VUs (2 min)
 * 2. Plateau: Maintien de 50 VUs (5 min)
 * 3. Ramp-down: Descente progressive (1 min)
 */

export const options = {
  stages: [
    { duration: '2m', target: 50 },   // Ramp-up
    { duration: '5m', target: 50 },   // Plateau
    { duration: '1m', target: 0 },    // Ramp-down
  ],
  thresholds: {
    http_req_duration: ['p(95)<500', 'p(99)<1000'],
    http_req_failed: ['rate<0.05'],
    'http_req_duration{group:::Users API}': ['p(95)<400'],
    'http_req_duration{group:::Products API}': ['p(95)<400'],
  },
};

export default function () {
  // Groupe: Users API
  group('Users API', function () {
    // Lister les utilisateurs
    const listRes = http.get(`${BASE_URL}/api/users`, {
      headers: defaultHeaders,
      tags: { name: 'GetUsers' },
    });
    checkJsonResponse(listRes, 'List Users');

    sleep(0.5);

    // Créer un utilisateur
    const newUser = randomUser();
    const createRes = http.post(
      `${BASE_URL}/api/users`,
      JSON.stringify(newUser),
      { headers: defaultHeaders, tags: { name: 'CreateUser' } }
    );

    if (checkJsonResponse(createRes, 'Create User', 201)) {
      const createdUser = JSON.parse(createRes.body).data;

      // Récupérer l'utilisateur créé
      const getRes = http.get(`${BASE_URL}/api/users/${createdUser.id}`, {
        headers: defaultHeaders,
        tags: { name: 'GetUser' },
      });
      checkJsonResponse(getRes, 'Get User');

      sleep(0.3);

      // Mettre à jour l'utilisateur
      const updateRes = http.put(
        `${BASE_URL}/api/users/${createdUser.id}`,
        JSON.stringify({ name: 'Updated Name' }),
        { headers: defaultHeaders, tags: { name: 'UpdateUser' } }
      );
      checkJsonResponse(updateRes, 'Update User');

      sleep(0.3);

      // Supprimer l'utilisateur
      const deleteRes = http.del(`${BASE_URL}/api/users/${createdUser.id}`, null, {
        headers: defaultHeaders,
        tags: { name: 'DeleteUser' },
      });
      checkJsonResponse(deleteRes, 'Delete User');
    }

    sleep(0.5);
  });

  // Groupe: Products API
  group('Products API', function () {
    // Lister les produits
    const listRes = http.get(`${BASE_URL}/api/products`, {
      headers: defaultHeaders,
      tags: { name: 'GetProducts' },
    });
    checkJsonResponse(listRes, 'List Products');

    sleep(0.3);

    // Lister avec filtres
    const filteredRes = http.get(`${BASE_URL}/api/products?minPrice=50&inStock=true`, {
      headers: defaultHeaders,
      tags: { name: 'GetProductsFiltered' },
    });
    checkJsonResponse(filteredRes, 'List Products Filtered');

    sleep(0.3);

    // Récupérer un produit
    const productRes = http.get(`${BASE_URL}/api/products/1`, {
      headers: defaultHeaders,
      tags: { name: 'GetProduct' },
    });
    checkJsonResponse(productRes, 'Get Product');

    sleep(0.5);
  });

  // Groupe: Authentication
  group('Authentication', function () {
    const loginRes = http.post(
      `${BASE_URL}/api/login`,
      JSON.stringify({ email: 'alice@example.com', password: 'password123' }),
      { headers: defaultHeaders, tags: { name: 'Login' } }
    );
    checkJsonResponse(loginRes, 'Login');

    sleep(0.5);
  });

  sleep(1);
}

export function handleSummary(data) {
  console.log('\n========================================');
  console.log('        LOAD TEST - RÉSUMÉ');
  console.log('========================================\n');

  const duration = data.metrics.http_req_duration;
  const failed = data.metrics.http_req_failed;
  const reqs = data.metrics.http_reqs;

  console.log(`📊 Statistiques globales:`);
  console.log(`   Total requêtes: ${reqs.values.count}`);
  console.log(`   Requêtes/sec: ${reqs.values.rate.toFixed(2)}`);
  console.log(`   Taux d'échec: ${(failed.values.rate * 100).toFixed(2)}%`);
  console.log('');
  console.log(`⏱️  Temps de réponse:`);
  console.log(`   Moyenne: ${duration.values.avg.toFixed(2)}ms`);
  console.log(`   Médiane: ${duration.values.med.toFixed(2)}ms`);
  console.log(`   P90: ${duration.values['p(90)'].toFixed(2)}ms`);
  console.log(`   P95: ${duration.values['p(95)'].toFixed(2)}ms`);
  console.log(`   P99: ${duration.values['p(99)'].toFixed(2)}ms`);
  console.log(`   Max: ${duration.values.max.toFixed(2)}ms`);

  return {};
}
