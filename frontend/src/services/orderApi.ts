import type { OrderView, PlaygroundApi } from '../types/contracts'
import { readView, request } from './http'

export function orderApi(base: string): PlaygroundApi['order'] {
  return {
    read: () => readView<OrderView>(base),
    place: input => request(base, '/api/v1/orders', 'POST', input),
    bulk: count => request(base, '/api/v1/orders/bulk', 'POST', { count }),
    configure: config => request(base, '/api/v1/producer/config', 'PUT', config),
  }
}
