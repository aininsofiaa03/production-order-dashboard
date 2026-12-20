import { describe, it, expect, beforeEach, afterEach } from 'vitest'
import request from 'supertest'
import { createDatabase } from './db.js'
import { createApp } from './app.js'
let db, app
beforeEach(() => { db = createDatabase(':memory:'); app = createApp(db, { auth: false }) })
afterEach(() => db.close())
describe('orders API', () => {
  it('creates and persists a trimmed order with pending status', async () => {
    const response = await request(app).post('/api/orders').send({ productName: '  Pump  ', quantity: 10, dueDate: '2027-01-10' })
    expect(response.status).toBe(201)
    expect(response.body).toMatchObject({ productName: 'Pump', quantity: 10, status: 'Pending', dueDate: '2027-01-10' })
    const list = await request(app).get('/api/orders')
    expect(list.body.orders).toHaveLength(1)
    expect(list.body.counts.Pending).toBe(1)
  })
  it.each([{ quantity: 0 }, { quantity: 1.5 }, { dueDate: '2027-02-30' }, { productName: '  ' }])('rejects invalid input %j', async invalid => {
    const response = await request(app).post('/api/orders').send({ productName: 'Pump', quantity: 10, dueDate: '2027-01-10', ...invalid })
    expect(response.status).toBe(400)
    expect((await request(app).get('/api/orders')).body.pagination.total).toBe(0)
  })
  it('updates status and handles missing orders', async () => {
    const created = await request(app).post('/api/orders').send({ productName: 'Pump', quantity: 1, dueDate: '2027-01-10' })
    expect((await request(app).patch(`/api/orders/${created.body.id}`).send({ status: 'In Progress' })).body.status).toBe('In Progress')
    expect((await request(app).patch('/api/orders/999').send({ status: 'Completed' })).status).toBe(404)
    expect((await request(app).patch('/api/orders/1').send({ status: 'Unknown' })).status).toBe(400)
  })
  it('paginates, filters, and orders by due date', async () => {
    for (const dueDate of ['2027-02-01', '2027-01-01']) await request(app).post('/api/orders').send({ productName: 'Item', quantity: 1, dueDate })
    const list = await request(app).get('/api/orders?limit=1&page=1&status=Pending')
    expect(list.body.orders[0].dueDate).toBe('2027-01-01')
    expect(list.body.pagination).toMatchObject({ total: 2, pages: 2 })
    expect((await request(app).get('/api/orders?limit=101')).status).toBe(400)
  })
  it('filters all orders by a valid due date and rejects invalid dates', async () => {
    for (const dueDate of ['2027-01-01', '2027-02-01', '2027-02-01']) await request(app).post('/api/orders').send({ productName: 'Item', quantity: 1, dueDate })
    const response = await request(app).get('/api/orders?dueDate=2027-02-01&limit=1&page=2')
    expect(response.body.pagination.total).toBe(2)
    expect(response.body.orders).toHaveLength(1)
    expect(response.body.orders[0].dueDate).toBe('2027-02-01')
    expect((await request(app).get('/api/orders?dueDate=2027-02-30')).status).toBe(400)
  })

  it('sorts due dates in either direction and rejects unknown sort options', async () => {
    for (const dueDate of ['2027-01-01', '2027-03-01']) await request(app).post('/api/orders').send({ productName: 'Item', quantity: 1, dueDate })
    const response = await request(app).get('/api/orders?sort=due_desc')
    expect(response.body.orders.map(order => order.dueDate)).toEqual(['2027-03-01', '2027-01-01'])
    expect((await request(app).get('/api/orders?sort=invalid')).status).toBe(400)
  })

  it('protects orders until sign in and ends access on sign out', async () => {
    const protectedApp = createApp(db, { sessionSecret: 'test-only-secret' })
    const agent = request.agent(protectedApp)
    expect((await agent.get('/api/orders')).status).toBe(401)
    expect((await agent.post('/api/session').send({ username: 'manager', password: 'wrong' })).status).toBe(401)
    expect((await agent.post('/api/session').send({ username: 'manager', password: 'manager123' })).status).toBe(200)
    expect((await agent.get('/api/orders')).status).toBe(200)
    expect((await agent.delete('/api/session')).status).toBe(204)
    expect((await agent.get('/api/orders')).status).toBe(401)
  })

  it('sets secure cookies when HTTPS is terminated at a trusted proxy', async () => {
    const app = createApp(db, { sessionSecret: 'test-only-secret', secureCookies: true })
    const response = await request(app).post('/api/session').set('X-Forwarded-Proto', 'https').send({ username: 'manager', password: 'manager123' })
    expect(response.status).toBe(200)
    expect(response.headers['set-cookie'][0]).toMatch(/; Secure/i)
  })

})
