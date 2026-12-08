package dev.indiedev.dmq.broker.model;

import java.time.Instant;

public record PublishMessageResponse(
        String id,
        Instant publishedAt
) {
}
