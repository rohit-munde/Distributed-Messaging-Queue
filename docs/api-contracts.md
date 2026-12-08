# Proposed REST API contracts

These contracts are starting points for the streams. Each backend serves its own `/api/v1` prefix. Timestamps are ISO 8601 UTC. IDs are opaque strings. Request and response bodies use JSON. Control updates replace the configuration shown, and successful updates return the resulting configuration. The React types in `frontend/src/types/contracts.ts` define the matching playground snapshot shapes.

## Shared conventions

`GET /actuator/health` is implemented by the scaffolds. A healthy service returns HTTP 200 with a body like `{"status":"UP","components":{"mongo":{"status":"UP"},"ping":{"status":"UP"}}}`. Unavailable dependencies return HTTP 503 with service health details.

The proposed business APIs use this error shape:

```json
{"status":400,"code":"INVALID_QUANTITY","detail":"Quantity must be between 1 and 9999."}
```

Use 400 for malformed JSON or invalid input, 404 for unknown resources, 409 for conflicting configuration or delivery state, 429 for throttled writes, and 503 for unavailable dependencies. Unimplemented capabilities can return 404 or 501. An empty poll returns 204 with an empty body.

## Order Service · 8081

| Method and path | Request body | Success | Expected errors beyond malformed requests |
| --- | --- | --- | --- |
| GET `/api/v1/playground` | None | 200 Order snapshot below | 503 |
| POST `/api/v1/orders` | `{"productId":"P001","quantity":2}` | 201 Order record | 400 quantity outside 1–9999, 404 unknown product, 503 order store unavailable |
| POST `/api/v1/orders/bulk` | `{"count":10}` | 202 `{"accepted":10}` | 400 count outside 1–250, 429 limit reached |
| PUT `/api/v1/producer/config` | `{"running":true,"rate":2}` | 200 producer configuration | 400 rate outside 1–10 orders/sec |

A persisted order can report `pending` or `failed` publication when the broker is unavailable. Each order is an object containing an `event` and `publishStatus` (`pending`, `published`, or `failed`). Example event:

```json
{
  "eventId": "EVT-1001",
  "eventType": "ORDER_CREATED",
  "orderId": "ORD-1001",
  "productId": "P001",
  "quantity": 2,
  "createdAt": "2026-12-02T14:30:00Z"
}
```

Order snapshot:

```json
{
  "products": [{"id":"P001","name":"iPhone 17","price":82900}],
  "producer": {"running":false,"rate":2},
  "metrics": {"generated":0,"published":0,"failed":0},
  "orders": []
}
```

Prices are fictional whole INR values. The catalogue contains the five demo products specified in the brief.

## DMQ Broker · 8080

| Method and path | Request body | Success | Expected errors beyond malformed requests |
| --- | --- | --- | --- |
| GET `/api/v1/playground` | None | 200 Broker snapshot below | 503 |
| PUT `/api/v1/broker/config` | `{"model":"publish-subscribe"}` | 200 `{"model":"publish-subscribe","topic":"orders"}` | 400 unknown model, 409 unsupported change |
| POST `/api/v1/messages` | `{"topic":"orders","eventType":"ORDER_CREATED","key":"ORD-1001","payload":{...}}` | 201 `{"id":"MSG-1001","publishedAt":"2026-12-02T14:30:00Z"}` | 404 unknown topic, 429 backpressure, 503 persistence unavailable |
| POST `/api/v1/deliveries/claim` | `{"topic":"orders","group":"inventory","consumerId":"inventory-01"}` | 200 `{"deliveryId":"DLV-1001","message":{...}}` or 204 | 404 unknown topic or group, 409 incompatible subscription |
| POST `/api/v1/deliveries/{deliveryId}/ack` | `{"consumerId":"inventory-01"}` | 200 `{"status":"acknowledged"}` | 404 unknown delivery, 409 wrong owner or state |
| POST `/api/v1/deliveries/{deliveryId}/fail` | `{"consumerId":"inventory-01","reason":"insufficient-stock"}` | 200 `{"status":"failed"}` | 404 unknown delivery, 409 wrong owner or state |

Models are `point-to-point` and `publish-subscribe`. Changes affect future publications. For initial implementation, use one active topic named `orders`. Message payloads are opaque JSON. Message metrics count envelopes, and delivery metrics count destination obligations. Rate counts publications in the trailing second. The initial broker reports distinct worker IDs holding in-flight deliveries. Worker presence tracking is a later capability.

```json
{
  "topic":"orders",
  "model":"point-to-point",
  "metrics":{
    "published":1,"persisted":1,"pending":1,"inFlight":0,
    "acknowledged":0,"failed":0,"rate":1,"activeConsumers":1
  },
  "groups":[{"name":"inventory","consumers":["inventory-01"]}],
  "messages":[{
    "id":"MSG-1001","topic":"orders","model":"point-to-point","eventType":"ORDER_CREATED",
    "publishedAt":"2026-12-02T14:30:00Z",
    "payload":{"eventId":"EVT-1001","eventType":"ORDER_CREATED","orderId":"ORD-1001","productId":"P001","quantity":2,"createdAt":"2026-12-02T14:30:00Z"},
    "deliveries":[{"group":"inventory","role":"inventory","status":"pending","attempts":0}]
  }]
}
```

The playground’s optional subscriber labels describe configured roles. The broker engine should route by subscription identity and may expose an opaque display label independently of processing semantics. Delivery states are `pending`, `in-flight`, `acknowledged`, and `failed`. A selected delivery can include `consumerId`, `result`, and Unix millisecond timestamps `startedAt`, `dueAt`, and `completedAt`. The failure reason can be carried as opaque consumer metadata.

### Implemented Point-to-Point delivery

The initial broker stores one delivery per message. The claim request requires `topic` and `consumerId`, and the delivery ID is the message ID. An empty claim returns 204. The acknowledgement and failure endpoints return the corresponding `status`. A worker can repeat the same completion request. Subscriber groups, claim expiry, and retries are later milestones.

## Inventory Service · 8082

| Method and path | Request body | Success | Expected errors beyond malformed requests |
| --- | --- | --- | --- |
| GET `/api/v1/playground` | None | 200 Inventory snapshot below | 503 |
| PUT `/api/v1/consumer/config` | `{"paused":false,"delay":600,"failureProbability":0,"id":"inventory-01","group":"inventory"}` | 200 resulting configuration | 400 invalid configuration, 409 conflicting worker ID |

Delay is milliseconds (0–10,000) and failure probability is percentage points (0–100). Consumer and group IDs are nonblank strings up to 40 characters. The inventory worker picks up deliveries using the broker API. It records insufficient stock and sends a failure result. Duplicate orders can be acknowledged without another stock deduction. Notification and audit subscribers do their own processing.

```json
{
  "stock":[{"productId":"P001","name":"iPhone 17","available":998,"initial":1000,"sold":2}],
  "consumer":{"paused":false,"delay":600,"failureProbability":0,"id":"inventory-01","group":"inventory"},
  "metrics":{"received":1,"processed":1,"failed":0,"acknowledged":1},
  "history":[{
    "orderId":"ORD-1001","productId":"P001","product":"iPhone 17","quantity":2,
    "result":"processed","timestamp":"2026-12-02T14:30:01Z"
  }]
}
```

Processing results include `processed`, `duplicate`, `insufficient-stock`, `unknown-product`, and `invalid-order-event`. Mock Mode can also report `simulated-failure`. Inventory history records broker deliveries from this version onward, while stock includes earlier deductions. Return all five inventory products and use newest-first bounded lists for live history, recent orders, and messages.
