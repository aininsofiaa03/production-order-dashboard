import express from 'express'
import { resolve } from 'node:path'
import session from 'express-session'
import { randomBytes, timingSafeEqual, createHash } from 'node:crypto'

const statuses = ['Pending', 'In Progress', 'Completed']
const validDate = value => {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false
  const date = new Date(value + 'T00:00:00Z')
  return !Number.isNaN(date.valueOf()) && date.toISOString().slice(0, 10) === value
}
const format = row => ({ id: row.id, productName: row.product_name, quantity: row.quantity, status: row.status, dueDate: row.due_date, createdAt: row.created_at })
export function createApp(db, { serveClient = false, auth = true, sessionSecret = randomBytes(32).toString('hex'), username = 'manager', password = 'manager123', secureCookies = false } = {}) {
  const app = express()
  app.use(express.json())
  if (auth) {
    app.use(session({ secret: sessionSecret, resave: false, saveUninitialized: false, cookie: { httpOnly: true, sameSite: 'lax', secure: secureCookies, maxAge: 8 * 60 * 60 * 1000 } }))
    const equals = (a, b) => timingSafeEqual(createHash('sha256').update(a).digest(), createHash('sha256').update(b).digest())
    app.get('/api/session', (req, res) => res.json({ authenticated: Boolean(req.session.user) }))
    app.post('/api/session', (req, res, next) => {
      const { username: name, password: pass } = req.body ?? {}
      if (typeof name !== 'string' || typeof pass !== 'string' || name.length > 256 || pass.length > 256 || !equals(name, username) || !equals(pass, password)) return res.status(401).json({ error: 'Invalid username or password.' })
      req.session.regenerate(err => {
        if (err) return next(err)
        req.session.user = name
        req.session.save(err => err ? next(err) : res.json({ authenticated: true }))
      })
    })
    app.delete('/api/session', (req, res, next) => req.session.destroy(err => { if (err) return next(err); res.clearCookie('connect.sid'); res.status(204).end() }))
    app.use('/api/orders', (req, res, next) => req.session.user ? next() : res.status(401).json({ error: 'Please sign in to continue.' }))
  }
  app.get('/api/orders', (req, res) => {
    const page = Number(req.query.page ?? 1), limit = Number(req.query.limit ?? 10)
    if (!Number.isSafeInteger(page) || page < 1 || !Number.isSafeInteger(limit) || limit < 1 || limit > 100 || !Number.isSafeInteger((page - 1) * limit)) return res.status(400).json({ error: 'Page must be positive and limit must be between 1 and 100.' })
    const sort = req.query.sort ?? 'due_asc'
    if (!['due_asc', 'due_desc'].includes(sort)) return res.status(400).json({ error: 'Invalid sort option.' })
    const status = req.query.status
    if (status && !statuses.includes(status)) return res.status(400).json({ error: 'Invalid status.' })
    const dueDate = req.query.dueDate
    if (dueDate !== undefined && !validDate(dueDate)) return res.status(400).json({ error: 'Due date must be a valid date in YYYY-MM-DD format.' })
    const clauses = [], params = []
    if (status) { clauses.push('status = ?'); params.push(status) }
    if (dueDate) { clauses.push('due_date = ?'); params.push(dueDate) }
    const where = clauses.length ? `WHERE ${clauses.join(' AND ')}` : ''
    const total = db.prepare(`SELECT COUNT(*) AS count FROM orders ${where}`).get(...params).count
    const rows = db.prepare(`SELECT * FROM orders ${where} ORDER BY due_date ${sort === 'due_desc' ? 'DESC' : 'ASC'}, id ASC LIMIT ? OFFSET ?`).all(...params, limit, (page - 1) * limit)
    const counts = { all: 0, Pending: 0, 'In Progress': 0, Completed: 0 }
    for (const row of db.prepare('SELECT status, COUNT(*) AS count FROM orders GROUP BY status').all()) { counts[row.status] = row.count; counts.all += row.count }
    res.json({ orders: rows.map(format), pagination: { page, limit, total, pages: Math.ceil(total / limit) }, counts })
  })
  app.post('/api/orders', (req, res) => {
    const { productName, quantity, dueDate } = req.body ?? {}
    if (typeof productName !== 'string' || !productName.trim() || productName.trim().length > 120) return res.status(400).json({ error: 'Product name is required and must be at most 120 characters.' })
    if (!Number.isSafeInteger(quantity) || quantity < 1 || quantity > 1000000000) return res.status(400).json({ error: 'Quantity must be a whole number between 1 and 1,000,000,000.' })
    if (!validDate(dueDate)) return res.status(400).json({ error: 'Due date must be a valid date in YYYY-MM-DD format.' })
    const result = db.prepare('INSERT INTO orders (product_name, quantity, due_date) VALUES (?, ?, ?)').run(productName.trim(), quantity, dueDate)
    res.status(201).json(format(db.prepare('SELECT * FROM orders WHERE id = ?').get(result.lastInsertRowid)))
  })
  app.patch('/api/orders/:id', (req, res) => {
    if (!/^[1-9]\d*$/.test(req.params.id) || !Number.isSafeInteger(Number(req.params.id))) return res.status(400).json({ error: 'Invalid order ID.' })
    if (!statuses.includes(req.body?.status)) return res.status(400).json({ error: 'Status must be Pending, In Progress, or Completed.' })
    const result = db.prepare('UPDATE orders SET status = ? WHERE id = ?').run(req.body.status, Number(req.params.id))
    if (!result.changes) return res.status(404).json({ error: 'Order not found.' })
    res.json(format(db.prepare('SELECT * FROM orders WHERE id = ?').get(Number(req.params.id))))
  })
  app.use('/api', (req, res) => res.status(404).json({ error: 'Endpoint not found.' }))
  if (serveClient) { app.use(express.static(resolve('dist'))); app.get('/', (req, res) => res.sendFile(resolve('dist/index.html'))) }
  app.use((err, req, res, next) => { if (err instanceof SyntaxError && 'body' in err) return res.status(400).json({ error: 'Invalid JSON body.' }); console.error(err); res.status(500).json({ error: 'An unexpected error occurred.' }) })
  return app
}
