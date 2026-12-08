import { useState } from 'react'
import { ArrowRight, Box, Layers3, Radio, Server, Users } from 'lucide-react'
import { Button } from '../ui/button'
import { DetailsLink, ErrorText, Inspector, Metrics, Panel, Section, Table, time } from '../ui/dashboard'
import { usePanel } from '../../hooks/usePanel'
import type { Message, Model, PlaygroundApi } from '../../types/contracts'

const models = [['point-to-point', 'Point-to-Point'], ['publish-subscribe', 'Publish-Subscribe']] as const

function status(message: Message) {
  const deliveries = message.deliveries
  if (deliveries.some(d => d.status === 'in-flight')) return 'In flight'
  if (deliveries.some(d => d.status === 'pending')) return 'Pending'
  if (deliveries.every(d => d.status === 'acknowledged')) return 'Acknowledged'
  if (deliveries.some(d => d.status === 'acknowledged')) return 'Partial failure'
  return 'Failed'
}

export function BrokerPanel({api, interval, live}: {api: PlaygroundApi['broker']; interval: number; live: boolean}) {
  const {data, readError, actionError, busy, act} = usePanel(api.read, interval)
  const [selected, setSelected] = useState<Message>()
  const inspect = data?.messages.find(m => m.id === selected?.id) ?? selected
  const configure = (model: Model) => void act(() => api.configure(model))
  return <Panel title="DMQ Broker" label="02 — MESSAGING ENGINE" icon={<Layers3 />} state={readError ? 'Unavailable' : data ? 'Ready' : 'Connecting'}>
    <ErrorText text={readError || actionError} />
    {!data ? !readError && <p className="empty">Connecting to DMQ Broker…</p> : <>
      <Section title="Runtime Configuration">
        <div className="list-card runtime">
          <div className="runtime-row"><span>Messaging model</span><div className="segmented" role="group" aria-label="Messaging model">
            {live ? <span className="badge">{models.find(([key]) => key === data.model)?.[1]}</span> : models.map(([key, label]) => <Button key={key} size="sm" variant={data.model === key ? 'default' : 'outline'} aria-pressed={data.model === key} disabled={busy || !!readError} onClick={() => configure(key)}>{label}</Button>)}
          </div></div>
          <div className="runtime-row"><span>Active topic</span><code className="badge">{data.topic}</code></div>
        </div>
      </Section>
      <Section title="Broker Statistics">
        <Metrics columns={4} values={[
          ['Published messages', data.metrics.published], ['Persisted messages', data.metrics.persisted], ['Messages per second', data.metrics.rate], [live ? 'Consumers with in-flight work' : 'Active consumers', data.metrics.activeConsumers],
          ['Pending deliveries', data.metrics.pending], ['In-flight deliveries', data.metrics.inFlight], ['Acknowledged deliveries', data.metrics.acknowledged], ['Failed deliveries', data.metrics.failed],
        ]} />
      </Section>
      <Section title="Message Flow">
        <div className="flow">
          <div><Box /><strong>Producer</strong><span>{data.metrics.published.toLocaleString()} published</span></div>
          <ArrowRight className="flow-arrow" />
          <div className={data.metrics.inFlight ? 'flow-active' : ''}><Server /><strong>DMQ</strong><span>{data.metrics.pending.toLocaleString()} pending · {data.metrics.inFlight.toLocaleString()} in flight</span></div>
          <ArrowRight className="flow-arrow" />
          <div><Users /><strong>Consumers</strong><span>{data.metrics.acknowledged.toLocaleString()} acknowledged</span></div>
        </div>
      </Section>
      <Section title="Message Inspector" extra={<span className="caption">Recent messages</span>}>
        <Table headers={['Message ID', 'Event', 'Topic', 'Time', 'Delivery']} empty={data.messages.length ? undefined : 'Messages will appear here when orders are published.'}>
          {data.messages.map(m => <tr key={m.id}><td><DetailsLink onClick={() => setSelected(m)}>{m.id}</DetailsLink></td><td className="event">{m.eventType}</td><td>{m.topic}</td><td>{time(m.publishedAt)}</td><td><span className="badge">{status(m)}</span></td></tr>)}
        </Table>
      </Section>
      <Section title="Consumer Groups" extra={<span className="caption">{data.groups.length} {data.groups.length === 1 ? 'group' : 'groups'}</span>}>
        <div className="list-card">{data.groups.length === 0 && <p className="empty">No consumer groups reported.</p>}
          {data.groups.map(group => <div className="group-row" key={group.name}><Radio size={14} /><strong>{group.name}</strong><span className="caption">{group.consumers.join(', ') || (live ? 'No in-flight consumers' : 'No active consumers')}</span></div>)}
        </div>
      </Section>
    </>}
    {inspect && <Inspector title={inspect.id} onClose={() => setSelected(undefined)}>
      <h3>Metadata</h3><dl className="metadata"><dt>Topic</dt><dd>{inspect.topic}</dd><dt>Messaging model</dt><dd>{models.find(([key]) => key === inspect.model)?.[1]}</dd><dt>Published at</dt><dd>{inspect.publishedAt}</dd></dl>
      <h3>Delivery attempts</h3>
      <Table headers={['Group', 'Consumer', 'Attempts', 'Acknowledgement', 'Result']}>
        {inspect.deliveries.map(delivery => <tr key={delivery.group}><td>{delivery.group}</td><td>{delivery.consumerId ?? '—'}</td><td>{delivery.attempts}</td><td>{delivery.status}</td><td>{delivery.result ?? '—'}</td></tr>)}
      </Table>
      <h3>JSON payload</h3><pre>{JSON.stringify(inspect.payload, null, 2)}</pre>
    </Inspector>}
  </Panel>
}
