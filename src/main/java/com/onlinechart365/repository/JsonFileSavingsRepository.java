package com.onlinechart365.repository;

import com.onlinechart365.model.ChallengeData;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Repository;
import tools.jackson.databind.ObjectMapper;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.AtomicMoveNotSupportedException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.StandardCopyOption;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.locks.ReentrantReadWriteLock;
import java.util.regex.Pattern;

@Repository
public class JsonFileSavingsRepository implements SavingsRepository {

    private static final Logger log = LoggerFactory.getLogger(JsonFileSavingsRepository.class);
    private static final Pattern SAFE_JAR_ID = Pattern.compile("^[A-Za-z0-9_-]{12,64}$");

    private final Path dataDir;
    private final ObjectMapper objectMapper;
    private final ConcurrentHashMap<String, ReentrantReadWriteLock> locks = new ConcurrentHashMap<>();

    public JsonFileSavingsRepository(
            @Value("${savings.data-dir:data/jars}") String dataDirPath,
            ObjectMapper objectMapper
    ) {
        this.dataDir = Path.of(dataDirPath).toAbsolutePath().normalize();
        this.objectMapper = objectMapper;
    }

    public static String validateJarId(String raw) {
        if (raw == null || raw.isBlank()) {
            throw new IllegalArgumentException("Missing X-Jar-Id header.");
        }
        String trimmed = raw.trim();
        if (!SAFE_JAR_ID.matcher(trimmed).matches()) {
            throw new IllegalArgumentException("Invalid X-Jar-Id format (must be 12-64 letters, digits, '_' or '-').");
        }
        return trimmed;
    }

    @Override
    public ChallengeData load(String rawJarId) {
        String jarId = validateJarId(rawJarId);
        ReentrantReadWriteLock lock = locks.computeIfAbsent(jarId, k -> new ReentrantReadWriteLock());
        lock.readLock().lock();
        try {
            Path file = resolveSafeFile(jarId);
            if (!Files.exists(file)) {
                return new ChallengeData();
            }
            String json = Files.readString(file, StandardCharsets.UTF_8);
            if (json.isBlank()) {
                return new ChallengeData();
            }
            ChallengeData parsed = objectMapper.readValue(json, ChallengeData.class);
            return parsed != null ? parsed.copy() : new ChallengeData();
        } catch (Exception ex) {
            log.warn("Could not read jar {} — returning fresh jar: {}", jarId, ex.getMessage());
            return new ChallengeData();
        } finally {
            lock.readLock().unlock();
        }
    }

    @Override
    public void save(String rawJarId, ChallengeData data) {
        String jarId = validateJarId(rawJarId);
        ReentrantReadWriteLock lock = locks.computeIfAbsent(jarId, k -> new ReentrantReadWriteLock());
        lock.writeLock().lock();
        try {
            Files.createDirectories(dataDir);
            Path file = resolveSafeFile(jarId);
            String json = objectMapper.writerWithDefaultPrettyPrinter().writeValueAsString(data.copy());
            Path tmp = file.resolveSibling(file.getFileName().toString() + ".tmp");
            Files.writeString(tmp, json, StandardCharsets.UTF_8);
            try {
                Files.move(tmp, file, StandardCopyOption.ATOMIC_MOVE, StandardCopyOption.REPLACE_EXISTING);
            } catch (AtomicMoveNotSupportedException ignored) {
                Files.move(tmp, file, StandardCopyOption.REPLACE_EXISTING);
            }
        } catch (IOException ex) {
            throw new IllegalStateException("Failed to persist jar data.", ex);
        } finally {
            lock.writeLock().unlock();
        }
    }

    @Override
    public void delete(String rawJarId) {
        String jarId = validateJarId(rawJarId);
        ReentrantReadWriteLock lock = locks.computeIfAbsent(jarId, k -> new ReentrantReadWriteLock());
        lock.writeLock().lock();
        try {
            Path file = resolveSafeFile(jarId);
            Files.deleteIfExists(file);
        } catch (IOException ex) {
            throw new IllegalStateException("Failed to delete jar data.", ex);
        } finally {
            lock.writeLock().unlock();
        }
    }

    private Path resolveSafeFile(String jarId) {
        Path resolved = dataDir.resolve(jarId + ".json").normalize();
        if (!resolved.startsWith(dataDir)) {
            throw new IllegalArgumentException("Invalid jar path.");
        }
        return resolved;
    }
}
