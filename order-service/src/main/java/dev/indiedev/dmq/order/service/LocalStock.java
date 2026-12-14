package dev.indiedev.dmq.order.service;

import dev.indiedev.dmq.order.model.Order;
import dev.indiedev.dmq.order.model.Product;
import org.springframework.data.mongodb.core.MongoTemplate;
import org.springframework.data.mongodb.core.query.*;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;
import java.util.List;
import java.util.Map;

@RestController
public class LocalStock {
    private final MongoTemplate mongo;
    public LocalStock(MongoTemplate mongo) {
        this.mongo = mongo;
        for (var product : Product.CATALOGUE) {
            mongo.upsert(Query.query(Criteria.where("_id").is(product.id())),
                    new Update().setOnInsert("available", 100).setOnInsert("name", product.name()), Item.class);
        }
    }

    public String reserve(Order.Event event) {
        var match = Criteria.where("_id").is(event.productId()).and("available").gte(event.quantity());
        long changed = mongo.updateFirst(Query.query(match),
                new Update().inc("available", -event.quantity()), Item.class).getModifiedCount();
        return changed == 1 ? "confirmed" : "out-of-stock";
    }

    @GetMapping("/api/v1/playground/local-stock")
    public Map<String, Object> snapshot() {
        return Map.of("stock", mongo.findAll(Item.class).stream().map(item ->
                new Stock(item.id(), item.name(), item.available(), 100, 100 - item.available())).toList(),
                "history", List.of(), "consumer", Map.of("paused", false));
    }

    @org.springframework.data.mongodb.core.mapping.Document("monolithStock")
    record Item(String id, String name, int available) {}
    record Stock(String productId, String name, int available, int initial, int sold) {}
}
