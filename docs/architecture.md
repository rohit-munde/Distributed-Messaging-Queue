# Architecture

Order Service owns order creation and publication status. DMQ Broker owns the message envelope, persistence, routing, and delivery state. Inventory Service owns stock and processing results. The broker treats the payload as opaque JSON and does not import either service’s domain objects.

Each Java service has a separate Maven build, runtime, MongoDB instance, and volume. The applications expose Actuator health with a Mongo component so a health check exercises the actual configured database. Nginx uses Compose DNS to route frontend calls, and Vite supplies equivalent development routes. Planned service-to-service calls use Compose hostnames in Docker.

## Messages and deliveries

A message is a published envelope. A delivery is an attemptable obligation associated with that message and a destination group. Point-to-Point creates one obligation shared by competing workers. Publish-Subscribe creates one obligation per subscribed group. Acknowledging one group’s delivery leaves the other groups’ obligations intact. Inventory processing uses the order ID to prevent duplicate deductions.

MongoDB is a teaching simplification for message persistence. The initial deployment has one broker. Partition ownership, leader election, replication, offset commits, redelivery, and replay are later milestones.

## Frontend data sources

Each dashboard panel polls its own backend over HTTP, using the response types in `frontend/src/types/contracts.ts`. The polling hook reports connection errors per panel and can support a subscription later.
