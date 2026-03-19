const Database = require('better-sqlite3');
const path = require('path');

const db = new Database(path.join(__dirname, 'database.sqlite'));

// Создаём таблицы при первом запуске
db.exec(`
  CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    phone TEXT UNIQUE NOT NULL,
    name TEXT DEFAULT 'Клиент',
    points INTEGER DEFAULT 0,
    total_spent INTEGER DEFAULT 0,
    level TEXT DEFAULT 'bronze',
    created_at TEXT DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS transactions (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    phone TEXT NOT NULL,
    type TEXT NOT NULL,
    points INTEGER NOT NULL,
    description TEXT,
    created_at TEXT DEFAULT (datetime('now'))
  );
`);

// Получить пользователя (или создать нового)
function getOrCreateUser(phone, name = 'Клиент') {
  let user = db.prepare('SELECT * FROM users WHERE phone = ?').get(phone);
  if (!user) {
    db.prepare('INSERT INTO users (phone, name) VALUES (?, ?)').run(phone, name);
    user = db.prepare('SELECT * FROM users WHERE phone = ?').get(phone);
  }
  return user;
}

// Начислить баллы
function addPoints(phone, points, description) {
  db.prepare('UPDATE users SET points = points + ? WHERE phone = ?').run(points, phone);
  db.prepare('INSERT INTO transactions (phone, type, points, description) VALUES (?, ?, ?, ?)')
    .run(phone, 'credit', points, description);
  return db.prepare('SELECT * FROM users WHERE phone = ?').get(phone);
}

// Списать баллы
function spendPoints(phone, points, description) {
  const user = db.prepare('SELECT * FROM users WHERE phone = ?').get(phone);
  if (!user || user.points < points) return null;
  db.prepare('UPDATE users SET points = points - ? WHERE phone = ?').run(points, phone);
  db.prepare('INSERT INTO transactions (phone, type, points, description) VALUES (?, ?, ?, ?)')
    .run(phone, 'debit', points, description);
  return db.prepare('SELECT * FROM users WHERE phone = ?').get(phone);
}

// Обновить уровень пользователя
function updateLevel(phone, totalSpent) {
  let level = 'bronze';
  if (totalSpent >= 500000) level = 'gold';
  else if (totalSpent >= 150000) level = 'silver';
  db.prepare('UPDATE users SET total_spent = total_spent + ?, level = ? WHERE phone = ?')
    .run(totalSpent, level, phone);
}

// История транзакций (последние 5)
function getHistory(phone) {
  return db.prepare(`
    SELECT * FROM transactions WHERE phone = ?
    ORDER BY created_at DESC LIMIT 5
  `).all(phone);
}

// Все пользователи (для админа)
function getAllUsers() {
  return db.prepare('SELECT * FROM users ORDER BY points DESC').all();
}

module.exports = { getOrCreateUser, addPoints, spendPoints, updateLevel, getHistory, getAllUsers };
