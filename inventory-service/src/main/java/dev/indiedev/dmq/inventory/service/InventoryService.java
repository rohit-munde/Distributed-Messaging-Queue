package dev.indiedev.dmq.inventory.service;

import dev.indiedev.dmq.inventory.enums.Result;
import dev.indiedev.dmq.inventory.model.InventoryItem;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.data.mongodb.core.MongoTemplate;
import org.springframework.data.mongodb.core.query.Criteria;
import org.springframework.data.mongodb.core.query.Query;
import org.springframework.data.mongodb.core.query.Update;
import org.springframework.stereotype.Service;

import java.util.HashSet;

@Service
public class InventoryService implements ApplicationRunner {


    private final MongoTemplate mongoTemplate;


    public InventoryService(MongoTemplate mongoTemplate) {
        this.mongoTemplate = mongoTemplate;
    }

    @Override
    public void run(ApplicationArguments args) throws Exception {
        seed();
    }

    public void seed() {
        Query query = Query.query(Criteria.where("productId").is("P-1001"));
        Update update = new Update()
                .setOnInsert("productId", "P-1001")
                .setOnInsert("name", "Mechanical Keyboard")
                .setOnInsert("initialQuantity", 100)
                .setOnInsert("availableQuantity", 100)
                .setOnInsert("processedOrderIds", new HashSet<String>());

        mongoTemplate.upsert(query, update, InventoryItem.class);
    }

    public Result deductStock(String orderId, String productId, int quantity) {
        // One atomic update: only matches if the product exists, has enough stock,
        //        // and hasn't already processed this order. Safe under concurrent/duplicate requests.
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
