package com.onlinechart365.repository;

import com.onlinechart365.model.ChallengeData;

public interface SavingsRepository {
    ChallengeData load(String jarId);

    void save(String jarId, ChallengeData data);

    void delete(String jarId);
}
