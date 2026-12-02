import { test } from 'node:test'
import assert from 'node:assert/strict'
import { fresh, publish, advance, snapshot, restore, storageKey } from './simulation'

test('publishes in bulk, queues while paused and acknowledges progressively after resuming', () => {
  let state = fresh()
  state.consumer.paused = true
  state = publish(state, Array.from({ length: 3 }, () => ({productId: 'P001', quantity: 2})), 100)
  state = advance(state, 101, 1)
  assert.equal(snapshot(state, 101).broker.metrics.pending, 3)
  assert.equal(state.stock.P001, 1000)
  state.consumer.paused = false
  state = advance(state, 200, 1)
  assert.equal(snapshot(state, 200).broker.metrics.inFlight, 1)
  state = advance(state, 2000, 1)
  assert.equal(state.stock.P001, 998)
  assert.equal(snapshot(state, 2000).broker.metrics.acknowledged, 1)
})

test('captures routing at publish time and deducts only for the inventory delivery', () => {
  let state = publish(fresh(), [{productId: 'P001', quantity: 2}], 100)
  state.model = 'publish-subscribe'
  state = publish(state, [{productId: 'P001', quantity: 3}], 200)
  assert.deepEqual(state.messages.map(m => m.deliveries.length), [1, 3])
  for (let i = 1; i <= 8; i++) state = advance(state, i * 1000, 1)
  assert.equal(state.stock.P001, 995)
  assert.equal(snapshot(state, 8000).broker.metrics.acknowledged, 4)
})

test('records insufficient stock and allows simulated failures without deduction', () => {
  let state = fresh()
  state.stock.P005 = 1
  state = publish(state, [{productId: 'P005', quantity: 2}, {productId: 'P001', quantity: 3}], 100)
  state = advance(advance(state, 200, 1), 1000, 1)
  assert.equal(state.messages[0].deliveries[0].result, 'insufficient-stock')
  state.consumer.failureProbability = 100
  state = advance(advance(state, 1500, 1), 2500, 0)
  assert.equal(state.stock.P005, 1)
  assert.equal(state.stock.P001, 1000)
  assert.equal(snapshot(state, 2500).broker.metrics.failed, 2)
})

test('restores deliveries and deduplication state after refresh', () => {
  let state = publish(fresh(), [{productId: 'P001', quantity: 2}], 100)
  state = advance(advance(state, 200, 1), 1000, 1)
  const storage = new Map([[storageKey, JSON.stringify({...state, producer: {...state.producer, running: true}})]])
  state = restore({getItem: key => storage.get(key) ?? null})
  assert.equal(state.producer.running, false)
  const duplicate = structuredClone(state.messages[0])
  duplicate.deliveries[0].status = 'pending'
  state.messages.push(duplicate)
  state = advance(advance(state, 2000, 1), 3000, 1)
  assert.equal(state.stock.P001, 998)
  assert.equal(state.messages[1].deliveries[0].result, 'duplicate')
})
