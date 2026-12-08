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
            @Value("${dmq.consumer.enabled}") boolean enabled,
            @Value("${dmq.consumer.id}") String consumerId
    ) {
        this.mongo = mongo;
        this.consumer = new Consumer(!enabled, 0, 0, consumerId, "inventory");
    }

    @GetMapping("/api/v1/playground")
    public Snapshot snapshot() {
        List<Stock> stock = mongo.find(new Query().with(Sort.by("productId")), InventoryItem.class)
                .stream().map(item -> new Stock(item.productId(), item.name(), item.availableQuantity(),
                        item.initialQuantity(), item.initialQuantity() - item.availableQuantity())).toList();
        Map<String, String> names = stock.stream().collect(Collectors.toMap(Stock::productId, Stock::name,
                (first, second) -> first));

        long received = mongo.count(new Query(), ProcessingAttempt.class);
        long processed = count(Criteria.where("result").is("processed"));
        long failed = count(Criteria.where("result").nin("processed", "duplicate"));
        long acknowledged = count(Criteria.where("acknowledged").is(true));

        Query recent = Query.query(Criteria.where("orderId").ne(null))
                .with(Sort.by(Sort.Direction.DESC, "timestamp", "deliveryId")).limit(50);
        List<History> history = mongo.find(recent, ProcessingAttempt.class).stream()
                .map(attempt -> new History(attempt.orderId(), attempt.productId(),
                        names.getOrDefault(attempt.productId(), attempt.productId()),
                        attempt.quantity(), attempt.result(), attempt.timestamp())).toList();
        return new Snapshot(stock, consumer, new Metrics(received, processed, failed, acknowledged), history);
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
