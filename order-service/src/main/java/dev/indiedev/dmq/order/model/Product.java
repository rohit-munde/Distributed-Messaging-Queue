package dev.indiedev.dmq.order.model;

import java.util.List;

public record Product(String id, String name, int price) {

    public static final List<Product> CATALOGUE = List.of(
            new Product("P001", "iPhone 17", 82900),
            new Product("P002", "MacBook Pro", 169900),
            new Product("P003", "AirPods Pro", 24900),
            new Product("P004", "Apple Watch", 46900),
            new Product("P005", "iPad Pro", 99900));
}
