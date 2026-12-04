package dev.indiedev.dmq.order.repository;

import dev.indiedev.dmq.order.model.Order;
import org.springframework.data.mongodb.repository.MongoRepository;

public interface OrderRepository extends MongoRepository<Order, String> {
}
