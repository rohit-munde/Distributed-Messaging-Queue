package dev.indiedev.dmq.order.controller;

import dev.indiedev.dmq.order.model.Order;
import dev.indiedev.dmq.order.model.Product;
import dev.indiedev.dmq.order.repository.OrderRepository;
import java.util.List;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
public class OrderPlaygroundController {

    private final OrderRepository orders;

    public OrderPlaygroundController(OrderRepository orders) {
        this.orders = orders;
    }

    @GetMapping("/api/v1/playground")
    public Snapshot snapshot(@org.springframework.web.bind.annotation.RequestParam(required = false) String mode) {
        if (mode != null) {
            return new Snapshot(Product.CATALOGUE, new Producer(false, 0),
                    new Metrics(orders.countByMode(mode), orders.countByModeAndPublishStatus(mode, "published"),
                            orders.countByModeAndPublishStatus(mode, "failed")),
                    orders.findTop50ByModeOrderByEventCreatedAtDescIdDesc(mode));
        }
        return new Snapshot(Product.CATALOGUE, new Producer(false, 0),
                new Metrics(orders.count(), orders.countByPublishStatus("published"),
                        orders.countByPublishStatus("failed")),
                orders.findTop50ByOrderByEventCreatedAtDescIdDesc());
    }

    public record Snapshot(List<Product> products, Producer producer, Metrics metrics, List<Order> orders) {}
    public record Producer(boolean running, int rate) {}
    public record Metrics(long generated, long published, long failed) {}
}
