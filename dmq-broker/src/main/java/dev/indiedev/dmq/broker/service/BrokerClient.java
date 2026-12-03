package dev.indiedev.dmq.broker.service;

import dev.indiedev.dmq.broker.model.PublishMessageEvent;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestClient;

import java.util.Map;

@Service
public class BrokerClient {
    private final RestClient client;

    public BrokerClient(RestClient.Builder builder, @Value("${dmq.broker.base-url}") String baseUrl) {
        this.client = builder.baseUrl(baseUrl).build();
    }

    public void publishOrderCreated(String orderId, Map<String, Object> event) {
        client.post()
                .uri("/api/v1/messages")
                .contentType(MediaType.APPLICATION_JSON)
                .body(new PublishMessageEvent(
                        "orders",
                        "ORDER_CREATED",
                        orderId,
                        event
                ))
                .retrieve()
                .toBodilessEntity();
    }
}
