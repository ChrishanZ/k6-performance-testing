const express = require('express');
const cors = require('cors');

const app = express();
const PORT = process.env.PORT || 3000;

app.use(cors());
app.use(express.json());

// Base de données simulée en mémoire
let users = [
  { id: 1, name: 'Alice', email: 'alice@example.com', role: 'admin' },
  { id: 2, name: 'Bob', email: 'bob@example.com', role: 'user' },
  { id: 3, name: 'Charlie', email: 'charlie@example.com', role: 'user' },
];

let products = [
  { id: 1, name: 'Laptop', price: 999.99, stock: 50 },
  { id: 2, name: 'Mouse', price: 29.99, stock: 200 },
  { id: 3, name: 'Keyboard', price: 79.99, stock: 150 },
  { id: 4, name: 'Monitor', price: 399.99, stock: 30 },
];

let orders = [];
let nextUserId = 4;
let nextProductId = 5;
let nextOrderId = 1;

// Middleware pour simuler une latence aléatoire
const simulateLatency = (min = 10, max = 100) => {
  return (req, res, next) => {
    const delay = Math.floor(Math.random() * (max - min + 1)) + min;
    setTimeout(next, delay);
  };
};

// Health check
app.get('/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// ============ USERS ENDPOINTS ============

// GET tous les utilisateurs
app.get('/api/users', simulateLatency(), (req, res) => {
  res.json({ data: users, total: users.length });
});

// GET un utilisateur par ID
app.get('/api/users/:id', simulateLatency(), (req, res) => {
  const user = users.find(u => u.id === parseInt(req.params.id));
  if (!user) {
    return res.status(404).json({ error: 'User not found' });
  }
  res.json({ data: user });
});

// POST créer un utilisateur
app.post('/api/users', simulateLatency(), (req, res) => {
  const { name, email, role } = req.body;

  if (!name || !email) {
    return res.status(400).json({ error: 'Name and email are required' });
  }

  const newUser = {
    id: nextUserId++,
    name,
    email,
    role: role || 'user'
  };

  users.push(newUser);
  res.status(201).json({ data: newUser });
});

// PUT modifier un utilisateur
app.put('/api/users/:id', simulateLatency(), (req, res) => {
  const index = users.findIndex(u => u.id === parseInt(req.params.id));
  if (index === -1) {
    return res.status(404).json({ error: 'User not found' });
  }

  users[index] = { ...users[index], ...req.body };
  res.json({ data: users[index] });
});

// DELETE supprimer un utilisateur
app.delete('/api/users/:id', simulateLatency(), (req, res) => {
  const index = users.findIndex(u => u.id === parseInt(req.params.id));
  if (index === -1) {
    return res.status(404).json({ error: 'User not found' });
  }

  const deleted = users.splice(index, 1);
  res.json({ data: deleted[0], message: 'User deleted successfully' });
});

// ============ PRODUCTS ENDPOINTS ============

// GET tous les produits
app.get('/api/products', simulateLatency(), (req, res) => {
  const { minPrice, maxPrice, inStock } = req.query;
  let filtered = [...products];

  if (minPrice) filtered = filtered.filter(p => p.price >= parseFloat(minPrice));
  if (maxPrice) filtered = filtered.filter(p => p.price <= parseFloat(maxPrice));
  if (inStock === 'true') filtered = filtered.filter(p => p.stock > 0);

  res.json({ data: filtered, total: filtered.length });
});

// GET un produit par ID
app.get('/api/products/:id', simulateLatency(), (req, res) => {
  const product = products.find(p => p.id === parseInt(req.params.id));
  if (!product) {
    return res.status(404).json({ error: 'Product not found' });
  }
  res.json({ data: product });
});

// POST créer un produit
app.post('/api/products', simulateLatency(), (req, res) => {
  const { name, price, stock } = req.body;

  if (!name || price === undefined) {
    return res.status(400).json({ error: 'Name and price are required' });
  }

  const newProduct = {
    id: nextProductId++,
    name,
    price: parseFloat(price),
    stock: stock || 0
  };

  products.push(newProduct);
  res.status(201).json({ data: newProduct });
});

// ============ ORDERS ENDPOINTS ============

// GET toutes les commandes
app.get('/api/orders', simulateLatency(50, 150), (req, res) => {
  res.json({ data: orders, total: orders.length });
});

// POST créer une commande
app.post('/api/orders', simulateLatency(100, 300), (req, res) => {
  const { userId, items } = req.body;

  if (!userId || !items || !Array.isArray(items) || items.length === 0) {
    return res.status(400).json({ error: 'userId and items array are required' });
  }

  // Vérifier que l'utilisateur existe
  const user = users.find(u => u.id === userId);
  if (!user) {
    return res.status(404).json({ error: 'User not found' });
  }

  // Calculer le total et vérifier le stock
  let total = 0;
  const orderItems = [];

  for (const item of items) {
    const product = products.find(p => p.id === item.productId);
    if (!product) {
      return res.status(404).json({ error: `Product ${item.productId} not found` });
    }
    if (product.stock < item.quantity) {
      return res.status(400).json({ error: `Insufficient stock for product ${product.name}` });
    }

    product.stock -= item.quantity;
    total += product.price * item.quantity;
    orderItems.push({
      productId: product.id,
      productName: product.name,
      quantity: item.quantity,
      unitPrice: product.price
    });
  }

  const newOrder = {
    id: nextOrderId++,
    userId,
    items: orderItems,
    total: Math.round(total * 100) / 100,
    status: 'pending',
    createdAt: new Date().toISOString()
  };

  orders.push(newOrder);
  res.status(201).json({ data: newOrder });
});

// ============ ENDPOINT LENT (pour tester les timeouts) ============

app.get('/api/slow', (req, res) => {
  const delay = parseInt(req.query.delay) || 2000;
  setTimeout(() => {
    res.json({ message: 'Slow response', delay });
  }, delay);
});

// ============ ENDPOINT AVEC ERREURS ALÉATOIRES ============

app.get('/api/unstable', simulateLatency(), (req, res) => {
  const random = Math.random();
  if (random < 0.1) {
    return res.status(500).json({ error: 'Internal server error' });
  }
  if (random < 0.2) {
    return res.status(503).json({ error: 'Service unavailable' });
  }
  res.json({ message: 'Success', random });
});

// ============ ENDPOINT CPU INTENSIF ============

app.get('/api/compute', simulateLatency(), (req, res) => {
  const iterations = parseInt(req.query.iterations) || 1000000;
  let result = 0;
  for (let i = 0; i < iterations; i++) {
    result += Math.sqrt(i);
  }
  res.json({ result, iterations });
});

// ============ AUTHENTIFICATION SIMULÉE ============

app.post('/api/login', simulateLatency(50, 200), (req, res) => {
  const { email, password } = req.body;

  if (!email || !password) {
    return res.status(400).json({ error: 'Email and password are required' });
  }

  const user = users.find(u => u.email === email);
  if (!user) {
    return res.status(401).json({ error: 'Invalid credentials' });
  }

  // Simuler un token JWT
  const token = Buffer.from(JSON.stringify({ userId: user.id, exp: Date.now() + 3600000 })).toString('base64');

  res.json({
    data: {
      user: { id: user.id, name: user.name, email: user.email, role: user.role },
      token
    }
  });
});

// Error handler
app.use((err, req, res, next) => {
  console.error(err.stack);
  res.status(500).json({ error: 'Something went wrong!' });
});

// 404 handler
app.use((req, res) => {
  res.status(404).json({ error: 'Route not found' });
});

app.listen(PORT, () => {
  console.log(`🚀 API Server running on http://localhost:${PORT}`);
  console.log(`📊 Ready for k6 performance testing!`);
  console.log(`\nEndpoints disponibles:`);
  console.log(`  GET  /health`);
  console.log(`  GET  /api/users`);
  console.log(`  GET  /api/users/:id`);
  console.log(`  POST /api/users`);
  console.log(`  PUT  /api/users/:id`);
  console.log(`  DELETE /api/users/:id`);
  console.log(`  GET  /api/products`);
  console.log(`  GET  /api/products/:id`);
  console.log(`  POST /api/products`);
  console.log(`  GET  /api/orders`);
  console.log(`  POST /api/orders`);
  console.log(`  POST /api/login`);
  console.log(`  GET  /api/slow?delay=2000`);
  console.log(`  GET  /api/unstable`);
  console.log(`  GET  /api/compute?iterations=1000000`);
});
