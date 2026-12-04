package dev.indiedev.dmq.order.model;

import org.springframework.data.annotation.Id;
import org.springframework.data.mongodb.core.mapping.Document;

import java.time.Instant;

@Document(collection = "orders")
public record Order(
        @Id String id,
        Event event,
        String publishStatus
) {
    public record Event(
            String eventId,
            String eventType,
            String orderId,
            String productId,
            int quantity,
            Instant createdAt
    ) {}
}
