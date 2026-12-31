package com.onlinechart365.service;

import com.onlinechart365.model.ChallengeData;
import com.onlinechart365.model.ChallengeSettings;
import com.onlinechart365.model.DashboardSummary;
import com.onlinechart365.model.DashboardSummary.BandProgress;
import com.onlinechart365.model.DashboardSummary.CurvePoint;
import com.onlinechart365.model.DashboardSummary.MilestoneStatus;
import com.onlinechart365.model.DashboardSummary.RewardItem;
import com.onlinechart365.model.SavingEntry;
import com.onlinechart365.repository.JsonFileSavingsRepository;
import com.onlinechart365.repository.SavingsRepository;
import org.springframework.stereotype.Service;

import java.time.LocalDate;
import java.time.ZoneId;
import java.time.format.DateTimeParseException;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.NoSuchElementException;
import java.util.Set;
import java.util.TreeMap;
import java.util.concurrent.ThreadLocalRandom;

@Service
public class SavingsService {

    public static final int TOTAL_BOXES = 365;
    public static final int CLASSIC_GOAL = ChallengeSettings.CLASSIC_GOAL; // 66,795
    private static final ZoneId DEFAULT_ZONE = ZoneId.of("Asia/Kolkata");
    private static final Set<String> ALLOWED_CURRENCIES = Set.of("₹", "$", "€", "£");
    private static final int[][] BANDS = {
            {1, 50}, {51, 100}, {101, 150}, {151, 200}, {201, 250}, {251, 300}, {301, 365}
    };

    private record RewardSpec(String id, String name, String icon, String category, long price) {
    }

    private static final List<RewardSpec> REWARD_CATALOG = List.of(
            new RewardSpec("kurkure", "Kurkure Pack", "🍿", "Snacks", 10),
            new RewardSpec("dairymilk", "Dairy Milk", "🍫", "Snacks", 20),
            new RewardSpec("chai_maggi", "Chai & Maggi", "☕", "Snacks", 40),
            new RewardSpec("icecream", "Cone Ice Cream", "🍦", "Snacks", 60),
            new RewardSpec("momos", "Momos Feast", "🥟", "Food", 120),
            new RewardSpec("movie", "Movie Ticket", "🎬", "Fun", 250),
            new RewardSpec("pizza", "Pizza Night", "🍕", "Food", 499),
            new RewardSpec("tshirt", "Fresh T-Shirt", "👕", "Style", 899),
            new RewardSpec("earbuds", "Wireless Earbuds", "🎧", "Tech", 1500),
            new RewardSpec("sneakers", "Sneakers Pair", "👟", "Style", 2999),
            new RewardSpec("smartwatch", "Smartwatch", "⌚", "Tech", 5000),
            new RewardSpec("trip", "Weekend Trip", "🏖️", "Travel", 10000),
            new RewardSpec("phone", "New Smartphone", "📱", "Tech", 20000),
            new RewardSpec("tablet", "Tablet / Console", "🎮", "Dream", 35000),
            new RewardSpec("laptop", "Laptop Upgrade", "💻", "Dream", 50000),
            new RewardSpec("fulljar", "Dream Goal Fund", "🏆", "Dream", CLASSIC_GOAL)
    );

    private final SavingsRepository repository;

    public SavingsService(SavingsRepository repository) {
        this.repository = repository;
    }

    public SavingsStateResponse getState(String jarId, String clientDate) {
        String id = JsonFileSavingsRepository.validateJarId(jarId);
        LocalDate today = resolveToday(clientDate);
        ChallengeData data = normalizeData(repository.load(id), today);
        return new SavingsStateResponse(id, data, computeSummary(data, today));
    }

    /**
     * Strict 365-day rule: cutting day N ALWAYS adds exact N into that user's private jar.
     */
    public BoxMutationResponse cutDay(String jarId, int day, CutDayRequest request, String clientDate) {
        String id = JsonFileSavingsRepository.validateJarId(jarId);
        validateDay(day);
        LocalDate today = resolveToday(clientDate);
        String date = normalizeDate(request != null ? request.date() : null, today.toString());
        String note = normalizeNote(request != null ? request.note() : null);

        ChallengeData data = normalizeData(repository.load(id), today);
        String key = String.valueOf(day);
        SavingEntry previous = data.getEntries().get(key);
        SavingEntry entry = new SavingEntry(day, date, note, System.currentTimeMillis());
        data.getEntries().put(key, entry);
        repository.save(id, data);

        return new BoxMutationResponse(id, day, entry, previous, data, computeSummary(data, today));
    }

