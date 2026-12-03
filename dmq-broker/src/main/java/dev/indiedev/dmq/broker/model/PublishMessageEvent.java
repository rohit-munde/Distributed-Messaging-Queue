package dev.indiedev.dmq.broker.model;

import java.util.Map;

public record PublishMessageEvent(
        String topic,
        String eventType,
        String key,
        Map<String, Object> payload
) {
}
