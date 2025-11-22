import { getRecentSessions } from './sanityClient';
import { getLocalUserId } from './vault';

/**
 * Generates a daily focus plan using the Parallel Agent
 * @param {string} userGoal - The user's stated goal for the day
 */
export async function generateFocusPlan(userGoal = "Productive Work") {
    const userId = getLocalUserId();

    // 1. Fetch Context (Last 7 days history)
    const history = await getRecentSessions(userId);

    // 2. Prepare Payload
    const payload = {
        user_id: userId,
        goal: userGoal,
        history_summary: history.map(s => ({
            date: s.startTime,
            score: s.focusScore,
            distractions: s.stats.distractionCount
        })),
        timezone: Intl.DateTimeFormat().resolvedOptions().timeZone
    };

    console.log('Asking Coach Agent...', payload);

    // 3. Call Parallel Agent API
    const agentUrl = import.meta.env.VITE_PARALLEL_AGENT_URL;
    const apiKey = import.meta.env.VITE_PARALLEL_API_KEY;

    if (!agentUrl || !apiKey) {
        console.warn('Parallel Agent not configured. Returning mock plan.');
        return mockPlan();
    }

    try {
        const response = await fetch(agentUrl, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${apiKey}`
            },
            body: JSON.stringify(payload)
        });

        if (!response.ok) throw new Error('Agent API failed');

        const data = await response.json();
        return data; // Expected: { plan, insight, quote }

    } catch (error) {
        console.error('Coach Agent Error:', error);
        return mockPlan();
    }
}

function mockPlan() {
    return {
        plan: "Focus for 45 minutes, then take a 10-minute walk.",
        insight: "You tend to get distracted around 3 PM. Try to schedule deep work before then.",
        quote: "The successful warrior is the average man, with laser-like focus. — Bruce Lee"
    };
}
