package dev.indiedev.dmq.order.service;

import java.util.Map;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClient;

@Component
public class BrokerClient {

    private final RestClient client;

    public BrokerClient(
            RestClient.Builder builder,
            @Value("${dmq.broker.base-url}") String baseUrl
    ) {
        this.client = builder.baseUrl(baseUrl).build();
    }

    public void publishOrderCreated(String orderId, Map<String, Object> event) {
        client.post()
                .uri("/api/v1/messages")
                .contentType(MediaType.APPLICATION_JSON)
                .body(new PublishMessageRequest("orders", "ORDER_CREATED", orderId, event))
                .retrieve()
                .toBodilessEntity();
    }

    private record PublishMessageRequest(
            String topic,
            String eventType,
            String key,
            Map<String, Object> payload
    ) {}
}
