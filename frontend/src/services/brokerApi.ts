import type { BrokerView, PlaygroundApi } from '../types/contracts'
import { readView, request } from './http'

export function brokerApi(base: string): PlaygroundApi['broker'] {
  return {
    read: () => readView<BrokerView>(base),
    configure: model => request(base, '/api/v1/broker/config', 'PUT', { model }),
  }
}
