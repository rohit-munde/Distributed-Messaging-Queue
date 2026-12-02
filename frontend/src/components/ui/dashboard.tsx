import { useEffect, useRef, type ReactNode } from 'react'
import { ArrowUpRight, X } from 'lucide-react'
import { Button } from './button'

export function Panel({ title, label, icon, state, children }: {title: string; label: string; icon: ReactNode; state: string; children: ReactNode}) {
  return <section className="panel" aria-label={title}>
    <header className="panel-heading"><div className="panel-icon">{icon}</div><div><div className="eyebrow">{label}</div><h2>{title}</h2></div><span className="panel-state"><i />{state}</span></header>
    <div className="panel-body">{children}</div>
  </section>
}

export function Section({ title, children, extra }: {title: string; children: ReactNode; extra?: ReactNode}) {
  return <section className="section"><div className="section-title"><h3>{title}</h3>{extra}</div>{children}</section>
}

export function Metrics({ values, columns = 2 }: {values: [string, number][]; columns?: number}) {
  return <dl className="metrics" style={{gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))`}}>
    {values.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value.toLocaleString()}</dd></div>)}
  </dl>
}

export function Table({ headers, children, empty }: {headers: string[]; children: ReactNode; empty?: string}) {
  return <div className="table-wrap"><table><thead><tr>{headers.map(label => <th key={label}>{label}</th>)}</tr></thead>
    <tbody>{empty ? <tr><td colSpan={headers.length} className="empty">{empty}</td></tr> : children}</tbody>
  </table></div>
}

export function DetailsLink({ children, onClick }: {children: ReactNode; onClick: () => void}) {
  return <button className="details-link" onClick={onClick}>{children}<ArrowUpRight size={12} /></button>
}

export function Inspector({ title, children, onClose }: {title: string; children: ReactNode; onClose: () => void}) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => { ref.current?.showModal() }, [])
  return <dialog ref={ref} className="inspector" onClose={onClose}>
    <header><h2>{title}</h2><Button variant="outline" aria-label="Close inspector" onClick={() => ref.current?.close()}><X /></Button></header>
    <div className="inspector-body">{children}</div>
  </dialog>
}

export function ErrorText({text}: {text: string}) {
  return text ? <p className="feedback" role="status">{text}</p> : null
}

export function time(timestamp: string) {
  return new Date(timestamp).toLocaleTimeString([], { hour12: false, hour: '2-digit', minute: '2-digit', second: '2-digit' })
}
