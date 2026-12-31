package com.onlinechart365;

import com.onlinechart365.model.ChallengeData;
import com.onlinechart365.model.ChallengeSettings;
import com.onlinechart365.repository.JsonFileSavingsRepository;
import com.onlinechart365.service.SavingsService;
import com.onlinechart365.service.SavingsService.CutDayRequest;
import com.onlinechart365.web.ApiExceptionHandler;
import com.onlinechart365.web.SavingsApiController;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import tools.jackson.databind.ObjectMapper;

import java.nio.file.Path;
import java.time.LocalDate;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

class SavingsServiceAndApiTest {

    private static final String USER_A = "user_alpha_12345";
    private static final String USER_B = "user_bravo_67890";

    private final ObjectMapper objectMapper = new ObjectMapper();

    @Test
    void isolatesRealUsersAndEveryoneStartsFromZero(@TempDir Path tempDir) {
        JsonFileSavingsRepository repo1 = new JsonFileSavingsRepository(tempDir.toString(), objectMapper);
        SavingsService service1 = new SavingsService(repo1);

        LocalDate today = LocalDate.of(2027, 1, 1);
        String todayStr = today.toString();

        // Both real users start completely fresh at 0
        assertThat(service1.getState(USER_A, todayStr).summary().totalSaved()).isZero();
        assertThat(service1.getState(USER_B, todayStr).summary().totalSaved()).isZero();

        // User A cuts 10, 25, 365
        service1.cutDay(USER_A, 10, new CutDayRequest(today.minusDays(2).toString(), "Day ten"), todayStr);
        service1.cutDay(USER_A, 25, new CutDayRequest(today.minusDays(1).toString(), "Quarter"), todayStr);
        service1.cutDay(USER_A, 365, new CutDayRequest(todayStr, "Max coin"), todayStr);

        // User B MUST still be at 0!
        var userB = service1.getState(USER_B, todayStr);
        assertThat(userB.summary().cutCount()).isZero();
        assertThat(userB.summary().totalSaved()).isZero();

        // Resetting User B MUST NOT touch User A
        service1.resetBoxes(USER_B, todayStr);

        // Reload from disk with fresh repository instance
        SavingsService service2 = new SavingsService(new JsonFileSavingsRepository(tempDir.toString(), objectMapper));
        var userA = service2.getState(USER_A, todayStr);
        assertThat(userA.summary().cutCount()).isEqualTo(3);
        assertThat(userA.summary().totalSaved()).isEqualTo(400L);
        assertThat(userA.summary().streakDays()).isEqualTo(3);

        var kurkure = userA.summary().rewards().stream().filter(r -> r.id().equals("kurkure")).findFirst().orElseThrow();
        assertThat(kurkure.quantity()).isEqualTo(40L);
        var dairyMilk = userA.summary().rewards().stream().filter(r -> r.id().equals("dairymilk")).findFirst().orElseThrow();
        assertThat(dairyMilk.quantity()).isEqualTo(20L);
        var pizza = userA.summary().rewards().stream().filter(r -> r.id().equals("pizza")).findFirst().orElseThrow();
        assertThat(pizza.unlocked()).isFalse();
        assertThat(pizza.amountNeeded()).isEqualTo(99L);
    }

    @Test
    void rejectsInvalidJarIdsDaysAndDates(@TempDir Path tempDir) {
        SavingsService service = new SavingsService(new JsonFileSavingsRepository(tempDir.toString(), objectMapper));

        assertThatThrownBy(() -> service.getState("../etc/passwd", null)).isInstanceOf(IllegalArgumentException.class);
        assertThatThrownBy(() -> service.getState("short", null)).isInstanceOf(IllegalArgumentException.class);
        assertThatThrownBy(() -> service.cutDay(USER_A, 0, null, null)).isInstanceOf(IllegalArgumentException.class);
        assertThatThrownBy(() -> service.cutDay(USER_A, 366, null, null)).isInstanceOf(IllegalArgumentException.class);
        assertThatThrownBy(() -> service.cutDay(USER_A, 5, new CutDayRequest("bad-date", ""), null))
                .isInstanceOf(IllegalArgumentException.class);
    }

    @Test
    void restApiSupportsHealthIsolationStrictDayRuleAndBackup(@TempDir Path tempDir) throws Exception {
        SavingsService service = new SavingsService(new JsonFileSavingsRepository(tempDir.toString(), objectMapper));
        MockMvc mvc = MockMvcBuilders.standaloneSetup(new SavingsApiController(service, objectMapper))
                .setControllerAdvice(new ApiExceptionHandler())
                .build();

        mvc.perform(get("/api/health"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("ok"));

        // Missing X-Jar-Id returns 400
        mvc.perform(get("/api/savings"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.error").exists());

        // Path traversal jar id returns 400
        mvc.perform(get("/api/savings").header("X-Jar-Id", "../../secrets_file"))
                .andExpect(status().isBadRequest());

        // User A cuts day 42 with spoofed amount=9999 -> server enforces 42!
        mvc.perform(put("/api/savings/boxes/42")
                        .header("X-Jar-Id", USER_A)
                        .header("X-Client-Date", "2027-01-01")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"amount\":9999,\"date\":\"2027-01-01\",\"note\":\"Dropped coin\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.day").value(42))
                .andExpect(jsonPath("$.entry.amount").value(42))
                .andExpect(jsonPath("$.summary.totalSaved").value(42));

        // User B still sees 0
        mvc.perform(get("/api/savings").header("X-Jar-Id", USER_B))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.summary.cutCount").value(0))
                .andExpect(jsonPath("$.summary.totalSaved").value(0));

        // Random inside 42..42 fails for User A, succeeds for User B!
        mvc.perform(post("/api/savings/boxes/random?min=42&max=42").header("X-Jar-Id", USER_A))
                .andExpect(status().isNotFound());
        mvc.perform(post("/api/savings/boxes/random?min=42&max=42").header("X-Jar-Id", USER_B))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.day").value(42));

        // Goal stays locked at 66795
        ChallengeSettings settings = new ChallengeSettings();
        settings.setTitle("Kishan Jar");
        settings.setGoal(5000L);
        mvc.perform(put("/api/savings/settings")
                        .header("X-Jar-Id", USER_A)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(settings)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.summary.goal").value(66795));

        // Export CSV for User A
        mvc.perform(get("/api/savings/export/csv").header("X-Jar-Id", USER_A))
                .andExpect(status().isOk())
                .andExpect(header().string("Content-Disposition", org.hamcrest.Matchers.containsString("coinjar-365-")))
                .andExpect(content().string(org.hamcrest.Matchers.containsString("42,Cut,42,2027-01-01,\"Dropped coin\"")));

        // Export JSON + Reset + Re-import tampered amount normalizes back to 42
        String exportedJson = mvc.perform(get("/api/savings/export/json").header("X-Jar-Id", USER_A))
                .andExpect(status().isOk())
                .andReturn().getResponse().getContentAsString();
        ChallengeData tampered = objectMapper.readValue(exportedJson, ChallengeData.class);
        tampered.getEntries().get("42").setAmount(5000L);

        mvc.perform(post("/api/savings/reset").header("X-Jar-Id", USER_A))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.summary.cutCount").value(0));

        mvc.perform(post("/api/savings/import")
                        .header("X-Jar-Id", USER_A)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(tampered)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.summary.totalSaved").value(42));

        mvc.perform(delete("/api/savings/boxes/42").header("X-Jar-Id", USER_A))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.summary.cutCount").value(0));
    }
}
