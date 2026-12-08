import type { OrderView, PlaygroundApi } from '../types/contracts'
import { readView, request } from './http'

export function orderApi(base: string): PlaygroundApi['order'] {
  return {
    read: () => readView<OrderView>(base),
    place: input => request(base, '/api/v1/orders', 'POST', input),
  }
}
