class HttpError extends Error {
  constructor(public status: number, message: string) { super(message) }
}

export async function request<T>(base: string, path: string, method = 'GET', body?: unknown): Promise<T> {
  let response: Response
  try {
    response = await fetch(base.replace(/\/$/, '') + path, {
      method, signal: AbortSignal.timeout(4500), cache: 'no-store',
      headers: body === undefined ? undefined : { 'Content-Type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body),
    })
  } catch {
    throw new Error(`Connection failed or timed out (${base}).`)
  }
  if ([502, 504].includes(response.status)) throw new Error(`Backend connection failed (HTTP ${response.status}).`)
  if (!response.ok) {
    const data = await response.json().catch(() => null)
    throw new HttpError(response.status, typeof data?.detail === 'string' ? data.detail : `Request failed (HTTP ${response.status}).`)
  }
  if (method !== 'GET') return undefined as T
  if (!response.headers.get('content-type')?.includes('json')) throw new Error('Expected a JSON response. Check the backend URL.')
  return response.json() as Promise<T>
}

export async function readView<T>(base: string): Promise<T> {
  try {
    return await request<T>(base, '/api/v1/playground')
  } catch (error) {
    if (!(error instanceof HttpError) || ![404, 501].includes(error.status)) throw error
    const health = await request<{status: string}>(base, '/actuator/health').catch((healthError: unknown) => {
      if (healthError instanceof HttpError && healthError.status === 503) return {status: 'DOWN'}
      return null
    })
    throw new Error(health
      ? `Service health: ${health.status}. Playground API unavailable.`
      : 'Playground API unavailable. Verify the service URL and health endpoint.')
  }
}
