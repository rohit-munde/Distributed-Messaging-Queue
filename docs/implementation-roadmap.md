# Implementation roadmap

These milestones are ordered by technical dependency. Each can span as much live-stream time as needed.

| Milestone | Implementation and demonstration |
| --- | --- |
| 1. Basic order creation | Define the catalogue, validate quantity, persist orders, and show order history. |
| 2. Basic message publishing | Map orders to `ORDER_CREATED` events. Publish a domain-agnostic envelope and track the order publishing result. |
| 3. Message persistence | Store envelopes in MongoDB and return a durable acceptance result. Verify persistence across broker restarts. |
| 4. Message consumption | Let a worker fetch the next available delivery. Show pending and in-flight counts. |
| 5. Inventory updates | Seed inventory, apply valid orders, record processing outcomes, and surface insufficient stock. |
| 6. Acknowledgements | Acknowledge successful processing, record failures, and distinguish receipt from acknowledgement. |
| 7. Point-to-Point messaging | Add competing workers and demonstrate that workers claim a single shared obligation. |
| 8. Publish-Subscribe messaging | Fan out to inventory, notification, and audit groups. Persist routing at publication and keep the broker independent of subscriber roles. |
| 9. Topics and partitions | Introduce topic configuration, partition selection, and per-partition ordering. |
| 10. Consumer groups and offsets | Define group membership and commit offsets so consumption can resume. Expose consumer lag. |
| 11. Retries and idempotency | Add leases, bounded retries, backoff, deduplication, and failure visibility. Exercise duplicate delivery and processor crashes. |
| 12. Retention and replay | Enforce retention rules and replay eligible retained messages from a chosen offset. |
| 13. Distributed brokers and replication | Introduce multiple broker instances, replicated partitions, coordination, and recovery semantics. |
| 14. Performance and failure testing | Measure throughput and latency under load. Exercise batching, network failures, restarts, failover, and delivery guarantees. |
