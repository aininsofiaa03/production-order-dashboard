import { DatabaseSync } from 'node:sqlite'
import { mkdirSync } from 'node:fs'
import { dirname } from 'node:path'
import { demoOrders } from './demo-seed.js'

export function createDatabase(path = 'data/orders.sqlite', { seedDemo = false } = {}) {
  if (path !== ':memory:') mkdirSync(dirname(path), { recursive: true })
  const db = new DatabaseSync(path)
  const isNewDatabase = !db.prepare("SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = 'orders'").get()
  db.exec(`PRAGMA journal_mode = WAL;
    CREATE TABLE IF NOT EXISTS orders (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      product_name TEXT NOT NULL CHECK(length(trim(product_name)) BETWEEN 1 AND 120),
      quantity INTEGER NOT NULL CHECK(quantity > 0),
      status TEXT NOT NULL DEFAULT 'Pending' CHECK(status IN ('Pending','In Progress','Completed')),
      due_date TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    );
    CREATE INDEX IF NOT EXISTS idx_orders_due_date_id ON orders(due_date, id);
    CREATE INDEX IF NOT EXISTS idx_orders_status_due_date ON orders(status, due_date);`)
  if (seedDemo && isNewDatabase) {
    db.exec('BEGIN')
    try {
      const insert = db.prepare('INSERT INTO orders (id, product_name, quantity, status, due_date) VALUES (?, ?, ?, ?, ?)')
      for (const order of demoOrders) insert.run(...order)
      db.exec('COMMIT')
    } catch (error) { db.exec('ROLLBACK'); db.close(); throw error }
  }
  return db
}
