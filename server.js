const express = require('express');
const sqlite3 = require('sqlite3').verbose();
const path = require('path');

const app = express();
const PORT = 3000;

// Init database
const db = new sqlite3.Database('users.db', (err) => {
  if (err) {
    console.error('Failed to connect to database:', err.message);
  } else {
    console.log('Connected to SQLite database.');
  }
});

// Create users table if it doesn't exist
db.run(`
  CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    full_name TEXT NOT NULL,
    phone TEXT NOT NULL,
    account_number TEXT UNIQUE NOT NULL,
    password TEXT NOT NULL,
    status TEXT DEFAULT 'pending',
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  )
`);

// Middleware
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(express.static(path.join(__dirname, 'public')));

// POST /register — save new user
app.post('/register', (req, res) => {
  const { full_name, phone, account_number, password } = req.body;

  // Basic validation
  if (!full_name || !phone || !account_number || !password) {
    return res.status(400).json({ error: 'All fields are required.' });
  }

  if (!/^\d{4}$/.test(password)) {
    return res.status(400).json({ error: 'Password must be exactly 4 digits (numbers only).' });
  }

  // Check if account number already exists
  db.get('SELECT id FROM users WHERE account_number = ?', [account_number], (err, row) => {
    if (err) {
      return res.status(500).json({ error: 'Database error. Please try again.' });
    }

    if (row) {
      return res.status(409).json({ error: 'Account number already registered.' });
    }

    // Insert user with plain text password
    db.run(
      'INSERT INTO users (full_name, phone, account_number, password) VALUES (?, ?, ?, ?)',
      [full_name, phone, account_number, password],
      function (insertErr) {
        if (insertErr) {
          return res.status(500).json({ error: 'Failed to save user. Please try again.' });
        }
        return res.status(201).json({ success: true });
      }
    );
  });
});

// GET /admin/users — view all registered users including password
app.get('/admin/users', (_req, res) => {
  db.all(
    'SELECT id, full_name, phone, account_number, password, status, created_at FROM users ORDER BY created_at DESC',
    [],
    (err, rows) => {
      if (err) {
        return res.status(500).json({ error: 'Failed to fetch users.' });
      }
      res.json(rows);
    }
  );
});

app.listen(PORT, () => {
  console.log(`Server running at http://localhost:${PORT}`);
});
