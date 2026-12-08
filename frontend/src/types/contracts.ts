export type Model = 'point-to-point' | 'publish-subscribe'
export type DeliveryStatus = 'pending' | 'in-flight' | 'acknowledged' | 'failed'
export type Result = 'processed' | 'duplicate' | 'insufficient-stock' | 'simulated-failure' | 'unknown-product' | 'invalid-order-event'

export interface Product { id: string; name: string; price: number }
export interface OrderInput { productId: string; quantity: number }
export interface OrderEvent extends OrderInput {
  eventId: string
  eventType: 'ORDER_CREATED'
  orderId: string
  createdAt: string
}
export interface Order { event: OrderEvent; publishStatus: 'pending' | 'published' | 'failed' }
export interface Delivery {
  group: string
  role: 'inventory' | 'notification' | 'audit'
  status: DeliveryStatus
  attempts: number
  consumerId?: string
  startedAt?: number
  dueAt?: number
  completedAt?: number
  result?: Result
}
export interface Message {
  id: string
  topic: string
  model: Model
  publishedAt: string
  payload: unknown
  eventType: string
  deliveries: Delivery[]
}
export interface ProducerConfig { running: boolean; rate: number }
export interface ConsumerConfig {
  paused: boolean
  delay: number
  failureProbability: number
  id: string
  group: string
}
export interface OrderView {
  products: Product[]
  producer: ProducerConfig
  metrics: { generated: number; published: number; failed: number }
  orders: Order[]
}
export interface BrokerView {
  topic: string
  model: Model
  metrics: {
    published: number; persisted: number; pending: number; inFlight: number
    acknowledged: number; failed: number; rate: number; activeConsumers: number
  }
  groups: { name: string; consumers: string[] }[]
  messages: Message[]
}
export interface InventoryView {
  stock: { productId: string; name: string; available: number; initial: number; sold: number }[]
  consumer: ConsumerConfig
  metrics: { received: number; processed: number; failed: number; acknowledged: number }
  history: (OrderInput & { orderId: string; product: string; result: Result; timestamp: string })[]
}
export interface PlaygroundApi {
  order: { read: () => Promise<OrderView>; place: (input: OrderInput) => Promise<void>; bulk: (count: number) => Promise<void>; configure: (config: ProducerConfig) => Promise<void> }
  broker: { read: () => Promise<BrokerView>; configure: (model: Model) => Promise<void> }
  inventory: { read: () => Promise<InventoryView>; configure: (config: ConsumerConfig) => Promise<void> }
}
