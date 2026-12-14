package dev.indiedev.dmq.order.service;

import com.fasterxml.jackson.databind.ObjectMapper;
import dev.indiedev.dmq.order.model.Order;
import java.util.Map;
import java.util.Set;
import java.util.concurrent.TimeUnit;
import org.apache.kafka.clients.admin.NewTopic;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.data.mongodb.core.MongoTemplate;
import org.springframework.data.mongodb.core.query.*;
import org.springframework.kafka.annotation.KafkaListener;
import org.springframework.kafka.core.KafkaTemplate;
import org.springframework.stereotype.Component;
import org.springframework.web.client.HttpClientErrorException;
import org.springframework.web.client.RestClient;

@Component
public class BrokerClient {
    private final KafkaTemplate<String, String> kafka;
    private final ObjectMapper json;
    private final MongoTemplate mongo;
    private final RestClient inventory;
    private final RestClient dmq;
    private final LocalStock stock;

    public BrokerClient(KafkaTemplate<String, String> kafka, ObjectMapper json, MongoTemplate mongo,
                        LocalStock stock, @Value("${INVENTORY_URL:http://localhost:8082}") String url,
                        @Value("${DMQ_BROKER_URL:http://localhost:8080}") String broker) {
        this.kafka = kafka;
        this.json = json;
        this.mongo = mongo;
        this.stock = stock;
        var factory = new org.springframework.http.client.SimpleClientHttpRequestFactory();
        factory.setConnectTimeout(1000);
        factory.setReadTimeout(2500);
        inventory = RestClient.builder().requestFactory(factory).baseUrl(url).build();
        dmq = RestClient.builder().requestFactory(factory).baseUrl(broker).build();
    }

    @Bean
    NewTopic ordersTopic() {
        return new NewTopic("orders", 1, (short) 1);
    }

    @Bean
    NewTopic inventoryResults() {
        return new NewTopic("inventory-results", 1, (short) 1);
    }

    public String dispatch(String mode, Order.Event event) throws Exception {
        return switch (mode) {
            case "monolith" -> stock.reserve(event);
            case "rest" -> {
                try {
                    inventory.post().uri("/api/v1/inventory/deductions")
                            .body(Map.of("orderId", event.orderId(), "productId", event.productId(),
                                    "quantity", event.quantity())).retrieve().toBodilessEntity();
                    yield "confirmed";
                } catch (HttpClientErrorException.Conflict ex) {
                    yield "out-of-stock";
                }
            }
            case "dmq" -> {
                dmq.post().uri("/api/v1/messages").body(Map.of("topic", "orders",
                        "eventType", event.eventType(), "key", event.orderId(), "payload", event))
                        .retrieve().toBodilessEntity();
                yield "sent";
            }
            case "kafka" -> {
                kafka.send("orders", event.orderId(), json.writeValueAsString(event)).get(5, TimeUnit.SECONDS);
                yield "pending";
            }
            default -> throw new IllegalArgumentException(mode);
        };
    }

    @KafkaListener(topics = "inventory-results", groupId = "order-results",
            properties = "auto.offset.reset=earliest")
    public void receive(String payload) throws com.fasterxml.jackson.core.JsonProcessingException {
        var reply = json.readTree(payload);
        String outcome = reply.path("outcome").asText();
        if (!Set.of("confirmed", "out-of-stock", "unknown-product").contains(outcome)) return;
        var match = Criteria.where("_id").is(reply.path("orderId").asText()).and("mode").is("kafka")
                .and("outcome").in("pending", "unconfirmed");
        mongo.updateFirst(Query.query(match), new Update().set("outcome", outcome)
                .set("publishStatus", "published"), Order.class);
    }
}
