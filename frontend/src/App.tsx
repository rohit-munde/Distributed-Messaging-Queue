import { Network } from 'lucide-react'
import { OrderPanel } from './components/order-service/OrderPanel'
import { BrokerPanel } from './components/dmq-broker/BrokerPanel'
import { InventoryPanel } from './components/inventory-service/InventoryPanel'
import { orderApi } from './services/orderApi'
import { brokerApi } from './services/brokerApi'
import { inventoryApi } from './services/inventoryApi'
import type { PlaygroundApi } from './types/contracts'

const api: PlaygroundApi = {
  order: orderApi(import.meta.env.VITE_ORDER_URL || '/backend/order'),
  broker: brokerApi(import.meta.env.VITE_BROKER_URL || '/backend/broker'),
  inventory: inventoryApi(import.meta.env.VITE_INVENTORY_URL || '/backend/inventory'),
}
const pollInterval = 2000

export function App() {
  return <div className="app">
    <header className="topbar">
      <div className="brand"><div className="brand-icon"><Network size={22} /></div><div><h1>DMQ Playground</h1><p>An IndieDev System Design Project</p></div></div>
      <span className="badge">Live Backend</span>
    </header>
    <main className="workspace">
      <OrderPanel api={api.order} interval={pollInterval} />
      <BrokerPanel api={api.broker} interval={pollInterval} />
      <InventoryPanel api={api.inventory} interval={pollInterval} />
    </main>
  </div>
}
