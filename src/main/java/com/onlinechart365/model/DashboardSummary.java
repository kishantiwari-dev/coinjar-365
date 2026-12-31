package com.onlinechart365.model;

import java.util.List;

public record DashboardSummary(
        int totalBoxes,
        int cutCount,
        int remainingCount,
        long totalSaved,
        long goal,
        long remainingGoal,
        double averagePerCut,
        double boxProgressPct,
        double goalProgressPct,
        int streakDays,
        int challengeDay,
        List<BandProgress> bands,
        List<MilestoneStatus> milestones,
        List<CurvePoint> curve,
        List<RewardItem> rewards
) {
    public record BandProgress(int start, int end, int total, int cut, long saved) {
    }

    public record MilestoneStatus(String id, String label, String description, boolean unlocked, int progressPct) {
    }

    public record CurvePoint(String date, long cumulativeTotal) {
    }

    public record RewardItem(
            String id,
            String name,
            String icon,
            String category,
            long price,
            boolean unlocked,
            long quantity,
            long amountNeeded,
            int progressPct
    ) {
    }
}
