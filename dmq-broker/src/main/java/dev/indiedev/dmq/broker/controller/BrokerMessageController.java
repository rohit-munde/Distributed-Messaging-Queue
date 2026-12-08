package dev.indiedev.dmq.broker.controller;

import dev.indiedev.dmq.broker.model.BrokerMessage;
import dev.indiedev.dmq.broker.model.PublishMessageEvent;
import dev.indiedev.dmq.broker.model.PublishMessageResponse;
import dev.indiedev.dmq.broker.repository.BrokerMessageRepository;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RestController;

import java.time.Instant;

@RestController
@RequestMapping("/api/v1/messages")
public class BrokerMessageController {

    private final BrokerMessageRepository repository;

    public BrokerMessageController(BrokerMessageRepository repository) {
        this.repository = repository;
    }

    @PostMapping
    public ResponseEntity<PublishMessageResponse> publish(@Valid @RequestBody PublishMessageEvent request) {
        BrokerMessage message = new BrokerMessage(
                null,
                request.topic(),
                request.eventType(),
                request.key(),
                request.payload(),
                Instant.now(),
                "pending",
                null,
                null
        );

        BrokerMessage saved = repository.insert(message);
        var response = new PublishMessageResponse(saved.id(), saved.publishedAt());
        return ResponseEntity.status(HttpStatus.CREATED).body(response);
    }
}
