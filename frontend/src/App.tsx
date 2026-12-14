import { Network } from 'lucide-react'
import { useState } from 'react'
import { OrderPanel } from './components/order-service/OrderPanel'
import { KafkaPanel } from './components/kafka/KafkaPanel'
import { BrokerPanel } from './components/dmq-broker/BrokerPanel'
import { InventoryPanel } from './components/inventory-service/InventoryPanel'
import { brokerApi } from './services/brokerApi'
import { request } from './services/http'
import type { PlaygroundApi } from './types/contracts'

const stages = {
  monolith: ['Monolith', 'Order → local stock check', 'One application and one database keep calls simple. Deploying or scaling either module means moving both together. Try ordering 101 units.'],
  rest: ['REST services', 'Order → HTTP → Inventory', 'Each service can scale independently. Stop Inventory and place an order to see how a synchronous call depends on its availability.'],
  dmq: ['Custom DMQ', 'Order → DMQ → Inventory', 'Stop Inventory and place an order. Restart it to watch pending deliveries drain. The broker tracks acknowledgments, but the order receives no stock decision.'],
  kafka: ['Kafka', 'Order → orders → Inventory → inventory-results → Order', 'Consumers track offsets and can replay retained events. Order more than the available stock to see the rejection travel back. The demo uses one broker.'],
}
export type Mode = keyof typeof stages
const order = import.meta.env.VITE_ORDER_URL || '/backend/order'
const inventory = import.meta.env.VITE_INVENTORY_URL || '/backend/inventory'
const broker = brokerApi(import.meta.env.VITE_BROKER_URL || '/backend/broker')

function services(mode: Mode): PlaygroundApi {
  return {
    broker,
    order: {
      read: () => request(order, '/api/v1/playground?mode=' + mode),
      place: input => request(order, '/api/v1/orders?mode=' + mode, 'POST', input),
    },
    inventory: {
      read: () => mode === 'monolith'
        ? request(order, '/api/v1/playground/local-stock')
        : request(inventory, '/api/v1/playground?mode=' + mode),
    },
  }
}

const modes = Object.keys(stages) as Mode[]
const clients = modes.map(services)

export function App() {
  const [index, setIndex] = useState(0)
  const mode = modes[index]
  const api = clients[index]
  const direct = index < 2
  return <div className="app">
    <header className="topbar">
      <div className="brand"><div className="brand-icon"><Network size={22} /></div><h1>DMQ Playground</h1></div>
      <nav className="levels" aria-label="Architecture">
        {modes.map((key, n) => <button key={key} aria-pressed={n === index} onClick={() => setIndex(n)}>{n + 1}. {stages[key][0]}</button>)}
      </nav>
    </header>
    <section className="lesson"><strong>{stages[mode][1]}</strong><p>{stages[mode][2]}</p></section>
    <main key={mode} className={'workspace' + (direct ? ' direct' : '')}>
      <OrderPanel mode={mode} api={api.order} interval={2000} />
      {mode === 'dmq' && <BrokerPanel api={api.broker} interval={2000} />}
      {mode === 'kafka' && <KafkaPanel interval={2000} />}
      <InventoryPanel mode={mode} api={api.inventory} interval={2000} />
    </main>
  </div>
}
