# ==============================================================================
# Stage 1: Build con Maven y Eclipse Temurin JDK 21
# ==============================================================================
FROM maven:3.9.9-eclipse-temurin-21-alpine AS builder
WORKDIR /build

COPY pom.xml .
RUN mvn dependency:go-offline -B

COPY src ./src
RUN mvn clean package -DskipTests -B

# ==============================================================================
# Stage 2: Runtime ligero con JRE 21 y usuario no-root
# ==============================================================================
FROM eclipse-temurin:21-jre-alpine
WORKDIR /app

RUN apk add --no-cache curl postgresql-client \
    && addgroup -S igav \
    && adduser -S igav -G igav \
    && mkdir -p /app/logs /app/backups \
    && chown -R igav:igav /app

COPY --from=builder --chown=igav:igav /build/target/igav-backend.jar /app/igav-backend.jar

USER igav

EXPOSE 8080

HEALTHCHECK --interval=30s --timeout=5s --start-period=40s --retries=3 \
    CMD curl -fsS http://localhost:8080/actuator/health || exit 1

ENTRYPOINT ["java", "-XX:+UseContainerSupport", "-XX:MaxRAMPercentage=75.0", "-jar", "/app/igav-backend.jar"]
