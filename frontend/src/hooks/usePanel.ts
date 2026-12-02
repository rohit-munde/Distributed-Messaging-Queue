import { useCallback, useEffect, useRef, useState } from 'react'

function message(error: unknown) {
  return error instanceof Error ? error.message : 'An unexpected error occurred.'
}

export function usePanel<T>(read: () => Promise<T>, interval: number) {
  const [data, setData] = useState<T>()
  const [readError, setReadError] = useState('')
  const [actionError, setActionError] = useState('')
  const [busy, setBusy] = useState(false)
  const active = useRef(false)
  const sequence = useRef(0)
  const readLatest = useCallback(async () => {
    const current = ++sequence.current
    try {
      const data = await read()
      if (active.current && current === sequence.current) {
        setData(data)
        setReadError('')
      }
    } catch (error) {
      if (active.current && current === sequence.current) setReadError(message(error))
    }
  }, [read])

  const invalidate = useCallback(() => { sequence.current++ }, [])

  useEffect(() => {
    active.current = true
    let disposed = false
    let timer: ReturnType<typeof setTimeout>
    async function poll() {
      await readLatest()
      if (!disposed) timer = setTimeout(poll, interval)
    }
    void poll()
    return () => { disposed = true; active.current = false; invalidate(); clearTimeout(timer) }
  }, [interval, readLatest, invalidate])

  async function act(action: () => Promise<void>) {
    setBusy(true)
    setActionError('')
    try {
      await action()
      if (active.current) await readLatest()
    } catch (error) {
      if (active.current) setActionError(message(error))
    } finally {
      if (active.current) setBusy(false)
    }
  }
  return { data, readError, actionError, busy, act }
}
