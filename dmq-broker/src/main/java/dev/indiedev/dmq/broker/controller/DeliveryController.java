package dev.indiedev.dmq.broker.controller;

import dev.indiedev.dmq.broker.model.BrokerMessage;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import org.springframework.data.domain.Sort;
import org.springframework.data.mongodb.core.FindAndModifyOptions;
import org.springframework.data.mongodb.core.MongoTemplate;
import org.springframework.data.mongodb.core.query.Criteria;
import org.springframework.data.mongodb.core.query.Query;
import org.springframework.data.mongodb.core.query.Update;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

@RestController
@RequestMapping("/api/v1/deliveries")
public class DeliveryController {

    private final MongoTemplate mongo;

    public DeliveryController(MongoTemplate mongo) {
        this.mongo = mongo;
    }

    @PostMapping("/claim")
    public ResponseEntity<ClaimResponse> claim(@Valid @RequestBody ClaimRequest request) {
        Criteria claimable = Criteria.where("topic").is(request.topic())
                .and("deliveryStatus").in("pending", null);
        Query query = Query.query(claimable).with(Sort.by("publishedAt", "id"));
        Update update = new Update().set("deliveryStatus", "in-flight")
                .set("consumerId", request.consumerId());

        BrokerMessage message = mongo.findAndModify(
                query, update, FindAndModifyOptions.options().returnNew(true), BrokerMessage.class);
        if (message == null) {
            return ResponseEntity.noContent().build();
        }
        return ResponseEntity.ok(new ClaimResponse(message.id(), message));
    }

    @PostMapping("/{deliveryId}/ack")
    public DeliveryResponse acknowledge(
            @PathVariable String deliveryId, @Valid @RequestBody AckRequest request) {
        return finish(deliveryId, request.consumerId(), "acknowledged", null);
    }

    @PostMapping("/{deliveryId}/fail")
    public DeliveryResponse fail(
            @PathVariable String deliveryId, @Valid @RequestBody FailureRequest request) {
        return finish(deliveryId, request.consumerId(), "failed", request.reason());
    }

    private DeliveryResponse finish(String id, String consumerId, String status, String reason) {
        Query owned = Query.query(Criteria.where("id").is(id)
                .and("consumerId").is(consumerId).and("deliveryStatus").is("in-flight"));
        Update update = new Update().set("deliveryStatus", status).set("failureReason", reason);

        if (mongo.updateFirst(owned, update, BrokerMessage.class).getMatchedCount() == 1) {
            return new DeliveryResponse(status);
        }

        BrokerMessage existing = mongo.findById(id, BrokerMessage.class);
        if (existing == null) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Unknown delivery");
        }
        if (consumerId.equals(existing.consumerId()) && status.equals(existing.deliveryStatus())) {
            return new DeliveryResponse(status);
        }
        throw new ResponseStatusException(HttpStatus.CONFLICT, "Delivery owner or state does not match");
    }

    public record ClaimRequest(@NotBlank String topic, @NotBlank String consumerId) {}
    public record ClaimResponse(String deliveryId, BrokerMessage message) {}
    public record AckRequest(@NotBlank String consumerId) {}
    public record FailureRequest(@NotBlank String consumerId, @NotBlank String reason) {}
    public record DeliveryResponse(String status) {}
}
