package dev.indiedev.dmq.inventory.controller;

import dev.indiedev.dmq.inventory.model.InventoryItem;
import dev.indiedev.dmq.inventory.model.ProcessingAttempt;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.data.domain.Sort;
import org.springframework.data.mongodb.core.MongoTemplate;
import org.springframework.data.mongodb.core.query.Criteria;
import org.springframework.data.mongodb.core.query.Query;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
public class InventoryPlaygroundController {

    private final MongoTemplate mongo;
    private final Consumer consumer;

    public InventoryPlaygroundController(
            MongoTemplate mongo,
            @Value("${spring.application.name}") String serviceName,
            @Value("${spring.kafka.consumer.group-id}") String groupId,
            @Value("${dmq.consumer.enabled:true}") boolean enabled
    ) {
        this.mongo = mongo;
        this.consumer = new Consumer(!enabled, 0, 0, serviceName, groupId);
    }

    @GetMapping("/api/v1/playground")
    public Snapshot snapshot(@org.springframework.web.bind.annotation.RequestParam(defaultValue = "all") String mode) {
        List<Stock> stock = mongo.find(new Query().with(Sort.by("productId")), InventoryItem.class)
                .stream().map(item -> new Stock(item.productId(), item.name(), item.availableQuantity(),
                        item.initialQuantity(), item.initialQuantity() - item.availableQuantity())).toList();
        Map<String, String> names = stock.stream().collect(Collectors.toMap(Stock::productId, Stock::name,
                (first, second) -> first));

        long received = count(source(mode));
        long processed = count(source(mode).and("result").is("processed"));
        long failed = count(source(mode).and("result").nin("processed", "duplicate"));
        long acknowledged = count(source(mode).and("acknowledged").is(true));

        Query recent = Query.query(source(mode).and("orderId").ne(null))
                .with(Sort.by(Sort.Direction.DESC, "timestamp", "deliveryId")).limit(50);
        List<History> history = mongo.find(recent, ProcessingAttempt.class).stream()
                .map(attempt -> new History(attempt.orderId(), attempt.productId(),
                        names.getOrDefault(attempt.productId(), attempt.productId()),
                        attempt.quantity(), attempt.result(), attempt.timestamp())).toList();
        return new Snapshot(stock, consumer, new Metrics(received, processed, failed, acknowledged), history);
    }

    private Criteria source(String mode) {
        return switch (mode) {
            case "kafka" -> Criteria.where("_id").regex("^(kafka:|orders:)");
            case "rest" -> Criteria.where("_id").regex("^rest:");
            case "dmq" -> Criteria.where("_id").not().regex("^(rest:|kafka:|orders:)");
            default -> new Criteria();
        };
    }

    private long count(Criteria criteria) {
        return mongo.count(Query.query(criteria), ProcessingAttempt.class);
    }

    public record Snapshot(List<Stock> stock, Consumer consumer, Metrics metrics, List<History> history) {}
    public record Stock(String productId, String name, int available, int initial, int sold) {}
    public record Consumer(boolean paused, int delay, int failureProbability, String id, String group) {}
    public record Metrics(long received, long processed, long failed, long acknowledged) {}
    public record History(String orderId, String productId, String product, int quantity,
                          String result, Instant timestamp) {}
}
