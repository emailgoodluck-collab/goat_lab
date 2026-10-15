/**
 * RadarProgressionBar.tsx
 *
 * Real-time progression bar component that animates as users gain XP and level up.
 * Listens to Firestore updates for the current user's progression data.
 *
 * Features:
 * - Real-time Firestore listener on /users/{uid}
 * - Smooth animated progress bar (CSS transitions)
 * - 1-10 star level display with lighting effects
 * - XP counter with readable formatting
 * - Level-up celebration animation
 * - Responsive design (mobile to desktop)
 * - Dark theme with emerald accents
 */

import React, { useState, useEffect, useRef } from 'react';
import { getAuth, onAuthStateChanged } from 'firebase/auth';
import {
    getFirestore,
    doc,
    onSnapshot,
    collection,
    getDocs,
    query,
    orderBy,
    limit,
} from 'firebase/firestore';
import './RadarProgressionBar.css';

interface UserProgression {
    uid: string;
    starLevel: number;
    currentXp: number;
    xpToNextLevel: number;
    growthSpeedMultiplier: number;
    totalXpEarned: number;
    totalPostsCount: number;
    selectedClub: string;
    displayName: string;
    progressPercent: number;
}

interface LevelUpNotification {
    level: number;
    timestamp: Date;
}

interface RadarProgressionBarProps {
    compact?: boolean; // If true, show condensed version
    showLeaderboard?: boolean; // If true, show top 10 users
}

