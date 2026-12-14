package dev.indiedev.dmq.order.controller;

import jakarta.annotation.PreDestroy;
import java.time.Duration;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.Properties;
import java.util.concurrent.TimeUnit;
import org.apache.kafka.clients.consumer.KafkaConsumer;
import org.apache.kafka.common.KafkaException;
import org.apache.kafka.common.TopicPartition;
import org.apache.kafka.common.serialization.StringDeserializer;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

@RestController
public class KafkaPlaygroundController {
    private static final String TOPIC = "orders";
    private static final int LIMIT = 50;
    private final String group;
    private final KafkaConsumer<String, String> reader;

    public KafkaPlaygroundController(@Value("${spring.kafka.bootstrap-servers}") String servers,
                                    @Value("${playground.inventory-group:inventory-service}") String group) {
        this.group = group;
        Properties config = new Properties();
        config.put("bootstrap.servers", servers);
        config.put("group.id", group);
        config.put("client.id", "playground-inspector");
        config.put("enable.auto.commit", "false");
        config.put("allow.auto.create.topics", "false");
        config.put("default.api.timeout.ms", "2000");
        reader = new KafkaConsumer<>(config, new StringDeserializer(), new StringDeserializer());
    }

    @GetMapping("/api/v1/playground/kafka")
    public synchronized Snapshot snapshot() {
        try {
            var partitions = reader.partitionsFor(TOPIC).stream()
                    .map(p -> new TopicPartition(TOPIC, p.partition())).toList();
            // Manual assignment lets us inspect the group's offsets without joining its rebalance.
            reader.assign(partitions);
            var ends = reader.endOffsets(partitions);
            var starts = reader.beginningOffsets(partitions);
            var commits = reader.committed(ends.keySet());
            var offsets = new ArrayList<Partition>();
            boolean hasRecords = false;
            for (var p : partitions) {
                long end = ends.get(p);
                long start = Math.max(starts.get(p), end - LIMIT);
                reader.seek(p, start);
                hasRecords |= start < end;
                var commit = commits.get(p);
                offsets.add(new Partition(p.partition(), end, commit == null ? null : commit.offset()));
            }

            var records = new ArrayList<Message>();
            long deadline = System.nanoTime() + TimeUnit.SECONDS.toNanos(2);
            while (hasRecords && System.nanoTime() < deadline) {
                for (var r : reader.poll(Duration.ofMillis(150))) {
                    if (r.offset() < ends.get(new TopicPartition(TOPIC, r.partition()))) {
                        records.add(new Message(r.key(), r.partition(), r.offset(), r.timestamp(), r.value()));
                    }
                }
                hasRecords = partitions.stream().anyMatch(p -> reader.position(p) < ends.get(p));
            }
            if (hasRecords) {
                throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE, "Kafka read timed out");
            }
            records.sort(Comparator.comparingLong(Message::timestamp).thenComparingLong(Message::offset).reversed());
            return new Snapshot(TOPIC, group, offsets, records.stream().limit(LIMIT).toList());
        } catch (KafkaException ex) {
            throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE, "Kafka is unavailable", ex);
        }
    }

    @PreDestroy
    public synchronized void close() {
        reader.close(Duration.ofSeconds(1));
    }

    public record Partition(int partition, long end, Long committed) {}
    public record Message(String key, int partition, long offset, long timestamp, String value) {}
    public record Snapshot(String topic, String group, List<Partition> partitions, List<Message> messages) {}
}
