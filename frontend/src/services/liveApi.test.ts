import assert from 'node:assert/strict'
import { test } from 'node:test'
import { brokerApi } from './brokerApi'
import { inventoryApi } from './inventoryApi'
import { orderApi } from './orderApi'

test('each panel reads its own backend and returns the response', async t => {
  const paths: string[] = []
  t.mock.method(globalThis, 'fetch', async (url: string) => {
    paths.push(url)
    return Response.json({ source: url })
  })

  const results = await Promise.all([
    orderApi('/backend/order').read(),
    brokerApi('/backend/broker').read(),
    inventoryApi('/backend/inventory').read(),
  ])

  assert.deepEqual(paths, ['order', 'broker', 'inventory'].map(service => `/backend/${service}/api/v1/playground`))
  assert.deepEqual(results, paths.map(source => ({ source })))
})

test('a backend connection error reaches the panel', async t => {
  t.mock.method(globalThis, 'fetch', async () => { throw new TypeError('Failed to fetch') })
  await assert.rejects(inventoryApi('/backend/inventory').read(), /Connection failed or timed out/)
})

test('place order sends a POST with the selected product and quantity', async t => {
  const fetch = t.mock.method(globalThis, 'fetch', async () => new Response(null, { status: 201 }))
  await orderApi('/backend/order').place({ productId: 'P001', quantity: 2 })

  const [path, options] = fetch.mock.calls[0].arguments
  assert.equal(path, '/backend/order/api/v1/orders')
  assert.ok(options)
  assert.equal(options.method, 'POST')
  assert.ok(typeof options.body === 'string')
  assert.deepEqual(JSON.parse(options.body), { productId: 'P001', quantity: 2 })
})
