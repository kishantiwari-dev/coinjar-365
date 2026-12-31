package com.onlinechart365.model;

import java.util.Map;
import java.util.TreeMap;

public class ChallengeData {
    private ChallengeSettings settings;
    private Map<String, SavingEntry> entries;

    public ChallengeData() {
        this.settings = new ChallengeSettings();
        this.entries = new TreeMap<>();
    }

    public ChallengeData copy() {
        ChallengeData copy = new ChallengeData();
        copy.setSettings(this.settings != null ? this.settings.copy() : new ChallengeSettings());
        Map<String, SavingEntry> clonedEntries = new TreeMap<>();
        if (this.entries != null) {
            for (Map.Entry<String, SavingEntry> e : this.entries.entrySet()) {
                if (e.getKey() != null && e.getValue() != null) {
                    clonedEntries.put(e.getKey(), e.getValue().copy());
                }
            }
        }
        copy.setEntries(clonedEntries);
        return copy;
    }

    public ChallengeSettings getSettings() {
        return settings;
    }

    public void setSettings(ChallengeSettings settings) {
        this.settings = settings != null ? settings : new ChallengeSettings();
    }

    public Map<String, SavingEntry> getEntries() {
        return entries;
    }

    public void setEntries(Map<String, SavingEntry> entries) {
        this.entries = entries != null ? new TreeMap<>(entries) : new TreeMap<>();
    }
}
