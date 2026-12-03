package dev.indiedev.dmq.broker.repository;

import dev.indiedev.dmq.broker.model.BrokerMessage;
import org.springframework.data.mongodb.repository.MongoRepository;

public interface BrokerMessageRepository extends MongoRepository<BrokerMessage, String> {
}
