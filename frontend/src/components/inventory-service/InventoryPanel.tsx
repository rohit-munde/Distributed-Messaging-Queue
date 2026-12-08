import { Archive } from 'lucide-react'
import { ErrorText, Metrics, Panel, Section, Table, time } from '../ui/dashboard'
import { usePanel } from '../../hooks/usePanel'
import type { PlaygroundApi, Result } from '../../types/contracts'

const results: Record<Result, string> = {
  processed: 'Processed', duplicate: 'Duplicate', 'insufficient-stock': 'Insufficient stock',
  'unknown-product': 'Unknown product', 'invalid-order-event': 'Invalid order event',
}

export function InventoryPanel({api, interval}: {api: PlaygroundApi['inventory']; interval: number}) {
  const {data, readError} = usePanel(api.read, interval)
  return <Panel title="Inventory Service" label="03 — CONSUMER" icon={<Archive />} state={readError ? 'Unavailable' : data?.consumer.paused ? 'Paused' : data ? 'Listening' : 'Connecting'}>
    <ErrorText text={readError} />
    {!data ? !readError && <p className="empty">Connecting to Inventory Service…</p> : <>
      <Section title="Inventory" extra={<span className="caption">Available / initial</span>}>
        <div className="list-card">{data.stock.map(item => <div className="stock-row" key={item.productId}>
          <div className="stock-top"><strong>{item.name}</strong><span><b key={item.available} className={item.sold ? 'stock-change' : undefined}>{item.available.toLocaleString()}</b> <span className="caption">/ {item.initial.toLocaleString()}</span></span></div>
          <div className="stock-track" role="meter" aria-label={`${item.name} available stock`} aria-valuemin={0} aria-valuemax={item.initial} aria-valuenow={item.available}><span style={{width: `${item.initial ? item.available / item.initial * 100 : 0}%`}} /></div>
          <div className="caption">{item.sold.toLocaleString()} sold</div>
        </div>)}</div>
      </Section>
      <Section title="Consumer"><p className="caption">{data.consumer.id} · {data.consumer.group}</p></Section>
      <Section title="Consumer Statistics">
        <Metrics columns={4} values={[['Received', data.metrics.received], ['Processed', data.metrics.processed], ['Failed attempts', data.metrics.failed], ['Acknowledged', data.metrics.acknowledged]]} />
      </Section>
      <Section title="Processing History">
        <Table headers={['Order ID', 'Product', 'Qty', 'Time', 'Result']} empty={data.history.length ? undefined : 'Processed orders will appear here.'}>
          {data.history.map((h, index) => <tr key={`${h.orderId}-${h.timestamp}-${index}`}><td>{h.orderId}</td><td>{h.product}</td><td>{h.quantity}</td><td>{time(h.timestamp)}</td><td><span className={`badge ${h.result !== 'processed' && h.result !== 'duplicate' ? 'badge-failed' : ''}`}>{results[h.result]}</span></td></tr>)}
        </Table>
      </Section>
    </>}
  </Panel>
}
