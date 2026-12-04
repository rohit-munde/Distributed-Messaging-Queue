package dev.indiedev.dmq.order.controller;

import dev.indiedev.dmq.order.model.CreateOrderRequest;
import dev.indiedev.dmq.order.model.Order;
import dev.indiedev.dmq.order.repository.OrderRepository;
import dev.indiedev.dmq.order.service.BrokerClient;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.client.RestClientException;
import org.springframework.web.server.ResponseStatusException;

import java.time.Instant;
import java.util.Map;
import java.util.Set;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/orders")
public class OrderController {

    private static final Set<String> PRODUCT_IDS =
            Set.of("P001", "P002", "P003", "P004", "P005");

    private final OrderRepository orders;
    private final BrokerClient broker;

    public OrderController(OrderRepository orders, BrokerClient broker) {
        this.orders = orders;
        this.broker = broker;
    }

    @PostMapping
    public ResponseEntity<Order> create(
            @Valid @RequestBody CreateOrderRequest request
    ) {
        if (!PRODUCT_IDS.contains(request.productId())) {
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

        orders.insert(new Order(orderId, event, "pending"));

        String publishStatus;
        try {
            broker.publishOrderCreated(orderId, Map.of(
                    "eventId", event.eventId(),
                    "eventType", event.eventType(),
                    "orderId", event.orderId(),
                    "productId", event.productId(),
                    "quantity", event.quantity(),
                    "createdAt", event.createdAt().toString()
            ));
            publishStatus = "published";
        } catch (RestClientException exception) {
            publishStatus = "failed";
        }

        Order saved = orders.save(new Order(orderId, event, publishStatus));
        return ResponseEntity.status(HttpStatus.CREATED).body(saved);
    }
}
