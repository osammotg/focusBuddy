# Project Status & Integration Plan

## Task 1 — Map the current project status

### 1.1 Frontend Overview
*   **Framework**: Vanilla JavaScript (ES Modules) bundled with Vite.
*   **Entry Point**: `src/main.js` (orchestrates the app).
*   **Backend**: None. Everything is client-side.
*   **Persistence**: None. Data is lost on refresh.

### 1.2 Core Detection Logic
*   **Face Detection**: `src/detector.js`
    *   `detect(videoElement)`: Returns face landmarks.
    *   `analyzeState(face)`: Computes `isFocused` based on yaw/pitch heuristics.
*   **Phone Detection**: `src/object-detector.js`
    *   `detect(videoElement)`: Returns `true` if a "cell phone" is found.

### 1.3 State Machine & Data Flow
*   **State Definition**: `src/main.js` inside `renderPrediction()` loop.
    *   **Priority Logic**:
        1.  `Phone` (if `objectDetector.detect()` is true)
        2.  `Absent` (if `face` is null)
        3.  `Distracted` (if `analyzeState(face).isFocused` is false)
        4.  `Focused` (default)
*   **State Updates**: `src/session.js` -> `update(state)`.
    *   Accumulates time in `this.stats`.
    *   Pushes to `this.history` array every 1 second.

### 1.4 Data Flow Summary
1.  **Webcam** (`src/camera.js`) provides video stream.
2.  **Detectors** (`src/detector.js`, `src/object-detector.js`) analyze frame.
3.  **Main Loop** (`src/main.js`) determines priority state (Phone > Absent > Distracted > Focused).
4.  **Session Manager** (`src/session.js`) logs state to memory (`this.history`).
5.  **UI** (`src/main.js`) updates text, glow, and graphs (`src/graph.js`, `src/timeline.js`) from Session Manager data.

---

## Task 2 — Identify integration points

### 2.1 Skyflow (Privacy Vault)
**Goal**: Vault sensitive user data and raw logs.

*   **Integration Point**: `src/session.js`
    *   **Function**: `update(state)` (specifically the history logging block).
    *   **Trigger**:
        1.  **Session End**: When user closes tab (via `beforeunload`) or clicks "End Session".
        2.  **Periodic Sync**: Every 5 minutes to prevent data loss.
*   **Data Model**:
    ```json
    {
      "vaultID": "uuid",
      "user_id": "tokenized_user_id",
      "session_id": "uuid",
      "timestamp": "ISO8601",
      "events": [
        { "time": 1715000000, "state": "Focused" },
        { "time": 1715000001, "state": "Distracted" }
      ]
    }
    ```
*   **Architecture**: **Direct Frontend Call**. Use Skyflow JS SDK to tokenize sensitive fields before sending. No backend needed yet.

### 2.2 Sanity (Structured Backend)
**Goal**: Store aggregated stats for dashboards/history.

*   **Integration Point**: `src/session.js`
    *   **Function**: `getStats()` (for reading) and a new `syncToSanity()` method.
    *   **Trigger**: End of session or periodic (e.g., every 10 mins).
*   **Schema Proposal**:
    *   **`user`**: `name`, `email` (optional), `settings`.
    *   **`session`**:
        *   `user`: Reference to `user`.
        *   `startTime`: Datetime.
        *   `endTime`: Datetime.
        *   `duration`: Number (minutes).
        *   `focusScore`: Number (0-100).
        *   `stats`: Object (`focusTime`, `distractedTime`, `phoneTime`, `absentTime`).
*   **Architecture**: **Direct Frontend Call** (using Sanity Client with a token). Since this is a personal/demo app, client-side calls are acceptable. For production, a proxy (Next.js API route) is better, but we can start client-side.

### 2.3 Parallel (Focus Coach Agent)
**Goal**: Generate daily plans based on logs.

*   **Input Data**: Aggregated stats from Sanity (last 7 days of sessions).
*   **Integration Point**: `src/main.js` (UI Layer).
    *   **UI**: Add a "Generate Plan" button in the Settings or a new "Coach" panel.
*   **Call Structure**:
    *   **Payload**:
        ```json
        {
          "recent_sessions": [
            { "date": "2023-10-27", "focus_score": 85, "distractions": 12, "phone_time": "5m" },
            ...
          ],
          "user_goal": "Study for finals"
        }
        ```
    *   **Response**:
        ```json
        {
          "plan": "Focus for 45m, then 10m break.",
          "insight": "You tend to use your phone around 2pm.",
          "quote": "Keep pushing!"
        }
        ```
*   **Location**: Create `src/coach.js` to handle the API call and response parsing.

---

## Task 3 — Concrete "next steps" checklist

1.  [ ] **Refactor Session Manager**: Extract `saveSession()` method in `src/session.js` to prepare for external syncing.
2.  [ ] **Add Logging Layer**: Create `src/logger.js` to centralize where events are sent (console vs. Skyflow vs. Sanity).
3.  [ ] **Define Sanity Schema**: Create `sanity/schema.js` (conceptual) defining `user` and `session` types.
4.  [ ] **Integrate Sanity Client**: Install `@sanity/client`, init in `src/sanity.js`, and write `createSession()` in `src/session.js`.
5.  [ ] **Integrate Skyflow**: Install `skyflow-js`, init in `src/vault.js`, and add `vaultSessionData()` to `src/session.js` (triggered on session end).
6.  [ ] **Add Parallel Agent**: Create `src/coach.js`, add "Get Coach Plan" button in `index.html`, and wire up the API call to Parallel.
