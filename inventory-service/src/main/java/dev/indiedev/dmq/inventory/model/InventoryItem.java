package dev.indiedev.dmq.inventory.model;

import java.util.Set;

public record InventoryItem(
        String productId,
        String name,
        int initialQuantity,
        int availableQuantity,
        Set<String> processedOrderIds
) {
}
