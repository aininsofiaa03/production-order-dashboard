import { describe, it, expect } from 'vitest'
import { mkdtempSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { createDatabase } from './db.js'

describe('demo seed', () => {
  it('is opt-in and seeds a new database with the sample orders', () => {
    const empty = createDatabase(':memory:')
    expect(empty.prepare('SELECT COUNT(*) AS count FROM orders').get().count).toBe(0)
    empty.close()
    const demo = createDatabase(':memory:', { seedDemo: true })
    expect(demo.prepare('SELECT COUNT(*) AS count FROM orders').get().count).toBe(7)
    demo.close()
  })
  it('does not overwrite or duplicate orders on restart', () => {
    const dir = mkdtempSync(join(tmpdir(), 'dashboard-db-test-'))
    try {
      const path = join(dir, 'test.sqlite')
      let db = createDatabase(path, { seedDemo: true })
      db.prepare("UPDATE orders SET status = 'Completed' WHERE id = 1").run()
      db.close()
      db = createDatabase(path, { seedDemo: true })
      expect(db.prepare('SELECT COUNT(*) AS count FROM orders').get().count).toBe(7)
      expect(db.prepare('SELECT status FROM orders WHERE id = 1').get().status).toBe('Completed')
      db.close()
    } finally { rmSync(dir, { recursive: true, force: true }) }
  })
})
