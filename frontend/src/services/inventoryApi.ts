import type { InventoryView, PlaygroundApi } from '../types/contracts'
import { readView } from './http'

export function inventoryApi(base: string): PlaygroundApi['inventory'] {
  return {
    read: () => readView<InventoryView>(base),
  }
}
