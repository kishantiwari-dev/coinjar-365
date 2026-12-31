# Stage 1: Build Spring Boot 4.1.1 / Java 21 app
FROM maven:3.9.9-eclipse-temurin-21 AS build
WORKDIR /app
COPY pom.xml .
COPY src ./src
RUN mvn -B -DskipTests clean package

# Stage 2: Minimal Java 21 runtime
FROM eclipse-temurin:21-jre-alpine
WORKDIR /app
RUN addgroup -S appgroup && adduser -S appuser -G appgroup \
    && mkdir -p /app/data/jars && chown -R appuser:appgroup /app
COPY --from=build /app/target/*.jar app.jar
USER appuser

ENV PORT=8080
ENV SAVINGS_DATA_DIR=/app/data/jars
EXPOSE 8080

ENTRYPOINT ["java", "-XX:+UseContainerSupport", "-XX:MaxRAMPercentage=75.0", "-jar", "/app/app.jar"]
