import type { ConsumerConfig, Delivery, InventoryView, Message, Model, OrderEvent, OrderInput, PlaygroundApi, ProducerConfig } from '../../types/contracts'

const catalogue = [
  { id: 'P001', name: 'iPhone 17', price: 82900, initial: 1000 },
  { id: 'P002', name: 'MacBook Pro', price: 169900, initial: 500 },
  { id: 'P003', name: 'AirPods Pro', price: 24900, initial: 2000 },
  { id: 'P004', name: 'Apple Watch', price: 46900, initial: 800 },
  { id: 'P005', name: 'iPad Pro', price: 99900, initial: 600 },
]
const topic = 'orders'
type MockMessage = Message & { payload: OrderEvent }
interface State {
  sequence: number
  model: Model
  producer: ProducerConfig
  consumer: ConsumerConfig
  messages: MockMessage[]
  stock: Record<string, number>
  processed: Record<string, true>
}
export const storageKey = 'dmq-playground-v1'

export function fresh(): State {
  return {
    sequence: 0, model: 'point-to-point',
    producer: { running: false, rate: 2 },
    consumer: { paused: false, delay: 600, failureProbability: 0, id: 'inventory-01', group: 'inventory' },
    messages: [], stock: Object.fromEntries(catalogue.map(p => [p.id, p.initial])), processed: {},
  }
}

export function restore(storage: Pick<Storage, 'getItem'>): State {
  try {
    const saved = storage.getItem(storageKey)
    if (saved) {
      const state: State = JSON.parse(saved)
      if (Array.isArray(state.messages) && state.stock && state.processed && state.consumer && state.producer) {
        return { ...state, producer: { ...state.producer, running: false } }
      }
    }
  } catch {
    // A blocked or invalid localStorage entry can be replaced by a fresh demo.
  }
  return fresh()
}

export function publish(state: State, inputs: OrderInput[], now: number): State {
  const createdAt = new Date(now).toISOString()
  const messages = inputs.map((input, index): MockMessage => {
    if (!catalogue.some(p => p.id === input.productId) || !Number.isInteger(input.quantity) || input.quantity < 1 || input.quantity > 9999) {
      throw new Error('Choose a product and enter a quantity from 1 to 9,999.')
    }
    const id = String(state.sequence + index + 1001)
    const deliveries: Delivery[] = [{ group: state.consumer.group, role: 'inventory', status: 'pending', attempts: 0 }]
    if (state.model === 'publish-subscribe') {
      deliveries.push(
        { group: 'notification', role: 'notification', status: 'pending', attempts: 0 },
        { group: 'audit', role: 'audit', status: 'pending', attempts: 0 },
      )
    }
    const payload: OrderEvent = { ...input, eventId: `EVT-${id}`, eventType: 'ORDER_CREATED', orderId: `ORD-${id}`, createdAt }
    return { id: `MSG-${id}`, topic, model: state.model, publishedAt: createdAt, eventType: payload.eventType, payload, deliveries }
  })
  return { ...state, sequence: state.sequence + messages.length, messages: [...state.messages, ...messages] }
}

export function advance(state: State, now: number, roll: number): State {
  if (state.consumer.paused) return state
  const active = state.messages.findIndex(m => m.deliveries.some(d => d.status === 'in-flight'))
  const index = active >= 0 ? active : state.messages.findIndex(m => m.deliveries.some(d => d.status === 'pending'))
  if (index < 0) return state
  const message = state.messages[index]
  const deliveryIndex = message.deliveries.findIndex(d => d.status === (active >= 0 ? 'in-flight' : 'pending'))
  const current = message.deliveries[deliveryIndex]
  let stock = state.stock
  let processed = state.processed
  let next: Delivery
  if (current.status === 'pending') {
    next = {
      ...current, status: 'in-flight', attempts: current.attempts + 1, startedAt: now,
      dueAt: now + state.consumer.delay,
      consumerId: current.role === 'inventory' ? state.consumer.id : `${current.role}-01`,
    }
  } else {
    if (now < (current.dueAt ?? now)) return state
    const { productId, quantity, orderId } = message.payload
    next = { ...current, completedAt: now, status: 'acknowledged', result: 'processed' }
    if (current.role === 'inventory') {
      if (processed[orderId]) next.result = 'duplicate'
      else if (roll < state.consumer.failureProbability / 100) next.result = 'simulated-failure'
      else if (stock[productId] < quantity) next.result = 'insufficient-stock'
      else {
        stock = { ...stock, [productId]: stock[productId] - quantity }
        processed = { ...processed, [orderId]: true }
      }
      if (next.result === 'insufficient-stock' || next.result === 'simulated-failure') next.status = 'failed'
    }
  }
  const deliveries = message.deliveries.slice()
  deliveries[deliveryIndex] = next
  const messages = state.messages.slice()
  messages[index] = { ...message, deliveries }
  return { ...state, messages, processed, stock }
}

