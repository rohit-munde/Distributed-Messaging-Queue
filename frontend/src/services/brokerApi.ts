import type { BrokerView, PlaygroundApi } from '../types/contracts'
import { readView } from './http'

export function brokerApi(base: string): PlaygroundApi['broker'] {
  return {
    read: () => readView<BrokerView>(base),
  }
}