export const RadarProgressionBar: React.FC<RadarProgressionBarProps> = ({
    compact = false,
    showLeaderboard = false,
}) => {
    const [progression, setProgression] = useState<UserProgression | null>(null);
    const [leaderboard, setLeaderboard] = useState<UserProgression[]>([]);
    const [isLoading, setIsLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [levelUpAnimation, setLevelUpAnimation] = useState(false);
    const previousLevelRef = useRef(1);
    const auth = getAuth();
    const db = getFirestore();

    // Listen to user progression updates
    useEffect(() => {
        const unsubscribeAuth = onAuthStateChanged(auth, async (user) => {
            if (!user) {
                setIsLoading(false);
                setError('Please sign in to view progression');
                return;
            }

            try {
                const userRef = doc(db, 'users', user.uid);

                // Real-time listener
                const unsubscribeListener = onSnapshot(
                    userRef,
                    (docSnapshot) => {
                        if (docSnapshot.exists()) {
                            const data = docSnapshot.data();
                            const progressPercent = Math.min(
                                100,
                                (data.currentXp / data.xpToNextLevel) * 100
                            );

                            const newProgression: UserProgression = {
                                uid: user.uid,
                                starLevel: data.starLevel || 1,
                                currentXp: data.currentXp || 0,
                                xpToNextLevel: data.xpToNextLevel || 100,
                                growthSpeedMultiplier: data.growthSpeedMultiplier || 1.0,
                                totalXpEarned: data.totalXpEarned || 0,
                                totalPostsCount: data.totalPostsCount || 0,
                                selectedClub: data.selectedClub || 'global',
                                displayName: data.displayName || 'Player',
                                progressPercent,
                            };

                            // Check if user leveled up
                            if (
                                previousLevelRef.current !== newProgression.starLevel &&
                                previousLevelRef.current < newProgression.starLevel
                            ) {
                                setLevelUpAnimation(true);
                                setTimeout(() => setLevelUpAnimation(false), 3000);
                            }

                            previousLevelRef.current = newProgression.starLevel;
                            setProgression(newProgression);
                            setIsLoading(false);
                            setError(null);
                        } else {
                            setIsLoading(false);
                            setError('Progression data not found');
                        }
                    },
                    (err) => {
                        console.error('Error fetching progression:', err);
                        setError(err.message);
                        setIsLoading(false);
                    }
                );

                return () => unsubscribeListener();
            } catch (err) {
                console.error('Error setting up listener:', err);
                setError('Failed to load progression');
                setIsLoading(false);
            }
        });

        return () => unsubscribeAuth();
    }, [auth, db]);

    // Load leaderboard (optional)
    useEffect(() => {
        if (!showLeaderboard) return;

        const loadLeaderboard = async () => {
            try {
                const usersRef = collection(db, 'users');
                const q = query(
                    usersRef,
                    orderBy('starLevel', 'desc'),
                    orderBy('totalXpEarned', 'desc'),
                    limit(10)
                );

                const querySnapshot = await getDocs(q);
                const leaderboardData: UserProgression[] = querySnapshot.docs.map(
                    (docSnapshot, index) => {
                        const data = docSnapshot.data();
                        const progressPercent = Math.min(
                            100,
                            (data.currentXp / data.xpToNextLevel) * 100
                        );

                        return {
                            uid: docSnapshot.id,
                            starLevel: data.starLevel || 1,
                            currentXp: data.currentXp || 0,
                            xpToNextLevel: data.xpToNextLevel || 100,
                            growthSpeedMultiplier: data.growthSpeedMultiplier || 1.0,
                            totalXpEarned: data.totalXpEarned || 0,
                            totalPostsCount: data.totalPostsCount || 0,
                            selectedClub: data.selectedClub || 'global',
                            displayName: data.displayName || 'Player',
                            progressPercent,
                        };
                    }
                );

                setLeaderboard(leaderboardData);
            } catch (err) {
                console.error('Error loading leaderboard:', err);
            }
        };

        loadLeaderboard();
    }, [showLeaderboard, db]);

    if (isLoading) {
        return <RadarLoadingState compact={compact} />;
    }

    if (error) {
        return (
            <div className="radar-error">
                <div className="error-icon">⚠️</div>
                <p>{error}</p>
            </div>
        );
    }

    if (!progression) {
        return null;
    }

    return (
        <div className={`radar-progression-container ${compact ? 'compact' : 'full'}`}>
            {/* Main Progression Bar */}
            <div className={`radar-section ${levelUpAnimation ? 'celebrating' : ''}`}>
                <div className="radar-header">
                    <div className="radar-title">
                        <h2>Your Progression</h2>
                        <span className="radar-club-badge">{progression.selectedClub}</span>
                    </div>
                    <div className="radar-level-display">
                        <span className="level-badge">Level {progression.starLevel}</span>
                    </div>
                </div>

                {/* Star Level Display */}
                <div className="stars-container">
                    {Array.from({ length: 10 }, (_, i) => (
                        <div
                            key={`star-${i + 1}`}
                            className={`star ${i + 1 <= progression.starLevel ? 'active' : ''}`}
                            title={`Level ${i + 1}`}
                        >
                            <span className="star-icon">★</span>
                            <span className="star-number">{i + 1}</span>
                        </div>
                    ))}
                </div>

                {/* Progress Bar */}
                <div className="progress-bar-wrapper">
                    <div className="progress-bar-label">
                        <span className="label-text">XP Progress</span>
                        <span className="label-stats">
                            {progression.currentXp.toLocaleString()} /
                            {progression.xpToNextLevel.toLocaleString()}
                        </span>
                    </div>

                    <div className="progress-bar-container">
                        <div
                            className={`progress-bar-fill ${
                                levelUpAnimation ? 'level-up' : ''
                            }`}
                            style={{
                                width: `${progression.progressPercent}%`,
                            }}
                        >
                            {progression.progressPercent > 10 && (
                                <span className="progress-text">
                                    {Math.round(progression.progressPercent)}%
                                </span>
                            )}
                        </div>
                    </div>

                    {/* Growth Speed Multiplier */}
                    <div className="multiplier-info">
                        <span className="multiplier-label">Growth Speed</span>
                        <span className="multiplier-value">
                            {progression.growthSpeedMultiplier.toFixed(2)}x
                        </span>
                    </div>
                </div>

                {/* Stats Row */}
                <div className="stats-grid">
                    <div className="stat-item">
                        <span className="stat-label">Posts</span>
                        <span className="stat-value">{progression.totalPostsCount}</span>
                    </div>
                    <div className="stat-item">
                        <span className="stat-label">Total XP</span>
                        <span className="stat-value">
                            {progression.totalXpEarned.toLocaleString()}
                        </span>
                    </div>
                    <div className="stat-item">
                        <span className="stat-label">Multiplier</span>
                        <span className="stat-value">
                            {(progression.growthSpeedMultiplier * 10).toFixed(0)}x
                        </span>
                    </div>
                </div>

                {/* Level Up Celebration */}
                {levelUpAnimation && (
                    <div className="level-up-celebration">
                        <div className="celebration-content">
                            <div className="celebration-emoji">🎉</div>
                            <h3>Level Up!</h3>
                            <p>You've reached Star Level {progression.starLevel}!</p>
                            <div className="celebration-particle-1" />
                            <div className="celebration-particle-2" />
                            <div className="celebration-particle-3" />
                        </div>
                    </div>
                )}
            </div>

            {/* Leaderboard Section */}
            {showLeaderboard && leaderboard.length > 0 && (
                <div className="leaderboard-section">
                    <h3>🏆 Leaderboard (Top 10)</h3>
                    <div className="leaderboard-table">
                        <div className="leaderboard-header">
                            <span className="col-rank">#</span>
                            <span className="col-name">Player</span>
                            <span className="col-level">Level</span>
                            <span className="col-xp">Total XP</span>
                        </div>
                        {leaderboard.map((user, index) => (
                            <div
                                key={user.uid}
                                className={`leaderboard-row ${
                                    user.uid === progression.uid ? 'highlight' : ''
                                }`}
                            >
                                <span className="col-rank">
                                    {index === 0
                                        ? '🥇'
                                        : index === 1
                                        ? '🥈'
                                        : index === 2
                                        ? '🥉'
                                        : index + 1}
                                </span>
                                <span className="col-name">{user.displayName}</span>
                                <span className="col-level">
                                    {'★'.repeat(user.starLevel)}
                                </span>
                                <span className="col-xp">
                                    {user.totalXpEarned.toLocaleString()}
                                </span>
                            </div>
                        ))}
                    </div>
                </div>
            )}
        </div>
    );
};

/**
 * Loading state component
 */
const RadarLoadingState: React.FC<{ compact?: boolean }> = ({ compact = false }) => {
    return (
        <div className={`radar-loading ${compact ? 'compact' : 'full'}`}>
            <div className="loading-spinner">
                <div className="spinner-ring" />
                <div className="spinner-ring" />
                <div className="spinner-ring" />
            </div>
            <p>Loading progression...</p>
        </div>
    );
};

export default RadarProgressionBar;
