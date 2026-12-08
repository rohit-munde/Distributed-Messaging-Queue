package dev.indiedev.dmq.inventory.model;

import java.time.Instant;
import org.springframework.data.annotation.Id;
import org.springframework.data.mongodb.core.mapping.Document;

@Document(collection = "processingAttempts")
public record ProcessingAttempt(
        @Id String deliveryId,
        String orderId,
        String productId,
        int quantity,
        String result,
        Instant timestamp,
        boolean acknowledged
) {}