export function snapshot(state: State, now: number) {
  const deliveries = state.messages.flatMap(m => m.deliveries)
  const inventory = deliveries.filter(d => d.role === 'inventory')
  const history = state.messages.flatMap((m): InventoryView['history'] => {
    const delivery = m.deliveries.find(d => d.role === 'inventory')
    if (!delivery?.result || delivery.completedAt === undefined) return []
    const { orderId, productId, quantity } = m.payload
    return [{ orderId, productId, quantity, product: catalogue.find(p => p.id === productId)?.name ?? productId, result: delivery.result, timestamp: new Date(delivery.completedAt).toISOString() }]
  }).reverse().slice(0, 50)
  const groups = new Map([[state.consumer.group, state.consumer.paused ? [] : [state.consumer.id]]])
  for (const delivery of deliveries) {
    if (delivery.role === 'inventory' && (delivery.status === 'pending' || delivery.status === 'in-flight')) {
      groups.set(delivery.group, state.consumer.paused ? [] : [state.consumer.id])
    }
  }
  if (state.model === 'publish-subscribe' || deliveries.some(d => d.role !== 'inventory' && (d.status === 'pending' || d.status === 'in-flight'))) {
    groups.set('notification', state.consumer.paused ? [] : ['notification-01'])
    groups.set('audit', state.consumer.paused ? [] : ['audit-01'])
  }
  const recent = state.messages.slice(-50).reverse()
  return {
    order: {
      products: catalogue, producer: state.producer,
      metrics: { generated: state.messages.length, published: state.messages.length, failed: 0 },
      orders: recent.map(m => ({ event: m.payload, publishStatus: 'published' as const })),
    },
    broker: {
      topic, model: state.model,
      metrics: {
        published: state.messages.length, persisted: state.messages.length,
        pending: deliveries.filter(d => d.status === 'pending').length,
        inFlight: deliveries.filter(d => d.status === 'in-flight').length,
        acknowledged: deliveries.filter(d => d.status === 'acknowledged').length,
        failed: deliveries.filter(d => d.status === 'failed').length,
        rate: state.messages.filter(m => now - Date.parse(m.publishedAt) < 1000).length,
        activeConsumers: new Set([...groups.values()].flat()).size,
      },
      groups: [...groups].map(([name, consumers]) => ({ name, consumers })),
      messages: recent,
    },
    inventory: {
      consumer: state.consumer, history,
      stock: catalogue.map(p => ({ productId: p.id, name: p.name, available: state.stock[p.id], initial: p.initial, sold: p.initial - state.stock[p.id] })),
      metrics: {
        received: inventory.filter(d => d.attempts > 0).length,
        processed: inventory.filter(d => d.result === 'processed').length,
        failed: inventory.filter(d => d.status === 'failed').length,
        acknowledged: inventory.filter(d => d.status === 'acknowledged').length,
      },
    },
  }
}

function randomOrders(count: number): OrderInput[] {
  return Array.from({ length: count }, () => ({
    productId: catalogue[Math.floor(Math.random() * catalogue.length)].id,
    quantity: 1 + Math.floor(Math.random() * 5),
  }))
}

export function mockSource(storage: Storage) {
  let state = restore(storage)
  let nextOrder = 0
  let warning = ''
  function save(next: State) {
    if (next === state) return
    state = next
    try {
      storage.setItem(storageKey, JSON.stringify(state))
      warning = ''
    } catch {
      warning = 'Browser storage is unavailable or full. New changes may be lost on refresh.'
    }
  }
  const api: PlaygroundApi = {
    order: {
      read: async () => snapshot(state, Date.now()).order,
      place: async input => save(publish(state, [input], Date.now())),
      bulk: async count => {
        if (!Number.isInteger(count) || count < 1 || count > 250) throw new Error('Enter a batch size from 1 to 250.')
        save(publish(state, randomOrders(count), Date.now()))
      },
      configure: async producer => {
        nextOrder = Date.now()
        save({ ...state, producer })
      },
    },
    broker: {
      read: async () => snapshot(state, Date.now()).broker,
      configure: async model => save({ ...state, model }),
    },
    inventory: {
      read: async () => snapshot(state, Date.now()).inventory,
      configure: async consumer => {
        const group = consumer.group.trim()
        if (!consumer.id.trim() || !group || ['notification', 'audit'].includes(group)) {
          throw new Error('Enter a consumer ID and an inventory group other than notification or audit.')
        }
        save({ ...state, consumer: { ...consumer, id: consumer.id.trim(), group } })
      },
    },
  }
  return {
    api,
    tick() {
      const now = Date.now()
      if (state.producer.running && now >= nextOrder) {
        save(publish(state, randomOrders(1), now))
        nextOrder = now + 1000 / state.producer.rate
      }
      save(advance(state, now, Math.random()))
    },
    reset() { nextOrder = 0; save(fresh()) },
    warning: () => warning,
  }
}
