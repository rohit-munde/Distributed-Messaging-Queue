package dev.indiedev.dmq.broker.model;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import java.util.Map;

public record PublishMessageEvent(
        @NotBlank String topic,
        @NotBlank String eventType,
        String key,
        @NotNull Map<String, Object> payload
) {
}
