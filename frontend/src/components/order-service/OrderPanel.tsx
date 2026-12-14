import type { Mode } from '../../App'
import { useState } from 'react'
import { Box, Plus } from 'lucide-react'
import { Button } from '../ui/button'
import { DetailsLink, ErrorText, Inspector, Panel, Section, Table, time } from '../ui/dashboard'
import { usePanel } from '../../hooks/usePanel'
import type { OrderEvent, PlaygroundApi } from '../../types/contracts'

const money = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 })

export function OrderPanel({api, interval, mode}: {mode: Mode; api: PlaygroundApi['order']; interval: number}) {
  const {data, readError, actionError, busy, act} = usePanel(api.read, interval)
  const [quantities, setQuantities] = useState<Record<string, string>>({})
  const [inspect, setInspect] = useState<OrderEvent>()
  const disabled = busy || !!readError
  return <Panel title={mode === 'monolith' ? 'Orders' : 'Order Service'} label={mode === 'monolith' ? 'ORDER MODULE' : 'CHECKOUT'} icon={<Box />} state={readError ? 'Unavailable' : data?.producer.running ? 'Generating' : data ? 'Ready' : 'Connecting'}>
    <ErrorText text={readError || actionError} />
    {!data ? !readError && <p className="empty">Connecting to Order Service…</p> : <>
      <Section title="Product Catalogue" extra={<span className="caption">{data.products.length} products</span>}>
        <div className="list-card">{data.products.map(product => <form className="product-row" key={product.id} onSubmit={e => {
          e.preventDefault()
          void act(() => api.place({productId: product.id, quantity: Number(quantities[product.id] ?? 1)}))
        }}>
          <div><div className="row-title">{product.name}</div><div className="caption">{money.format(product.price)}</div></div>
          <input type="number" min="1" max="9999" required aria-label={`Quantity of ${product.name}`} value={quantities[product.id] ?? '1'} onChange={e => setQuantities({...quantities, [product.id]: e.target.value})} />
          <Button size="sm" type="submit" disabled={disabled}><Plus />Place Order</Button>
        </form>)}</div>
      </Section>
      <Section title="Recent Orders">
        <Table headers={['Result', 'Product', 'Qty', 'Time', 'Order ID']} empty={data.orders.length ? undefined : 'Place an order to see results.'}>
          {data.orders.map(({event, publishStatus, outcome}) => <tr key={event.orderId}><td><span className={outcome === 'out-of-stock' || publishStatus === 'failed' ? 'badge badge-failed' : 'badge'}>{outcome === 'out-of-stock' ? 'Out of stock' : outcome === 'unconfirmed' ? 'Unconfirmed' : outcome ?? publishStatus}</span></td><td>{data.products.find(p => p.id === event.productId)?.name ?? event.productId}</td><td>{event.quantity}</td><td>{time(event.createdAt)}</td><td><DetailsLink onClick={() => setInspect(event)}>{event.orderId.slice(0, 12)}</DetailsLink></td></tr>)}
        </Table>
      </Section>
    </>}
    {inspect && <Inspector title={inspect.orderId} onClose={() => setInspect(undefined)}><h3>Order event</h3><pre>{JSON.stringify(inspect, null, 2)}</pre></Inspector>}
  </Panel>
}
