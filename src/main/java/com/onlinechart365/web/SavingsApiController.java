package com.onlinechart365.web;

import com.onlinechart365.model.ChallengeData;
import com.onlinechart365.model.ChallengeSettings;
import com.onlinechart365.service.SavingsService;
import com.onlinechart365.service.SavingsService.BoxMutationResponse;
import com.onlinechart365.service.SavingsService.CutDayRequest;
import com.onlinechart365.service.SavingsService.SavingsStateResponse;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import tools.jackson.databind.ObjectMapper;

import java.nio.charset.StandardCharsets;
import java.time.LocalDate;
import java.util.Map;

@RestController
@RequestMapping("/api")
public class SavingsApiController {

    private final SavingsService service;
    private final ObjectMapper objectMapper;

    public SavingsApiController(SavingsService service, ObjectMapper objectMapper) {
        this.service = service;
        this.objectMapper = objectMapper;
    }

    @GetMapping("/health")
    public Map<String, Object> health() {
        return Map.of("status", "ok", "service", "coinjar-365");
    }

    @GetMapping("/savings")
    public SavingsStateResponse getState(
            @RequestHeader(value = "X-Jar-Id", required = false) String jarHeader,
            @RequestParam(value = "jarId", required = false) String jarParam,
            @RequestHeader(value = "X-Client-Date", required = false) String clientDate
    ) {
        return service.getState(pickJarId(jarHeader, jarParam), clientDate);
    }

    @PutMapping("/savings/boxes/{day}")
    public BoxMutationResponse cutDay(
            @RequestHeader(value = "X-Jar-Id") String jarId,
            @RequestHeader(value = "X-Client-Date", required = false) String clientDate,
            @PathVariable int day,
            @RequestBody(required = false) CutDayRequest request
    ) {
        return service.cutDay(jarId, day, request, clientDate);
    }

    @DeleteMapping("/savings/boxes/{day}")
    public BoxMutationResponse uncutDay(
            @RequestHeader(value = "X-Jar-Id") String jarId,
            @RequestHeader(value = "X-Client-Date", required = false) String clientDate,
            @PathVariable int day
    ) {
        return service.uncutDay(jarId, day, clientDate);
    }

    @PostMapping("/savings/boxes/random")
    public Map<String, Integer> pickRandom(
            @RequestHeader(value = "X-Jar-Id") String jarId,
            @RequestHeader(value = "X-Client-Date", required = false) String clientDate,
            @RequestParam(defaultValue = "1") int min,
            @RequestParam(defaultValue = "365") int max
    ) {
        return Map.of("day", service.pickRandomUncut(jarId, min, max, clientDate));
    }

    @PutMapping("/savings/settings")
    public SavingsStateResponse updateSettings(
            @RequestHeader(value = "X-Jar-Id") String jarId,
            @RequestHeader(value = "X-Client-Date", required = false) String clientDate,
            @RequestBody ChallengeSettings settings
    ) {
        return service.updateSettings(jarId, settings, clientDate);
    }

    @PostMapping("/savings/reset")
    public SavingsStateResponse resetBoxes(
            @RequestHeader(value = "X-Jar-Id") String jarId,
            @RequestHeader(value = "X-Client-Date", required = false) String clientDate
    ) {
        return service.resetBoxes(jarId, clientDate);
    }

    @GetMapping("/savings/export/json")
    public ResponseEntity<byte[]> exportJson(
            @RequestHeader(value = "X-Jar-Id", required = false) String jarHeader,
            @RequestParam(value = "jarId", required = false) String jarParam,
            @RequestHeader(value = "X-Client-Date", required = false) String clientDate
    ) {
        String jarId = pickJarId(jarHeader, jarParam);
        ChallengeData data = service.exportBackup(jarId, clientDate);
        String json = objectMapper.writerWithDefaultPrettyPrinter().writeValueAsString(data);
        String filename = "coinjar-365-backup-" + LocalDate.now() + ".json";
        return ResponseEntity.ok()
                .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"" + filename + "\"")
                .contentType(MediaType.APPLICATION_JSON)
                .body(json.getBytes(StandardCharsets.UTF_8));
    }

    @GetMapping("/savings/export/csv")
    public ResponseEntity<byte[]> exportCsv(
            @RequestHeader(value = "X-Jar-Id", required = false) String jarHeader,
            @RequestParam(value = "jarId", required = false) String jarParam,
            @RequestHeader(value = "X-Client-Date", required = false) String clientDate
    ) {
        String jarId = pickJarId(jarHeader, jarParam);
        String csv = service.exportCsv(jarId, clientDate);
        String filename = "coinjar-365-" + LocalDate.now() + ".csv";
        return ResponseEntity.ok()
                .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"" + filename + "\"")
                .contentType(new MediaType("text", "csv", StandardCharsets.UTF_8))
                .body(csv.getBytes(StandardCharsets.UTF_8));
    }

    @PostMapping("/savings/import")
    public SavingsStateResponse importBackup(
            @RequestHeader(value = "X-Jar-Id") String jarId,
            @RequestHeader(value = "X-Client-Date", required = false) String clientDate,
            @RequestBody ChallengeData data
    ) {
        return service.importBackup(jarId, data, clientDate);
    }

    private static String pickJarId(String header, String param) {
        return (header != null && !header.isBlank()) ? header : param;
    }
}
