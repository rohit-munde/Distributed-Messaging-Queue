package dev.indiedev.dmq.broker.model;

import org.springframework.data.annotation.Id;

import java.time.Instant;
import java.util.Map;

public record BrokerMessage(
        @Id String id,
        String topic,
        String eventType,
        String key,
        Map<String, Object> payload,
        Instant publishedAt,
        String deliveryStatus,
        String consumerId,
        String failureReason
) {
}
