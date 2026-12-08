import { useState } from 'react'
import { Archive, Pause, Play } from 'lucide-react'
import { Button } from '../ui/button'
import { ErrorText, Metrics, Panel, Section, Table, time } from '../ui/dashboard'
import { usePanel } from '../../hooks/usePanel'
import type { ConsumerConfig, PlaygroundApi, Result } from '../../types/contracts'

const results: Record<Result, string> = {
  processed: 'Processed', duplicate: 'Duplicate', 'insufficient-stock': 'Insufficient stock', 'simulated-failure': 'Simulated failure',
  'unknown-product': 'Unknown product', 'invalid-order-event': 'Invalid order event',
}

export function InventoryPanel({api, interval, live}: {api: PlaygroundApi['inventory']; interval: number; live: boolean}) {
  const {data, readError, actionError, busy, act} = usePanel(api.read, interval)
  const [draft, setDraft] = useState<Partial<Record<'id' | 'group' | 'delay' | 'failureProbability', string>>>({})
  const disabled = busy || !!readError
  function save(config: ConsumerConfig) { void act(() => api.configure(config)) }
  return <Panel title="Inventory Service" label="03 — CONSUMER" icon={<Archive />} state={readError ? 'Unavailable' : data?.consumer.paused ? 'Paused' : data ? 'Listening' : 'Connecting'}>
    <ErrorText text={readError || actionError} />
    {!data ? !readError && <p className="empty">Connecting to Inventory Service…</p> : <>
      <Section title="Inventory" extra={<span className="caption">Available / initial</span>}>
        <div className="list-card">{data.stock.map(item => <div className="stock-row" key={item.productId}>
          <div className="stock-top"><strong>{item.name}</strong><span><b key={item.available} className={item.sold ? 'stock-change' : undefined}>{item.available.toLocaleString()}</b> <span className="caption">/ {item.initial.toLocaleString()}</span></span></div>
          <div className="stock-track" role="meter" aria-label={`${item.name} available stock`} aria-valuemin={0} aria-valuemax={item.initial} aria-valuenow={item.available}><span style={{width: `${item.initial ? item.available / item.initial * 100 : 0}%`}} /></div>
          <div className="caption">{item.sold.toLocaleString()} sold</div>
        </div>)}</div>
      </Section>
      {live ? <Section title="Consumer"><p className="caption">{data.consumer.id} · {data.consumer.group}</p></Section> : <Section title="Consumer Controls" extra={<Button size="sm" variant="outline" disabled={disabled} onClick={() => save({...data.consumer, paused: !data.consumer.paused})}>{data.consumer.paused ? <><Play /> Resume</> : <><Pause /> Pause</>}</Button>}>
        <form className="controls list-card" onSubmit={e => {
          e.preventDefault()
          save({
            ...data.consumer, id: draft.id ?? data.consumer.id, group: draft.group ?? data.consumer.group,
            delay: Number(draft.delay ?? data.consumer.delay), failureProbability: Number(draft.failureProbability ?? data.consumer.failureProbability),
          })
        }}>
          <label>Processing delay (ms)<input type="number" min="0" max="10000" required value={draft.delay ?? data.consumer.delay} onChange={e => setDraft({...draft, delay: e.target.value})} /></label>
          <label>Failure probability (%)<input type="number" min="0" max="100" required value={draft.failureProbability ?? data.consumer.failureProbability} onChange={e => setDraft({...draft, failureProbability: e.target.value})} /></label>
          <label>Consumer ID<input required maxLength={40} value={draft.id ?? data.consumer.id} onChange={e => setDraft({...draft, id: e.target.value})} /></label>
          <label>Consumer group<input required maxLength={40} value={draft.group ?? data.consumer.group} onChange={e => setDraft({...draft, group: e.target.value})} /></label>
          <Button type="submit" size="sm" disabled={disabled}>Apply settings</Button>
        </form>
      </Section>}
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