    public BoxMutationResponse uncutDay(String jarId, int day, String clientDate) {
        String id = JsonFileSavingsRepository.validateJarId(jarId);
        validateDay(day);
        LocalDate today = resolveToday(clientDate);

        ChallengeData data = normalizeData(repository.load(id), today);
        String key = String.valueOf(day);
        SavingEntry previous = data.getEntries().remove(key);
        repository.save(id, data);

        return new BoxMutationResponse(id, day, null, previous, data, computeSummary(data, today));
    }

    public int pickRandomUncut(String jarId, int minDay, int maxDay, String clientDate) {
        String id = JsonFileSavingsRepository.validateJarId(jarId);
        int lo = Math.max(1, minDay);
        int hi = Math.min(TOTAL_BOXES, maxDay);
        if (lo > hi) {
            throw new IllegalArgumentException("Invalid range: min must be <= max.");
        }
        ChallengeData data = normalizeData(repository.load(id), resolveToday(clientDate));
        List<Integer> candidates = new ArrayList<>();
        for (int i = lo; i <= hi; i++) {
            if (!data.getEntries().containsKey(String.valueOf(i))) {
                candidates.add(i);
            }
        }
        if (candidates.isEmpty()) {
            throw new NoSuchElementException("Saare days is range mein already cut ho chuke hain!");
        }
        return candidates.get(ThreadLocalRandom.current().nextInt(candidates.size()));
    }

    public SavingsStateResponse updateSettings(String jarId, ChallengeSettings incoming, String clientDate) {
        String id = JsonFileSavingsRepository.validateJarId(jarId);
        if (incoming == null) {
            throw new IllegalArgumentException("Settings body is required.");
        }
        LocalDate today = resolveToday(clientDate);
        ChallengeData data = normalizeData(repository.load(id), today);
        ChallengeSettings s = data.getSettings();

        String title = incoming.getTitle() == null ? "" : incoming.getTitle().trim();
        s.setTitle(title.isEmpty() ? ChallengeSettings.DEFAULT_TITLE : truncate(title, 80));

        String currency = incoming.getCurrency() == null ? ChallengeSettings.DEFAULT_CURRENCY : incoming.getCurrency().trim();
        s.setCurrency(ALLOWED_CURRENCIES.contains(currency) ? currency : ChallengeSettings.DEFAULT_CURRENCY);

        s.setGoal(CLASSIC_GOAL);
        s.setStartDate(normalizeDate(incoming.getStartDate(), today.toString()));
        s.setSound(incoming.isSound());

        repository.save(id, data);
        return new SavingsStateResponse(id, data, computeSummary(data, today));
    }

    public SavingsStateResponse resetBoxes(String jarId, String clientDate) {
        String id = JsonFileSavingsRepository.validateJarId(jarId);
        LocalDate today = resolveToday(clientDate);
        ChallengeData data = normalizeData(repository.load(id), today);
        data.setEntries(new TreeMap<>());
        repository.save(id, data);
        return new SavingsStateResponse(id, data, computeSummary(data, today));
    }

    public ChallengeData exportBackup(String jarId, String clientDate) {
        String id = JsonFileSavingsRepository.validateJarId(jarId);
        return normalizeData(repository.load(id), resolveToday(clientDate));
    }

    public String exportCsv(String jarId, String clientDate) {
        String id = JsonFileSavingsRepository.validateJarId(jarId);
        ChallengeData data = normalizeData(repository.load(id), resolveToday(clientDate));
        StringBuilder sb = new StringBuilder();
        sb.append("Day_Number,Status,Coin_Added,Date,Note\n");
        for (int i = 1; i <= TOTAL_BOXES; i++) {
            SavingEntry entry = data.getEntries().get(String.valueOf(i));
            if (entry != null) {
                sb.append(i)
                        .append(",Cut,")
                        .append(i)
                        .append(',')
                        .append(entry.getDate() != null ? entry.getDate() : "")
                        .append(',')
                        .append(csvEscape(entry.getNote()))
                        .append('\n');
            } else {
                sb.append(i).append(",Left,0,,\"\"\n");
            }
        }
        return sb.toString();
    }

