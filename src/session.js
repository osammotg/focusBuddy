import { vaultSessionData } from './vault';
import { createSanitySession } from './sanityClient';

export class SessionManager {
    constructor() {
        this.sessionId = crypto.randomUUID();
        this.startTime = Date.now();
        this.endTime = null;

        // Time tracking (ms)
        this.stats = {
            focused: 0,
            distracted: 0,
            phone: 0,
            absent: 0
        };

        this.currentDistractionDuration = 0;
        this.distractionEvents = 0;
        this.lastState = 'Focused';
        this.lastUpdate = Date.now();
        this.history = []; // { timestamp, state }
        this.lastUpdate = Date.now();
        this.history = []; // { timestamp, state }
        this.lastHistoryUpdate = 0;
        this.syncEnabled = false; // Default to false
    }

    setSyncEnabled(enabled) {
        this.syncEnabled = enabled;
        console.log(`Sanity Sync is now ${enabled ? 'ENABLED' : 'DISABLED'}`);
    }

    update(state) { // state: 'Focused', 'Distracted', 'Phone', 'Absent'
        const now = Date.now();
        const delta = now - this.lastUpdate;
        this.lastUpdate = now;

        // Accumulate time
        if (this.stats[state.toLowerCase()] !== undefined) {
            this.stats[state.toLowerCase()] += delta;
        }

        // Distraction Logic
        if (state === 'Focused') {
            this.currentDistractionDuration = 0;
        } else {
            this.currentDistractionDuration += delta;
        }

        // Update History (every 1 second)
        if (now - this.lastHistoryUpdate > 1000) {
            this.history.push({ timestamp: now, state });
            this.lastHistoryUpdate = now;
        }

        // Detect transition to non-focused
        if (state !== 'Focused' && this.lastState === 'Focused') {
            this.distractionEvents++;
        }

        this.lastState = state;
    }

    end() {
        this.endTime = Date.now();
    }

    getRawEvents() {
        return {
            sessionId: this.sessionId,
            startTime: this.startTime,
            endTime: this.endTime || Date.now(),
            history: this.history,
            stats: this.stats,
            distractionCount: this.distractionEvents
        };
    }

    getSummary() {
        const totalTime = Object.values(this.stats).reduce((a, b) => a + b, 0);
        const focusScore = totalTime > 0 ? Math.round((this.stats.focused / totalTime) * 100) : 100;
        const durationMinutes = Math.round(totalTime / 1000 / 60);

        return {
            sessionId: this.sessionId,
            startTime: this.startTime,
            endTime: this.endTime || Date.now(),
            duration: durationMinutes,
            score: focusScore,
            stats: this.stats,
            distractions: this.distractionEvents
        };
    }

    async saveSession() {
        this.end();
        const rawEvents = this.getRawEvents();
        const summary = this.getSummary();

        console.log('Saving session...', this.sessionId);

        try {
            // 1. Vault Raw Data (Skyflow)
            const { tokenizedUserId } = await vaultSessionData(rawEvents);

            // 2. Sync Summary to Sanity (Only if enabled)
            if (this.syncEnabled) {
                await createSanitySession(summary, tokenizedUserId);
                console.log('Session synced to Sanity.');
            } else {
                console.log('Sanity sync skipped (disabled).');
            }

            console.log('Session saved locally (vaulted).');
        } catch (error) {
            console.error('Failed to save session:', error);
        }
    }

    getHistory() {
        return this.history;
    }

    getDistractionDuration() {
        return this.currentDistractionDuration;
    }

    getStats() {
        const summary = this.getSummary();
        return {
            focusTime: this.formatTime(this.stats.focused),
            phoneTime: this.formatTime(this.stats.phone),
            absentTime: this.formatTime(this.stats.absent),
            distractions: this.distractionEvents,
            score: summary.score
        };
    }

    formatTime(ms) {
        const seconds = Math.floor(ms / 1000);
        const m = Math.floor(seconds / 60);
        const s = seconds % 60;
        return `${m}m ${s}s`;
    }

    reset() {
        this.sessionId = crypto.randomUUID();
        this.startTime = Date.now();
        this.endTime = null;
        this.stats = { focused: 0, distracted: 0, phone: 0, absent: 0 };
        this.distractionEvents = 0;
        this.lastUpdate = Date.now();
        this.history = [];
    }
}
