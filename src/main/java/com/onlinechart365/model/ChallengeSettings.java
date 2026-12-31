package com.onlinechart365.model;

import java.time.LocalDate;

public class ChallengeSettings {
    public static final int CLASSIC_GOAL = 66795; // 1 + 2 + ... + 365
    public static final String DEFAULT_TITLE = "CoinJar 365";
    public static final String DEFAULT_CURRENCY = "₹";

    private String title;
    private String currency;
    private long goal;
    private String startDate;
    private boolean sound;

    public ChallengeSettings() {
        this.title = DEFAULT_TITLE;
        this.currency = DEFAULT_CURRENCY;
        this.goal = CLASSIC_GOAL;
        this.startDate = LocalDate.now().toString();
        this.sound = true;
    }

    public ChallengeSettings copy() {
        ChallengeSettings c = new ChallengeSettings();
        c.title = this.title;
        c.currency = this.currency;
        c.goal = CLASSIC_GOAL;
        c.startDate = this.startDate;
        c.sound = this.sound;
        return c;
    }

    public String getTitle() {
        return title;
    }

    public void setTitle(String title) {
        this.title = title;
    }

    public String getCurrency() {
        return currency;
    }

    public void setCurrency(String currency) {
        this.currency = currency;
    }

    public long getGoal() {
        return CLASSIC_GOAL;
    }

    public void setGoal(long goal) {
        // Goal is fixed mathematically to 1 + 2 + ... + 365 = 66,795
        this.goal = CLASSIC_GOAL;
    }

    public String getStartDate() {
        return startDate;
    }

    public void setStartDate(String startDate) {
        this.startDate = startDate;
    }

    public boolean isSound() {
        return sound;
    }

    public void setSound(boolean sound) {
        this.sound = sound;
    }
}