    public SavingsStateResponse importBackup(String jarId, ChallengeData incoming, String clientDate) {
        String id = JsonFileSavingsRepository.validateJarId(jarId);
        if (incoming == null || incoming.getEntries() == null) {
            throw new IllegalArgumentException("Invalid backup JSON: entries map is required.");
        }
        LocalDate today = resolveToday(clientDate);
        ChallengeData current = normalizeData(repository.load(id), today);
        ChallengeData next = new ChallengeData();

        ChallengeSettings srcSettings = incoming.getSettings() != null ? incoming.getSettings() : current.getSettings();
        ChallengeSettings cleaned = new ChallengeSettings();
        String title = srcSettings.getTitle() == null ? "" : srcSettings.getTitle().trim();
        cleaned.setTitle(title.isEmpty() ? ChallengeSettings.DEFAULT_TITLE : truncate(title, 80));
        cleaned.setCurrency(ALLOWED_CURRENCIES.contains(srcSettings.getCurrency()) ? srcSettings.getCurrency() : ChallengeSettings.DEFAULT_CURRENCY);
        cleaned.setGoal(CLASSIC_GOAL);
        cleaned.setStartDate(normalizeDate(srcSettings.getStartDate(), current.getSettings().getStartDate()));
        cleaned.setSound(srcSettings.isSound());
        next.setSettings(cleaned);

        Map<String, SavingEntry> cleanEntries = new TreeMap<>();
        for (Map.Entry<String, SavingEntry> e : incoming.getEntries().entrySet()) {
            int day;
            try {
                day = Integer.parseInt(e.getKey());
            } catch (NumberFormatException ignored) {
                continue;
            }
            SavingEntry val = e.getValue();
            if (day < 1 || day > TOTAL_BOXES || val == null) {
                continue;
            }
            cleanEntries.put(
                    String.valueOf(day),
                    new SavingEntry(
                            day,
                            normalizeDate(val.getDate(), today.toString()),
                            normalizeNote(val.getNote()),
                            val.getUpdatedAt() > 0 ? val.getUpdatedAt() : System.currentTimeMillis()
                    )
            );
        }
        next.setEntries(cleanEntries);
        repository.save(id, next);
        return new SavingsStateResponse(id, next, computeSummary(next, today));
    }

    public DashboardSummary computeSummary(ChallengeData rawData, LocalDate today) {
        ChallengeData data = normalizeData(rawData, today);
        Map<String, SavingEntry> entries = data.getEntries();
        ChallengeSettings settings = data.getSettings();

        int cutCount = 0;
        long totalSaved = 0;
        Set<LocalDate> activeDates = new HashSet<>();
        Map<String, Long> dailyTotals = new TreeMap<>();

        List<SavingEntry> validEntries = new ArrayList<>();
        for (Map.Entry<String, SavingEntry> mapEntry : entries.entrySet()) {
            int day = Integer.parseInt(mapEntry.getKey());
            SavingEntry entry = mapEntry.getValue();
            if (entry == null) {
                continue;
            }
            cutCount++;
            totalSaved += day;
            validEntries.add(entry);
            String d = entry.getDate();
            if (d != null && !d.isBlank()) {
                try {
                    activeDates.add(LocalDate.parse(d));
                    dailyTotals.merge(d, (long) day, Long::sum);
                } catch (DateTimeParseException ignored) {
                }
            }
        }
        validEntries.sort(Comparator.comparing(SavingEntry::getDate, Comparator.nullsLast(String::compareTo))
                .thenComparingLong(SavingEntry::getUpdatedAt));

        long goal = CLASSIC_GOAL;
        long remainingGoal = Math.max(0L, goal - totalSaved);
        double avg = cutCount > 0 ? ((double) totalSaved) / cutCount : 0.0;
        double boxPct = (cutCount * 100.0) / TOTAL_BOXES;
        double goalPct = Math.min(100.0, (totalSaved * 100.0) / goal);

        int streak = 0;
        LocalDate cursor = activeDates.contains(today) ? today : today.minusDays(1);
        while (activeDates.contains(cursor)) {
            streak++;
            cursor = cursor.minusDays(1);
        }

        int challengeDay = 1;
        if (settings.getStartDate() != null && !settings.getStartDate().isBlank()) {
            try {
                LocalDate start = LocalDate.parse(settings.getStartDate());
                long diff = ChronoUnit.DAYS.between(start, today) + 1;
                challengeDay = (int) Math.max(1L, Math.min(TOTAL_BOXES, diff));
            } catch (DateTimeParseException ignored) {
                challengeDay = 1;
            }
        }

        List<BandProgress> bands = new ArrayList<>();
        for (int[] b : BANDS) {
            int lo = b[0], hi = b[1];
            int bandCut = 0;
            long bandSaved = 0;
            for (int d = lo; d <= hi; d++) {
                if (entries.containsKey(String.valueOf(d))) {
                    bandCut++;
                    bandSaved += d;
                }
            }
            bands.add(new BandProgress(lo, hi, hi - lo + 1, bandCut, bandSaved));
        }

        List<CurvePoint> curve = new ArrayList<>();
        long running = 0;
        for (Map.Entry<String, Long> e : dailyTotals.entrySet()) {
            running += e.getValue();
            curve.add(new CurvePoint(e.getKey(), running));
        }

        List<RewardItem> rewards = new ArrayList<>();
        for (RewardSpec r : REWARD_CATALOG) {
            boolean unlocked = totalSaved >= r.price();
            long qty = unlocked ? (totalSaved / r.price()) : 0L;
            long needed = unlocked ? 0L : (r.price() - totalSaved);
            int pct = (int) Math.min(100L, Math.round((totalSaved * 100.0) / r.price()));
            rewards.add(new RewardItem(r.id(), r.name(), r.icon(), r.category(), r.price(), unlocked, qty, needed, pct));
        }

        List<MilestoneStatus> milestones = List.of(
                milestone("first", "First Coin!", "Jar mein pehla coin gira!", cutCount >= 1, cutCount, 1),
                milestone("k1", "₹1,000 Club", "Pehla hazaar complete!", totalSaved >= 1000, totalSaved, 1000),
                milestone("streak7", "7-Day Streak", "Lagatar 1 hafta coin drop!", streak >= 7, streak, 7),
                milestone("b50", "50 Days Cut", "Solid habit ban chuki hai!", cutCount >= 50, cutCount, 50),
                milestone("k10", "₹10,000 Milestone", "Weekend trip unlocked!", totalSaved >= 10000, totalSaved, 10000),
                milestone("half", "Halfway (183 Days)", "Aadha saal complete!", cutCount >= 183, cutCount, 183),
                milestone("b300", "300 Days Club", "Bas aakhiri padav bacha hai.", cutCount >= 300, cutCount, 300),
                milestone("full", "Full Jar (₹66,795)!", "Poora 365-day challenge champion!", cutCount >= 365, cutCount, 365)
        );

        return new DashboardSummary(
                TOTAL_BOXES,
                cutCount,
                TOTAL_BOXES - cutCount,
                totalSaved,
                goal,
                remainingGoal,
                avg,
                round1(boxPct),
                round1(goalPct),
                streak,
                challengeDay,
                bands,
                milestones,
                curve,
                rewards
        );
    }

