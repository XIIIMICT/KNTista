import { DocumentBuilder } from "@nestjs/swagger";

/**
 * Shared by the HTTP bootstrap and the in-process OpenAPI exporter so the
 * committed frontend contract can never drift from the running service.
 */
export function createSwaggerConfig() {
    return new DocumentBuilder()
        .setTitle("KNTista-api")
        .setDescription("Backend for the KNTista project")
        .setVersion("0.0.1")
        .addServer("/api/v1")
        .build();
}
