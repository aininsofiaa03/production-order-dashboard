import { createApp } from './app.js'
import { createDatabase } from './db.js'
const db = createDatabase(process.env.DB_PATH || 'data/orders.sqlite', { seedDemo: process.env.SEED_DEMO === 'true' })
const port = Number(process.env.PORT || 3000)
createApp(db, { serveClient: true, username: process.env.DEMO_USERNAME || 'manager', password: process.env.DEMO_PASSWORD || 'manager123', sessionSecret: process.env.SESSION_SECRET || undefined, secureCookies: process.env.SECURE_COOKIES === 'true' }).listen(port, () => console.log(`Dashboard listening on http://localhost:${port}`))
