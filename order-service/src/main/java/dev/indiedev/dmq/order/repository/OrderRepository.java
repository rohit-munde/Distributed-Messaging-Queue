package dev.indiedev.dmq.order.repository;

import dev.indiedev.dmq.order.model.Order;
import org.springframework.data.mongodb.repository.MongoRepository;

import java.util.List;

public interface OrderRepository extends MongoRepository<Order, String> {
    List<Order> findTop50ByOrderByEventCreatedAtDescIdDesc();

    List<Order> findTop50ByModeOrderByEventCreatedAtDescIdDesc(String mode);
    long countByMode(String mode);
    long countByModeAndPublishStatus(String mode, String status);
    long countByPublishStatus(String publishStatus);
}
