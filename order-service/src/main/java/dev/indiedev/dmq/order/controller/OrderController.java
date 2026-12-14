package dev.indiedev.dmq.order.controller;

import org.springframework.data.mongodb.core.MongoTemplate;
import org.springframework.data.mongodb.core.query.*;
import org.springframework.web.bind.annotation.RequestParam;
import dev.indiedev.dmq.order.model.CreateOrderRequest;
import dev.indiedev.dmq.order.model.Order;
import dev.indiedev.dmq.order.model.Product;
import dev.indiedev.dmq.order.repository.OrderRepository;
import dev.indiedev.dmq.order.service.BrokerClient;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import org.springframework.web.server.ResponseStatusException;

import java.time.Instant;

import java.util.UUID;

@RestController
@RequestMapping("/api/v1/orders")
public class OrderController {

    private final OrderRepository orders;
    private final BrokerClient broker;

    private final MongoTemplate mongo;

    public OrderController(OrderRepository orders, BrokerClient broker, MongoTemplate mongo) {
        this.mongo = mongo;
        this.orders = orders;
        this.broker = broker;
    }

    @PostMapping
    public ResponseEntity<Order> create(
            @Valid @RequestBody CreateOrderRequest request,
            @RequestParam(defaultValue = "kafka") String mode
    ) {
        if (Product.CATALOGUE.stream().noneMatch(product -> product.id().equals(request.productId()))) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Unknown product");
        }

        String orderId = "ORD-" + UUID.randomUUID();
        var event = new Order.Event(
                "EVT-" + UUID.randomUUID(),
                "ORDER_CREATED",
                orderId,
                request.productId(),
                request.quantity(),
                Instant.now()
        );

        if (!java.util.Set.of("monolith", "rest", "dmq", "kafka").contains(mode)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Unknown architecture");
        }
        orders.insert(new Order(orderId, event, "pending", mode, "pending"));
        String status;
        String outcome;
        try {
            outcome = broker.dispatch(mode, event);
            status = switch (mode) {
                case "monolith", "rest" -> "completed";
                default -> "published";
            };
        } catch (Exception ex) {
            if (ex instanceof InterruptedException) Thread.currentThread().interrupt();
            org.slf4j.LoggerFactory.getLogger(OrderController.class).warn("Dispatch failed for {}", orderId, ex);
            status = "failed";
            outcome = "unconfirmed";
        }
        Query query = Query.query(Criteria.where("_id").is(orderId));
        mongo.updateFirst(Query.query(Criteria.where("_id").is(orderId).and("publishStatus").is("pending")),
                new Update().set("publishStatus", status), Order.class);
        // A Kafka reply may have arrived while the producer was waiting for confirmation.
        query.addCriteria(Criteria.where("outcome").is("pending"));
        mongo.updateFirst(query, new Update().set("outcome", outcome), Order.class);
        return ResponseEntity.status(HttpStatus.CREATED).body(orders.findById(orderId).orElseThrow());
    }
}
