import type { Mode } from '../../App'
import { Archive } from 'lucide-react'
import { ErrorText, Metrics, Panel, Section, Table, time } from '../ui/dashboard'
import { usePanel } from '../../hooks/usePanel'
import type { PlaygroundApi, Result } from '../../types/contracts'

const results: Record<Result, string> = {
  processed: 'Processed', duplicate: 'Duplicate', 'insufficient-stock': 'Insufficient stock',
  'unknown-product': 'Unknown product', 'invalid-order-event': 'Invalid order event',
}

export function InventoryPanel({api, interval, mode}: {mode: Mode; api: PlaygroundApi['inventory']; interval: number}) {
  const {data, readError} = usePanel(api.read, interval)
  return <Panel title={mode === 'monolith' ? 'Local inventory' : 'Inventory Service'} label={mode === 'monolith' ? 'SAME APPLICATION' : 'SHARED STOCK · LEVELS 2–4'} icon={<Archive />} state={readError ? 'Unavailable' : data?.consumer.paused ? 'Paused' : data ? 'Ready' : 'Connecting'}>
    <ErrorText text={readError} />
    {!data ? !readError && <p className="empty">Connecting to Inventory Service…</p> : <>
      <Section title="Inventory" extra={<span className="caption">Available / initial</span>}>
        <div className="list-card">{data.stock.map(item => <div className="stock-row" key={item.productId}>
          <div className="stock-top"><strong>{item.name}</strong><span><b key={item.available} className={item.sold ? 'stock-change' : undefined}>{item.available.toLocaleString()}</b> <span className="caption">/ {item.initial.toLocaleString()}</span></span></div>
          <div className="stock-track" role="meter" aria-label={`${item.name} available stock`} aria-valuemin={0} aria-valuemax={item.initial} aria-valuenow={item.available}><span style={{width: `${item.initial ? item.available / item.initial * 100 : 0}%`}} /></div>
          <div className="caption">{item.sold.toLocaleString()} sold</div>
        </div>)}</div>
      </Section>
      {mode !== 'monolith' && <>
      <Section title="Processing results">
        <Metrics columns={3} values={[[ 'Received', data.metrics.received], ['Processed', data.metrics.processed], ['Failed', data.metrics.failed]]} />
      </Section>
      <Section title="Processing History">
        <Table headers={['Order ID', 'Product', 'Qty', 'Time', 'Result']} empty={data.history.length ? undefined : 'Processed orders will appear here.'}>
          {data.history.map((h, index) => <tr key={`${h.orderId}-${h.timestamp}-${index}`}><td>{h.orderId}</td><td>{h.product}</td><td>{h.quantity}</td><td>{time(h.timestamp)}</td><td><span className={`badge ${h.result !== 'processed' && h.result !== 'duplicate' ? 'badge-failed' : ''}`}>{results[h.result]}</span></td></tr>)}
        </Table>
      </Section>
      </>}
    </>}
  </Panel>
}
