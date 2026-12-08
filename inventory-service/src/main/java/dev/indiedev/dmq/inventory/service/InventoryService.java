package dev.indiedev.dmq.inventory.service;

import dev.indiedev.dmq.inventory.enums.Result;
import dev.indiedev.dmq.inventory.model.InventoryItem;
import jakarta.annotation.PostConstruct;
import org.springframework.data.mongodb.core.MongoTemplate;
import org.springframework.data.mongodb.core.query.Criteria;
import org.springframework.data.mongodb.core.query.Query;
import org.springframework.data.mongodb.core.query.Update;
import org.springframework.stereotype.Service;

import java.util.List;

@Service
public class InventoryService {

    private final MongoTemplate mongoTemplate;


    public InventoryService(MongoTemplate mongoTemplate) {
        this.mongoTemplate = mongoTemplate;
    }

    @PostConstruct
    public void seed() {
        seed("P-1001", "Mechanical Keyboard", 100);
        seed("P001", "iPhone 17", 1000);
        seed("P002", "MacBook Pro", 500);
        seed("P003", "AirPods Pro", 2000);
        seed("P004", "Apple Watch", 800);
        seed("P005", "iPad Pro", 600);
    }

    private void seed(String productId, String name, int quantity) {
        Query query = Query.query(Criteria.where("productId").is(productId));
        Update update = new Update()
                .setOnInsert("productId", productId)
                .setOnInsert("name", name)
                .setOnInsert("initialQuantity", quantity)
                .setOnInsert("availableQuantity", quantity)
                .setOnInsert("processedOrderIds", List.of());

        mongoTemplate.upsert(query, update, InventoryItem.class);
    }

    public Result deductStock(String orderId, String productId, int quantity) {
        // One atomic update: only matches if the product exists, has enough stock,
        // and hasn't already processed this order. Safe under concurrent/duplicate requests.
        Query query = Query.query(Criteria.where("productId").is(productId)
                .and("availableQuantity").gte(quantity)
                .and("processedOrderIds").ne(orderId));
        Update update = new Update()
                .inc("availableQuantity", -quantity)
                .addToSet("processedOrderIds", orderId);

        if (mongoTemplate.updateFirst(query, update, InventoryItem.class).getModifiedCount() == 1) {
            return Result.DEDUCTED;
        }

        // Nothing matched: read the item to work out why.
        InventoryItem item = mongoTemplate.findOne(
                Query.query(Criteria.where("productId").is(productId)), InventoryItem.class);
        if (item == null) {
            return Result.UNKNOWN_PRODUCT;
        }
        if (item.processedOrderIds() != null && item.processedOrderIds().contains(orderId)) {
            return Result.ALREADY_PROCESSED;
        }
        return Result.INSUFFICIENT_STOCK;
    }
}
