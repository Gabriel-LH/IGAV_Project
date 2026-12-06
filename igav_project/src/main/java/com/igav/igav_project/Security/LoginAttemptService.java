package com.igav.igav_project.Security;

import com.google.common.cache.Cache;
import com.google.common.cache.CacheBuilder;
import org.springframework.stereotype.Service;

import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicInteger;

/**
 * Servicio anti-fuerza bruta basado en Google Guava Cache para limitar intentos fallidos de inicio de sesión.
 */
@Service
public class LoginAttemptService {

    public static final int MAX_ATTEMPTS = 5;

    private final Cache<String, AtomicInteger> attemptsCache = CacheBuilder.newBuilder()
            .expireAfterWrite(15, TimeUnit.MINUTES)
            .maximumSize(5000)
            .build();

    public void recordSuccess(String key) {
        if (key != null && !key.isBlank()) {
            attemptsCache.invalidate(key);
        }
    }

    public void recordFailure(String key) {
        if (key == null || key.isBlank()) {
            return;
        }
        AtomicInteger counter = attemptsCache.getIfPresent(key);
        if (counter == null) {
            counter = new AtomicInteger(0);
            attemptsCache.put(key, counter);
        }
        counter.incrementAndGet();
    }

    public boolean isBlocked(String key) {
        if (key == null || key.isBlank()) {
            return false;
        }
        AtomicInteger counter = attemptsCache.getIfPresent(key);
        return counter != null && counter.get() >= MAX_ATTEMPTS;
    }

    public int remainingAttempts(String key) {
        if (key == null || key.isBlank()) {
            return MAX_ATTEMPTS;
        }
        AtomicInteger counter = attemptsCache.getIfPresent(key);
        int used = counter != null ? counter.get() : 0;
        return Math.max(0, MAX_ATTEMPTS - used);
    }
}
