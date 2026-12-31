package com.onlinechart365.web;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;
import java.util.ArrayDeque;
import java.util.Deque;
import java.util.concurrent.ConcurrentHashMap;

@Component
public class RateLimitAndHeadersFilter extends OncePerRequestFilter {

    private static final long WINDOW_MS = 60_000L;
    private static final int GENERAL_LIMIT_PER_MIN = 180;
    private static final int SENSITIVE_LIMIT_PER_MIN = 15;
    private static final int MAX_TRACKED_KEYS = 5_000;

    private final ConcurrentHashMap<String, Deque<Long>> buckets = new ConcurrentHashMap<>();

    @Override
    protected void doFilterInternal(
            HttpServletRequest request,
            HttpServletResponse response,
            FilterChain filterChain
    ) throws ServletException, IOException {
        response.setHeader("X-Content-Type-Options", "nosniff");
        response.setHeader("X-Frame-Options", "SAMEORIGIN");
        response.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");

        String path = request.getRequestURI();
        if (path != null && path.startsWith("/api/savings") && !"OPTIONS".equalsIgnoreCase(request.getMethod())) {
            boolean sensitive = path.endsWith("/reset") || path.endsWith("/import");
            int limit = sensitive ? SENSITIVE_LIMIT_PER_MIN : GENERAL_LIMIT_PER_MIN;
            String key = clientIp(request) + (sensitive ? ":s" : ":g");

            if (!allow(key, limit)) {
                response.setStatus(429);
                response.setContentType(MediaType.APPLICATION_JSON_VALUE);
                response.getWriter().write("{\"error\":\"Too many requests. Please wait a moment and try again.\"}");
                return;
            }
        }

        filterChain.doFilter(request, response);
    }

    private boolean allow(String key, int limit) {
        if (buckets.size() > MAX_TRACKED_KEYS) {
            buckets.clear();
        }
        long now = System.currentTimeMillis();
        Deque<Long> deque = buckets.computeIfAbsent(key, k -> new ArrayDeque<>());
        synchronized (deque) {
            while (!deque.isEmpty() && now - deque.peekFirst() > WINDOW_MS) {
                deque.pollFirst();
            }
            if (deque.size() >= limit) {
                return false;
            }
            deque.addLast(now);
            return true;
        }
    }

    private static String clientIp(HttpServletRequest req) {
        String forwarded = req.getHeader("X-Forwarded-For");
        if (forwarded != null && !forwarded.isBlank()) {
            return forwarded.split(",")[0].trim();
        }
        return req.getRemoteAddr() != null ? req.getRemoteAddr() : "unknown";
    }
}
