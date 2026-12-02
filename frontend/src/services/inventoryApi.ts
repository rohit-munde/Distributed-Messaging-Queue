import type { InventoryView, PlaygroundApi } from '../types/contracts'
import { readView, request } from './http'

export function inventoryApi(base: string): PlaygroundApi['inventory'] {
  return {
    read: () => readView<InventoryView>(base),
    configure: config => request(base, '/api/v1/consumer/config', 'PUT', config),
  }
}
