package dev.indiedev.dmq.inventory.model;

import jakarta.validation.Validation;
import jakarta.validation.ValidatorFactory;
import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

class DeductionRequestTests {

    @Test
    void acceptsPositiveQuantityAndRejectsMissingZeroOrNegativeQuantity() {
        try (ValidatorFactory factory = Validation.buildDefaultValidatorFactory()) {
            var validator = factory.getValidator();
            assertTrue(validator.validate(new DeductionRequest("ORD-1001", "P-1001", 2)).isEmpty());

            for (Integer quantity : new Integer[] {null, 0, -1}) {
                var violations = validator.validate(new DeductionRequest("ORD-1001", "P-1001", quantity));
                assertEquals(1, violations.size());
                assertEquals("quantity", violations.iterator().next().getPropertyPath().toString());
            }
        }
    }
}
