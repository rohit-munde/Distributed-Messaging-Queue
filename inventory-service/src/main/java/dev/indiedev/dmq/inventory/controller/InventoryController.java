package dev.indiedev.dmq.inventory.controller;

import dev.indiedev.dmq.inventory.enums.Result;
import dev.indiedev.dmq.inventory.model.DeductionRequest;
import dev.indiedev.dmq.inventory.model.DeductionResponse;
import dev.indiedev.dmq.inventory.service.InventoryService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/inventory")
public class InventoryController {

    private final InventoryService inventoryService;
    private final org.springframework.data.mongodb.core.MongoTemplate mongo;

    public InventoryController(InventoryService inventoryService, org.springframework.data.mongodb.core.MongoTemplate mongo) {
        this.mongo = mongo;
        this.inventoryService = inventoryService;
    }

    @PostMapping("/deductions")
    public ResponseEntity<DeductionResponse> deduct(@Valid @RequestBody DeductionRequest request) {

        Result result = inventoryService.deductStock(request.orderId(), request.productId(), request.quantity());

        String outcome = switch (result) {
            case DEDUCTED -> "processed";
            case ALREADY_PROCESSED -> "duplicate";
            case UNKNOWN_PRODUCT -> "unknown-product";
            case INSUFFICIENT_STOCK -> "insufficient-stock";
        };
        mongo.save(new dev.indiedev.dmq.inventory.model.ProcessingAttempt("rest:" + request.orderId(),
                request.orderId(), request.productId(), request.quantity(), outcome, java.time.Instant.now(), false));
        HttpStatus status = switch (result) {
            case DEDUCTED, ALREADY_PROCESSED -> HttpStatus.OK;
            case UNKNOWN_PRODUCT -> HttpStatus.NOT_FOUND;
            case INSUFFICIENT_STOCK -> HttpStatus.CONFLICT;
        };

        return ResponseEntity.status(status).body(new DeductionResponse(result));
    }
}
