import { useState } from 'react'
import { Layers3 } from 'lucide-react'
import { usePanel } from '../../hooks/usePanel'
import { request } from '../../services/http'
import { DetailsLink, ErrorText, Inspector, Panel, Section, Table } from '../ui/dashboard'

type Partition = { partition: number; end: number; committed: number | null }
type Message = { key: string | null; partition: number; offset: number; timestamp: number; value: string | null }
type Snapshot = { topic: string; group: string; partitions: Partition[]; messages: Message[] }

const read = () => request<Snapshot>(import.meta.env.VITE_ORDER_URL || '/backend/order', '/api/v1/playground/kafka')

function decode(value: string | null) {
  try { return JSON.parse(value ?? 'null') } catch { return value }
}

export function KafkaPanel({interval}: {interval: number}) {
  const {data, readError} = usePanel(read, interval)
  const [selected, select] = useState<Message>()
  return <Panel title="Apache Kafka" label="02 — MESSAGING ENGINE" icon={<Layers3 />} state={readError ? 'Unavailable' : data ? 'Ready' : 'Connecting'}>
    <ErrorText text={readError} />
    {data && <>
      <Section title="Runtime Configuration">
        <div className="list-card runtime">
          <div className="runtime-row"><span>Active topic</span><code>{data.topic}</code></div>
          <div className="runtime-row"><span>Consumer group</span><code>{data.group}</code></div>
        </div>
      </Section>
      <Section title="Consumer Offsets">
        <Table headers={['Partition', 'End offset', 'Committed offset', 'Lag']}>
          {data.partitions.map(p => <tr key={p.partition}><td>{p.partition}</td><td>{p.end}</td><td>{p.committed ?? 'No commit yet'}</td><td>{p.committed === null ? '—' : p.end - p.committed}</td></tr>)}
        </Table>
      </Section>
      <Section title="Message Inspector" extra={<span className="caption">Latest 50 records</span>}>
        <Table headers={['Order key', 'Event', 'Partition', 'Offset', 'Time']} empty={data.messages.length ? undefined : 'No records in this topic yet.'}>
          {data.messages.map(m => <tr key={m.partition + ':' + m.offset}>
            <td><DetailsLink onClick={() => select(m)}>{m.key ?? '(no key)'}</DetailsLink></td>
            <td>{String(decode(m.value)?.eventType ?? '—')}</td><td>{m.partition}</td><td>{m.offset}</td><td>{new Date(m.timestamp).toLocaleTimeString()}</td>
          </tr>)}
        </Table>
      </Section>
    </>}
    {selected && <Inspector title={selected.key ?? 'Kafka record'} onClose={() => select(undefined)}>
      <p>Partition {selected.partition} · Offset {selected.offset}</p>
      <pre>{JSON.stringify(decode(selected.value), null, 2)}</pre>
    </Inspector>}
  </Panel>
}
