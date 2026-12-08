import { useState } from 'react'
import { Box, Play, Plus, Square } from 'lucide-react'
import { Button } from '../ui/button'
import { DetailsLink, ErrorText, Inspector, Metrics, Panel, Section, Table, time } from '../ui/dashboard'
import { usePanel } from '../../hooks/usePanel'
import type { OrderEvent, PlaygroundApi } from '../../types/contracts'

const money = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 })

export function OrderPanel({api, interval, live}: {api: PlaygroundApi['order']; interval: number; live: boolean}) {
  const {data, readError, actionError, busy, act} = usePanel(api.read, interval)
  const [quantities, setQuantities] = useState<Record<string, string>>({})
  const [count, setCount] = useState('10')
  const [rate, setRate] = useState('')
  const [inspect, setInspect] = useState<OrderEvent>()
  const disabled = busy || !!readError
  return <Panel title="Order Service" label="01 — PRODUCER" icon={<Box />} state={readError ? 'Unavailable' : data?.producer.running ? 'Generating' : data ? 'Ready' : 'Connecting'}>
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
      {!live && <Section title="Bulk Order Generator">
        <div className="list-card generator">
          <form onSubmit={e => { e.preventDefault(); void act(() => api.bulk(Number(count))) }}>
            <label htmlFor="bulk-count">Number of orders</label>
            <input id="bulk-count" type="number" min="1" max="250" required value={count} onChange={e => setCount(e.target.value)} />
            <Button type="submit" disabled={disabled}>Generate Orders</Button>
          </form>
          <form onSubmit={e => { e.preventDefault(); void act(() => api.configure({ running: !data.producer.running, rate: Number(rate || data.producer.rate) })) }}>
            <label htmlFor="order-rate">Orders per second</label>
            <input id="order-rate" type="number" min="1" max="10" required disabled={data.producer.running} value={rate || data.producer.rate} onChange={e => setRate(e.target.value)} />
            <Button type="submit" variant="outline" disabled={disabled}>{data.producer.running ? <><Square /> Stop automatic</> : <><Play /> Start automatic</>}</Button>
          </form>
        </div>
      </Section>}
      <Section title="Producer Statistics"><Metrics columns={3} values={[['Orders generated', data.metrics.generated], ['Messages published', data.metrics.published], ['Failed publishes', data.metrics.failed]]} /></Section>
      <Section title="Recent Orders">
        <Table headers={['Order ID', 'Product', 'Qty', 'Time', 'Publish']} empty={data.orders.length ? undefined : 'Place an order to see publishing activity.'}>
          {data.orders.map(({event, publishStatus}) => <tr key={event.orderId}><td><DetailsLink onClick={() => setInspect(event)}>{event.orderId}</DetailsLink></td><td>{data.products.find(p => p.id === event.productId)?.name ?? event.productId}</td><td>{event.quantity}</td><td>{time(event.createdAt)}</td><td><span className="badge">{publishStatus}</span></td></tr>)}
        </Table>
      </Section>
    </>}
    {inspect && <Inspector title={inspect.orderId} onClose={() => setInspect(undefined)}><h3>Order event</h3><pre>{JSON.stringify(inspect, null, 2)}</pre></Inspector>}
  </Panel>
}
