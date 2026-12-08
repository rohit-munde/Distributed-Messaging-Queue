import { useEffect, useState } from 'react'
import { Cable, FlaskConical, Network, RotateCcw } from 'lucide-react'
import { OrderPanel } from './components/order-service/OrderPanel'
import { BrokerPanel } from './components/dmq-broker/BrokerPanel'
import { InventoryPanel } from './components/inventory-service/InventoryPanel'
import { Button } from './components/ui/button'
import { mockSource } from './services/mock/simulation'
import { orderApi } from './services/orderApi'
import { brokerApi } from './services/brokerApi'
import { inventoryApi } from './services/inventoryApi'
import type { PlaygroundApi } from './types/contracts'

const live: PlaygroundApi = {
  order: orderApi(import.meta.env.VITE_ORDER_URL || '/backend/order'),
  broker: brokerApi(import.meta.env.VITE_BROKER_URL || '/backend/broker'),
  inventory: inventoryApi(import.meta.env.VITE_INVENTORY_URL || '/backend/inventory'),
}

export function App() {
  const [mode, setMode] = useState<'mock' | 'live'>(import.meta.env.VITE_DEFAULT_MODE === 'live' ? 'live' : 'mock')
  const [mock] = useState(() => mockSource(localStorage))
  const [revision, setRevision] = useState(0)
  const [warning, setWarning] = useState('')
  useEffect(() => {
    if (mode !== 'mock') return
    const timer = window.setInterval(() => {
      mock.tick()
      setWarning(mock.warning())
    }, 50)
    return () => window.clearInterval(timer)
  }, [mode, mock])

  const api = mode === 'mock' ? mock.api : live
  const interval = mode === 'mock' ? 150 : 2000
  function changeMode(next: 'mock' | 'live') {
    if (next === mode) return
    if (next === 'live') void mock.api.order.read().then(data => mock.api.order.configure({ ...data.producer, running: false }))
    setMode(next)
  }
  return <div className="app">
    <header className="topbar">
      <div className="brand"><div className="brand-icon"><Network size={22} /></div><div><h1>DMQ Playground</h1><p>An IndieDev System Design Project</p></div></div>
      <div className="top-actions">
        <div className="mode-switch" role="group" aria-label="Data source">
          <Button variant={mode === 'mock' ? 'default' : 'outline'} aria-pressed={mode === 'mock'} onClick={() => changeMode('mock')}><FlaskConical /> Mock Mode</Button>
          <Button variant={mode === 'live' ? 'default' : 'outline'} aria-pressed={mode === 'live'} onClick={() => changeMode('live')}><Cable /> Live Backend Mode</Button>
        </div>
        {mode === 'mock' && <Button variant="outline" onClick={() => {
          if (window.confirm('Reset orders, messages, inventory, and mock settings?')) { mock.reset(); setRevision(value => value + 1) }
        }}><RotateCcw /> Reset Demo</Button>}
      </div>
    </header>
    <div className="mode-note" role="status">{mode === 'mock' ? warning || 'Mock Mode · Orders, deliveries, and inventory are simulated in this browser.' : 'Live Backend Mode · Each panel polls its backend independently.'}</div>
    <main className="workspace" key={`${mode}-${revision}`}>
      <OrderPanel api={api.order} interval={interval} live={mode === 'live'} />
      <BrokerPanel api={api.broker} interval={interval} live={mode === 'live'} />
      <InventoryPanel api={api.inventory} interval={interval} live={mode === 'live'} />
    </main>
  </div>
}
