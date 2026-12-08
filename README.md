# DMQ Playground

DMQ Playground is the companion application for the IndieDev System Design live-stream series. It uses an e-commerce order workflow to demonstrate a distributed message queue inspired by Chapter 4 of *System Design Interview – An Insider’s Guide, Volume 2* by Alex Xu and Sahn Lam.

Follow an order from publication through persistence, delivery, inventory processing, and acknowledgement. Compare competing consumers with subscriber-group fan-out, then explore how delay, failure, and backlogs affect the system.

```mermaid
flowchart LR
  UI[DMQ Playground] --> O[Order Service]
  UI --> B[DMQ Broker]
  UI --> I[Inventory Service]
  O -. planned publish .-> B
  B -. planned delivery .-> I
  I -. planned acknowledgement .-> B
  O --- OM[(orders MongoDB)]
  B --- BM[(dmq MongoDB)]
  I --- IM[(inventory MongoDB)]
```

## Run with Docker

From the repository root, with Docker and Compose available:

```sh
docker compose up --build -d
docker compose ps
docker compose logs -f
docker compose down
```

| Application | Local URL |
| --- | --- |
| DMQ Playground | http://localhost:4200 |
| Order Service health | http://localhost:8081/actuator/health |
| DMQ Broker health | http://localhost:8080/actuator/health |
| Inventory Service health | http://localhost:8082/actuator/health |

Ports bind to loopback, with port 3000 available for the OBS overlay. Three private MongoDB containers share the Compose network with the applications and each has its own named volume. This local setup runs MongoDB without authentication on that private network. `docker compose down` preserves MongoDB volumes. Copy `.env.example` to `.env` to override host ports or build-time frontend settings.

## Develop locally

Use Java 21 and Node.js 22. Start the backends to populate the live dashboard.

```sh
cd frontend
npm ci
npm run dev
npm test
npm run lint
npm run build
```

Run each backend from its own directory using its Maven Wrapper. Supply an independently accessible MongoDB URI for each service, with the database name included. If you already run a MongoDB instance on localhost, the example URI below targets an isolated database on that instance. Use `orders`, `dmq`, or `inventory` as appropriate.

```sh
cd order-service
MONGODB_URI=mongodb://localhost:27017/orders ./mvnw spring-boot:run
./mvnw clean verify
```

Use the same commands in `dmq-broker` and `inventory-service` with their own URIs. Windows includes `mvnw.cmd`. The startup tests load Spring; Actuator verifies the database connection at runtime. Compose can also run the database and backend services while the frontend runs in Vite. Start that subset with `docker compose up --build -d order-service dmq-broker inventory-service`.

## Integrate live services

The playground opens directly to the live dashboard. Each panel polls its own `GET /api/v1/playground` endpoint and reports connection errors independently. Use **Place Order** to submit a real order.

The frontend reads `VITE_ORDER_URL`, `VITE_BROKER_URL`, `VITE_INVENTORY_URL`. With Compose, Nginx proxies the default `/backend/{order,broker,inventory}` paths to the services. Vite serves the same paths in development and preview. Put Vite settings in `frontend/.env.local` when developing outside Compose. Set `ORDER_PROXY_TARGET`, `BROKER_PROXY_TARGET`, and `INVENTORY_PROXY_TARGET` there to change Vite’s upstreams. Configure CORS on the corresponding backend if you choose direct cross-origin URLs. Rebuild the frontend container after changing build-time variables.

### Verify the live delivery flow

Order Service, DMQ Broker, and Inventory Service can now run one orders delivery end to end. With the services running, submit a real order and check its event ID in MongoDB.

```sh
curl -fsS http://localhost:8081/api/v1/orders \
  -H 'Content-Type: application/json' \
  -d '{"productId":"P001","quantity":2}'
```

The order reports publication status. Inventory polls the broker, deducts stock, and reports acknowledgement or failure separately. Check `dmq.brokerMessage` for `deliveryStatus` and `inventory.inventoryItem` for the stock count. For local IntelliJ runs, point each service’s `MONGODB_URI` at its own database. `DMQ_BROKER_URL` defaults to `http://localhost:8080` outside Compose. Set `DMQ_CONSUMER_ENABLED=false` to pause automatic claims while testing endpoints manually.

## Repository and status

| Path | Implementation |
| --- | --- |
| `order-service/` | Spring Boot producer with single-order publishing |
| `dmq-broker/` | Spring Boot broker with persisted messages and Point-to-Point delivery |
| `inventory-service/` | Spring Boot consumer with atomic stock deduction |
| `frontend/` | React, TypeScript, Vite, Tailwind CSS, local shadcn-style UI primitives, Geist, and Lucide |
| `docker-compose.yml` | Seven-service development stack |
| `docs/` | Architecture, proposed REST contracts, and streaming roadmap |

The Java projects use Spring Boot 3.5, Maven, Spring Web, MongoDB, Validation, Actuator, JUnit 5, and Mockito. Live runtime controls, claim recovery, and distributed broker capabilities are planned live-stream work. See [architecture](docs/architecture.md), [API contracts](docs/api-contracts.md), and the [implementation roadmap](docs/implementation-roadmap.md).
