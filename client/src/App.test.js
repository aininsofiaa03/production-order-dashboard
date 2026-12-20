// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import { createPinia } from 'pinia'
import App from './App.vue'

const order = { id: 1, productName: 'Pump', quantity: 12, status: 'Pending', dueDate: '2027-01-10' }
const result = (body, ok = true) => ({ ok, json: async () => body })
const list = (orders = [order]) => ({ orders, pagination: { page: 1, limit: 10, total: orders.length, pages: 1 }, counts: { all: orders.length, Pending: orders.filter(o => o.status === 'Pending').length, 'In Progress': orders.filter(o => o.status === 'In Progress').length, Completed: orders.filter(o => o.status === 'Completed').length } })
let wrapper

beforeEach(() => {
  localStorage.clear()
  document.documentElement.removeAttribute('data-theme')
  window.matchMedia = vi.fn().mockReturnValue({ matches: false })
  HTMLDialogElement.prototype.showModal = function () { this.setAttribute('open', '') }
  HTMLDialogElement.prototype.close = function () { this.removeAttribute('open') }
})
afterEach(() => { wrapper?.unmount(); vi.unstubAllGlobals(); vi.restoreAllMocks() })
async function render(fetchMock) {
  vi.stubGlobal('fetch', fetchMock)
  wrapper = mount(App, { global: { plugins: [createPinia()] }, attachTo: document.body })
  await flushPromises()
}

describe('dashboard UI', () => {
  it('shows a sign-in error for invalid credentials', async () => {
    const fetchMock = vi.fn().mockResolvedValueOnce(result({ authenticated: false })).mockResolvedValueOnce(result({ error: 'Invalid username or password.' }, false))
    await render(fetchMock)
    await wrapper.get('#username').setValue('manager')
    await wrapper.get('#password').setValue('wrong')
    await wrapper.get('form').trigger('submit')
    await flushPromises()
    expect(wrapper.get('[role="alert"]').text()).toBe('Invalid username or password.')
    expect(wrapper.text()).toContain('Sign in')
  })

  it('renders an order and requests an update when Start is clicked', async () => {
    const updated = { ...order, status: 'In Progress' }
    const fetchMock = vi.fn().mockResolvedValueOnce(result({ authenticated: true })).mockResolvedValueOnce(result(list())).mockResolvedValueOnce(result(updated)).mockResolvedValueOnce(result(list([updated])))
    await render(fetchMock)
    expect(wrapper.get('tbody').text()).toContain('Pump')
    expect(wrapper.get('tbody').text()).toContain('Pending')
    await wrapper.get('button.start').trigger('click')
    await flushPromises()
    expect(fetchMock).toHaveBeenCalledWith('/api/orders/1', expect.objectContaining({ method: 'PATCH', body: JSON.stringify({ status: 'In Progress' }) }))
    expect(wrapper.get('tbody').text()).toContain('In Progress')
    expect(wrapper.get('button.complete').text()).toBe('Complete')
  })

  it('submits a new order and displays it in the list', async () => {
    const newOrder = { id: 2, productName: 'Motor', quantity: 5, status: 'Pending', dueDate: '2027-02-01' }
    const fetchMock = vi.fn().mockResolvedValueOnce(result({ authenticated: true })).mockResolvedValueOnce(result(list())).mockResolvedValueOnce(result(newOrder)).mockResolvedValueOnce(result(list([order, newOrder])))
    await render(fetchMock)
    await wrapper.findAll('button').find(button => button.text().includes('New order')).trigger('click')
    await wrapper.get('#product').setValue('Motor')
    await wrapper.get('#quantity').setValue('5')
    await wrapper.get('#due').setValue('2027-02-01')
    await wrapper.get('dialog form').trigger('submit')
    await flushPromises()
    expect(fetchMock).toHaveBeenCalledWith('/api/orders', expect.objectContaining({ method: 'POST', body: JSON.stringify({ productName: 'Motor', quantity: 5, dueDate: '2027-02-01' }) }))
    expect(wrapper.get('tbody').text()).toContain('Motor')
    expect(wrapper.get('dialog').attributes('open')).toBeUndefined()
  })

  it('keeps the form open and shows API errors when creation fails', async () => {
    const fetchMock = vi.fn().mockResolvedValueOnce(result({ authenticated: true })).mockResolvedValueOnce(result(list())).mockResolvedValueOnce(result({ error: 'Quantity must be positive.' }, false))
    await render(fetchMock)
    await wrapper.findAll('button').find(button => button.text().includes('New order')).trigger('click')
    await wrapper.get('#product').setValue('Motor')
    await wrapper.get('#quantity').setValue('1')
    await wrapper.get('#due').setValue('2027-02-01')
    await wrapper.get('dialog form').trigger('submit')
    await flushPromises()
    expect(wrapper.get('dialog [role="alert"]').text()).toBe('Quantity must be positive.')
    expect(wrapper.get('dialog').attributes('open')).toBeDefined()
  })

  it('sends the selected due date to the API', async () => {
    const fetchMock = vi.fn().mockResolvedValueOnce(result({ authenticated: true })).mockResolvedValueOnce(result(list())).mockResolvedValueOnce(result(list([])))
    await render(fetchMock)
    await wrapper.get('#filter-date').setValue('2027-03-01')
    await flushPromises()
    const url = fetchMock.mock.calls.at(-1)[0]
    expect(new URL(url, 'http://localhost').searchParams.get('dueDate')).toBe('2027-03-01')
    expect(wrapper.text()).toContain('No orders match this due date.')
  })
})
