package com.onlinechart365.model;

public class SavingEntry {
    private long amount;
    private String date;
    private String note;
    private long updatedAt;

    public SavingEntry() {
    }

    public SavingEntry(long amount, String date, String note, long updatedAt) {
        this.amount = amount;
        this.date = date;
        this.note = note;
        this.updatedAt = updatedAt;
    }

    public SavingEntry copy() {
        return new SavingEntry(this.amount, this.date, this.note, this.updatedAt);
    }

    public long getAmount() {
        return amount;
    }

    public void setAmount(long amount) {
        this.amount = amount;
    }

    public String getDate() {
        return date;
    }

    public void setDate(String date) {
        this.date = date;
    }

    public String getNote() {
        return note;
    }

    public void setNote(String note) {
        this.note = note;
    }

    public long getUpdatedAt() {
        return updatedAt;
    }

    public void setUpdatedAt(long updatedAt) {
        this.updatedAt = updatedAt;
    }
}