    private ChallengeData normalizeData(ChallengeData raw, LocalDate today) {
        ChallengeData data = raw != null ? raw.copy() : new ChallengeData();
        data.getSettings().setGoal(CLASSIC_GOAL);
        if (data.getSettings().getStartDate() == null || data.getSettings().getStartDate().isBlank()) {
            data.getSettings().setStartDate(today.toString());
        }
        Map<String, SavingEntry> normalized = new TreeMap<>();
        for (Map.Entry<String, SavingEntry> e : data.getEntries().entrySet()) {
            int day;
            try {
                day = Integer.parseInt(e.getKey());
            } catch (NumberFormatException ignored) {
                continue;
            }
            if (day < 1 || day > TOTAL_BOXES || e.getValue() == null) {
                continue;
            }
            SavingEntry v = e.getValue();
            normalized.put(String.valueOf(day), new SavingEntry(day, v.getDate(), v.getNote(), v.getUpdatedAt()));
        }
        data.setEntries(normalized);
        return data;
    }

    private static LocalDate resolveToday(String clientDate) {
        if (clientDate != null && !clientDate.isBlank()) {
            try {
                return LocalDate.parse(clientDate.trim());
            } catch (DateTimeParseException ignored) {
                // fallback safely
            }
        }
        return LocalDate.now(DEFAULT_ZONE);
    }

    private MilestoneStatus milestone(String id, String label, String desc, boolean unlocked, double current, double target) {
        int pct = (int) Math.min(100, Math.round((current / target) * 100.0));
        return new MilestoneStatus(id, label, desc, unlocked, pct);
    }

    private static void validateDay(int day) {
        if (day < 1 || day > TOTAL_BOXES) {
            throw new IllegalArgumentException("Day number must be between 1 and 365.");
        }
    }

    private static String normalizeDate(String raw, String fallback) {
        if (raw == null || raw.isBlank()) {
            return fallback;
        }
        String trimmed = raw.trim();
        try {
            return LocalDate.parse(trimmed).toString();
        } catch (DateTimeParseException ex) {
            throw new IllegalArgumentException("Date must be in YYYY-MM-DD format.");
        }
    }

    private static String normalizeNote(String raw) {
        if (raw == null) {
            return "";
        }
        return truncate(raw.trim(), 80);
    }

    private static String truncate(String s, int maxLen) {
        return s.length() <= maxLen ? s : s.substring(0, maxLen);
    }

    private static String csvEscape(String value) {
        String safe = value == null ? "" : value;
        return "\"" + safe.replace("\"", "\"\"") + "\"";
    }

    private static double round1(double v) {
        return Math.round(v * 10.0) / 10.0;
    }

    public record CutDayRequest(String date, String note) {
    }

    public record SavingsStateResponse(String jarId, ChallengeData data, DashboardSummary summary) {
    }

    public record BoxMutationResponse(String jarId, int day, SavingEntry entry, SavingEntry previous, ChallengeData data, DashboardSummary summary) {
    }
}
