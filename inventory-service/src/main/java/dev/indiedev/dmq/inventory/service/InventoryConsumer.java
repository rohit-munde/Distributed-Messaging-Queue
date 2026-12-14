package dev.indiedev.dmq.inventory.service;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import dev.indiedev.dmq.inventory.enums.Result;
import dev.indiedev.dmq.inventory.model.ProcessingAttempt;
import java.time.Instant;
import java.util.Map;

import org.apache.kafka.clients.consumer.ConsumerRecord;
import org.springframework.kafka.core.KafkaTemplate;
import java.util.concurrent.TimeUnit;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.data.mongodb.core.MongoTemplate;
import org.springframework.kafka.annotation.KafkaListener;
import org.springframework.stereotype.Component;

@Component
@ConditionalOnProperty(name = "dmq.consumer.enabled", havingValue = "true", matchIfMissing = true)
public class InventoryConsumer {

    private final KafkaTemplate<String, String> kafka;
    private final InventoryService inventory;
    private final ObjectMapper objectMapper;
    private final MongoTemplate mongo;

    public InventoryConsumer(
            KafkaTemplate<String, String> kafka,
            InventoryService inventory,
            ObjectMapper objectMapper,
            MongoTemplate mongo
    ) {
        this.kafka = kafka;
        this.inventory = inventory;
        this.objectMapper = objectMapper;
        this.mongo = mongo;
    }

    @KafkaListener(topics = "orders")
    public void consume(ConsumerRecord<String, String> record) throws Exception {
        JsonNode event = record.value() == null ? null : objectMapper.readTree(record.value());
        String deliveryId = "kafka:" + record.partition() + ":" + record.offset() + ":"
                + (event == null ? "" : event.path("eventId").asText());
        ProcessingAttempt attempt = mongo.findById(deliveryId, ProcessingAttempt.class);
        if (attempt == null) {
            attempt = process(deliveryId, event);
        }
        if (attempt.orderId() == null) return;
        String outcome = switch (attempt.result()) {
            case "processed", "duplicate" -> "confirmed";
            case "insufficient-stock" -> "out-of-stock";
            default -> "unknown-product";
        };
        String reply = objectMapper.writeValueAsString(Map.of("orderId", attempt.orderId(),
                "productId", attempt.productId(), "outcome", outcome));
        kafka.send("inventory-results", attempt.orderId(), reply).get(5, TimeUnit.SECONDS);
    }

    private ProcessingAttempt process(String deliveryId, JsonNode event) {
        if (event == null || !"ORDER_CREATED".equals(event.path("eventType").asText())) {
            return recordInvalid(deliveryId);
        }

        String orderId = event.path("orderId").textValue();
        String productId = event.path("productId").textValue();
        JsonNode quantity = event.path("quantity");
        if (orderId == null || orderId.isBlank() || productId == null || productId.isBlank()
                || !quantity.isIntegralNumber() || !quantity.canConvertToInt() || quantity.intValue() <= 0) {
            return recordInvalid(deliveryId);
        }

        Result result = inventory.deductStock(orderId, productId, quantity.intValue());
        String outcome = switch (result) {
            case DEDUCTED -> "processed";
            case ALREADY_PROCESSED -> "duplicate";
            case UNKNOWN_PRODUCT -> "unknown-product";
            case INSUFFICIENT_STOCK -> "insufficient-stock";
        };
        return mongo.insert(new ProcessingAttempt(deliveryId, orderId, productId,
                quantity.intValue(), outcome, Instant.now(), false));

    }

    private ProcessingAttempt recordInvalid(String deliveryId) {
        return mongo.insert(new ProcessingAttempt(deliveryId, null, null, 0,
                "invalid-order-event", Instant.now(), false));
    }
}
