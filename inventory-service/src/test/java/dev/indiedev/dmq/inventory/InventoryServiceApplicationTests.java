package dev.indiedev.dmq.inventory;

import org.junit.jupiter.api.Test;
import org.springframework.boot.test.context.SpringBootTest;

@SpringBootTest(properties = "dmq.consumer.enabled=false")
class InventoryServiceApplicationTests {
    @Test
    void contextLoads() {
    }
}
