package dev.indiedev.dmq.order.repository;

import dev.indiedev.dmq.order.model.Order;
import org.springframework.data.mongodb.repository.MongoRepository;

import java.util.List;

public interface OrderRepository extends MongoRepository<Order, String> {
    List<Order> findTop50ByOrderByEventCreatedAtDescIdDesc();

    long countByPublishStatus(String publishStatus);
}
