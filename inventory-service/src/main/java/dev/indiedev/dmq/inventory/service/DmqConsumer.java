package dev.indiedev.dmq.inventory.service;

import com.fasterxml.jackson.databind.JsonNode;
import dev.indiedev.dmq.inventory.enums.Result;
import dev.indiedev.dmq.inventory.model.ProcessingAttempt;
import java.net.http.HttpClient;
import java.time.Duration;
import java.time.Instant;
import java.util.Map;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.data.mongodb.core.MongoTemplate;
import org.springframework.data.mongodb.core.query.Criteria;
import org.springframework.data.mongodb.core.query.Query;
import org.springframework.data.mongodb.core.query.Update;
import org.springframework.http.client.JdkClientHttpRequestFactory;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClient;

@Component
@ConditionalOnProperty(name = "dmq.consumer.enabled", havingValue = "true", matchIfMissing = true)
public class DmqConsumer {

    private final RestClient broker;
    private final InventoryService inventory;
    private final String consumerId;
    private final MongoTemplate mongo;

    public DmqConsumer(
            RestClient.Builder builder,
            InventoryService inventory,
            MongoTemplate mongo,
            @Value("${DMQ_BROKER_URL:http://localhost:8080}") String brokerUrl,
            @Value("${dmq.consumer.id}") String consumerId
    ) {
        var http = HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(2)).build();
        var factory = new JdkClientHttpRequestFactory(http);
        factory.setReadTimeout(Duration.ofSeconds(3));
        this.broker = builder.baseUrl(brokerUrl).requestFactory(factory).build();
        this.inventory = inventory;
        this.mongo = mongo;
        this.consumerId = consumerId;
    }

    @Scheduled(fixedDelayString = "${dmq.consumer.poll-delay-ms}")
    public void poll() {
        Claim claim;
        try {
            claim = broker.post().uri("/api/v1/deliveries/claim")
                .body(Map.of("topic", "orders", "consumerId", consumerId))
                .retrieve().body(Claim.class);
        } catch (org.springframework.web.client.ResourceAccessException unavailable) {
            return;
        }
        if (claim == null) {
            return;
        }

        JsonNode event = claim.message().payload();
        if (!"ORDER_CREATED".equals(claim.message().eventType()) || event == null) {
            recordInvalid(claim.deliveryId());
            return;
        }

        String orderId = event.path("orderId").textValue();
        String productId = event.path("productId").textValue();
        JsonNode quantity = event.path("quantity");
        if (orderId == null || orderId.isBlank() || productId == null || productId.isBlank()
                || !quantity.isIntegralNumber() || !quantity.canConvertToInt() || quantity.intValue() <= 0) {
            recordInvalid(claim.deliveryId());
            return;
        }

        Result result = inventory.deductStock(orderId, productId, quantity.intValue());
        String outcome = switch (result) {
            case DEDUCTED -> "processed";
            case ALREADY_PROCESSED -> "duplicate";
            case UNKNOWN_PRODUCT -> "unknown-product";
            case INSUFFICIENT_STOCK -> "insufficient-stock";
        };
        mongo.insert(new ProcessingAttempt(claim.deliveryId(), orderId, productId,
                quantity.intValue(), outcome, Instant.now(), false));

        boolean success = result == Result.DEDUCTED || result == Result.ALREADY_PROCESSED;
        finish(claim.deliveryId(), success ? null : outcome);
        if (success) {
            mongo.updateFirst(Query.query(Criteria.where("deliveryId").is(claim.deliveryId())),
                    new Update().set("acknowledged", true), ProcessingAttempt.class);
        }
    }

    private void recordInvalid(String deliveryId) {
        mongo.insert(new ProcessingAttempt(deliveryId, null, null, 0,
                "invalid-order-event", Instant.now(), false));
        finish(deliveryId, "invalid-order-event");
    }

    private void finish(String id, String reason) {
        String action = reason == null ? "ack" : "fail";
        Map<String, String> body = reason == null ? Map.of("consumerId", consumerId)
                : Map.of("consumerId", consumerId, "reason", reason);
        broker.post().uri("/api/v1/deliveries/{id}/{action}", id, action)
                .body(body).retrieve().toBodilessEntity();
    }

    record Claim(String deliveryId, Message message) {}
    record Message(String eventType, JsonNode payload) {}
}
