import { defineStore } from 'pinia'
async function api(path, options) {
  const response = await fetch(path, options)
  const data = await response.json()
  if (!response.ok) throw new Error(data.error || 'Request failed.')
  return data
}
export const useOrders = defineStore('orders', {
  state: () => ({ orders: [], counts: { all: 0, Pending: 0, 'In Progress': 0, Completed: 0 }, pagination: { page: 1, pages: 0, total: 0 }, status: '', dueDate: '', sort: 'due_asc', loading: false, error: '' }),
  actions: {
    async load(page = 1) {
      this.loading = true; this.error = ''
      try {
        const query = new URLSearchParams({ page: String(page), limit: '10' })
        query.set('sort', this.sort)
        if (this.status) query.set('status', this.status)
        if (this.dueDate) query.set('dueDate', this.dueDate)
        const result = await api(`/api/orders?${query}`)
        this.orders = result.orders; this.counts = result.counts; this.pagination = result.pagination
      } catch (error) { this.error = error.message } finally { this.loading = false }
    },
    async create(order) { await api('/api/orders', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(order) }); this.status = ''; this.dueDate = ''; await this.load(1) },
    async update(id, status) { await api(`/api/orders/${id}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ status }) }); await this.load(this.pagination.page) }
  }
})
