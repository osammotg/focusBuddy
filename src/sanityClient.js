import { createClient } from '@sanity/client';

// Initialize Sanity Client
export const client = createClient({
    projectId: import.meta.env.VITE_SANITY_PROJECT_ID,
    dataset: import.meta.env.VITE_SANITY_DATASET || 'production',
    apiVersion: '2023-01-01', // Fixed API version
    token: import.meta.env.VITE_SANITY_WRITE_TOKEN,
    useCdn: false, // We want fresh data for dashboards
});

/**
 * Creates a Sanity document of type 'session'
 * @param {Object} summary - Aggregated session stats
 * @param {string} userIdToken - Tokenized User ID from Vault
 */
export async function createSanitySession(summary, userIdToken) {
    try {
        const doc = {
            _type: 'session',
            userId: userIdToken,
            sessionId: summary.sessionId,
            startTime: new Date(summary.startTime).toISOString(),
            endTime: new Date(summary.endTime).toISOString(),
            durationSec: Math.round(summary.duration * 60), // Convert minutes back to seconds or use raw duration
            focusScore: summary.score,
            stats: {
                focusedTime: summary.stats.focused,
                distractedTime: summary.stats.distracted,
                phoneTime: summary.stats.phone,
                absentTime: summary.stats.absent,
            }
        };

        // Note: summary.duration in session.js is currently in minutes. 
        // The user requested durationSec. I'll calculate it from stats or use the raw duration if available.
        // Let's check session.js to be sure. 
        // Actually, let's use the raw stats sum for precision.
        const totalTimeMs = Object.values(summary.stats).reduce((a, b) => a + b, 0);
        doc.durationSec = Math.round(totalTimeMs / 1000);

        const result = await client.create(doc);
        console.log('Session created in Sanity:', result._id);
        return result;
    } catch (error) {
        console.error('Error creating Sanity session:', error);
        throw error; // Rethrow as requested
    }
}

/**
 * Fetches the last 7 days of sessions for a user
 * @param {string} userIdToken 
 */
export async function getRecentSessions(userIdToken) {
    const query = `*[_type == "session" && userId == $userId && startTime > $weekAgo] | order(startTime desc)`;
    const params = {
        userId: userIdToken,
        weekAgo: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString()
    };

    try {
        return await client.fetch(query, params);
    } catch (error) {
        console.error('Error fetching recent sessions:', error);
        return [];
    }
}
