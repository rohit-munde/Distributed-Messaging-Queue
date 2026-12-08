package dev.indiedev.dmq.broker.controller;

import dev.indiedev.dmq.broker.model.BrokerMessage;
import java.time.Instant;
import java.util.List;
import org.springframework.data.domain.Sort;
import org.springframework.data.mongodb.core.MongoTemplate;
import org.springframework.data.mongodb.core.query.Criteria;
import org.springframework.data.mongodb.core.query.Query;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
public class BrokerPlaygroundController {

    private static final String MODEL = "point-to-point";
    private final MongoTemplate mongo;

    public BrokerPlaygroundController(MongoTemplate mongo) {
        this.mongo = mongo;
    }

    @GetMapping("/api/v1/playground")
    public Snapshot snapshot() {
        Query inFlight = Query.query(Criteria.where("deliveryStatus").is("in-flight"));
        List<String> consumers = mongo.findDistinct(inFlight, "consumerId", BrokerMessage.class, String.class)
                .stream().sorted().toList();
        long persisted = mongo.count(new Query(), BrokerMessage.class);
        long pending = mongo.count(Query.query(Criteria.where("deliveryStatus").in("pending", null)),
                BrokerMessage.class);
        long rate = mongo.count(Query.query(Criteria.where("publishedAt").gte(Instant.now().minusSeconds(1))),
                BrokerMessage.class);
        Metrics metrics = new Metrics(persisted, persisted, pending, mongo.count(inFlight, BrokerMessage.class),
                count("acknowledged"), count("failed"), rate, consumers.size());

        Query recent = new Query().with(Sort.by(Sort.Direction.DESC, "publishedAt", "id")).limit(50);
        List<Message> messages = mongo.find(recent, BrokerMessage.class).stream().map(this::toMessage).toList();
        return new Snapshot("orders", MODEL, metrics, List.of(new Group("inventory", consumers)), messages);
    }

    private long count(String status) {
        return mongo.count(Query.query(Criteria.where("deliveryStatus").is(status)), BrokerMessage.class);
    }

    private Message toMessage(BrokerMessage message) {
        String status = message.deliveryStatus() == null ? "pending" : message.deliveryStatus();
        Delivery delivery = new Delivery("inventory", "inventory", status,
                message.consumerId() == null ? 0 : 1, message.consumerId(), message.failureReason());
        return new Message(message.id(), message.topic(), MODEL, message.publishedAt(),
                message.payload(), message.eventType(), List.of(delivery));
    }

    public record Snapshot(String topic, String model, Metrics metrics, List<Group> groups, List<Message> messages) {}
    public record Metrics(long published, long persisted, long pending, long inFlight,
                          long acknowledged, long failed, long rate, int activeConsumers) {}
    public record Group(String name, List<String> consumers) {}
    public record Message(String id, String topic, String model, Instant publishedAt,
                          Object payload, String eventType, List<Delivery> deliveries) {}
    public record Delivery(String group, String role, String status, int attempts, String consumerId, String result) {}
}
