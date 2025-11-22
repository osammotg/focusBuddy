# Analysis of Detection Logic

This document outlines the current logic used in **LockIn** to detect user state, including face detection, focus tracking, and phone usage.

## 1. Face Detection
**File:** `src/detector.js`
**Library:** `@tensorflow-models/face-landmarks-detection` (MediaPipe Runtime)

The application uses the MediaPipe Face Mesh model to detect 468 3D facial landmarks in real-time.

*   **Process**: The `detect()` method receives a video frame and returns a `face` object containing `keypoints` (x, y, z coordinates for all landmarks).
*   **Performance**: This runs on every animation frame (approx. 30-60 FPS) using the GPU via TensorFlow.js.

## 2. Focus Tracking
**File:** `src/detector.js`
**Method:** `analyzeState(face)`

Focus is determined by analyzing the **Head Pose** (Yaw and Pitch) using geometric heuristics derived from specific facial landmarks.

### A. Yaw (Left/Right Rotation)
We calculate the symmetry of the nose relative to the cheeks to determine if the user is looking left or right.
*   **Landmarks**: Nose Tip (1), Left Cheek (234), Right Cheek (454).
*   **Formula**: `yawRatio = (nose.x - leftCheek.x) / (rightCheek.x - leftCheek.x)`
*   **Logic**:
    *   `0.5` is perfectly centered.
    *   **Focused Range**: `0.4` to `0.6`.
    *   Outside this range means the user has turned their head too far left or right.

### B. Pitch (Up/Down Tilt)
We calculate the relative vertical position of the nose between the eyes and the mouth to determine if the user is looking up or down.
*   **Landmarks**: Midpoint of Eyes (168, 6), Mouth Top (13), Nose Tip (1).
*   **Formula**: `pitchRatio = (nose.y - midEyes.y) / faceHeight`
*   **Logic**:
    *   **Focused Range**: `0.3` to `0.8`.
    *   This range allows for looking slightly down at a screen or keyboard but flags looking too far up (ceiling) or too far down (lap).

### C. Blink Detection (Liveness)
We calculate the **Eye Aspect Ratio (EAR)** to detect blinks.
*   **Formula**: Ratio of eye height to eye width.
*   **Threshold**: `EAR < 0.2` is considered a blink.
*   **Impact**: Blinking does *not* break focus state (it's natural), but it is tracked for liveness.

**Final Focus Decision**:
> **User is Focused** IF (`0.4 < Yaw < 0.6`) AND (`0.3 < Pitch < 0.8`)

## 3. Phone Detection
**File:** `src/object-detector.js`
**Library:** `@tensorflow-models/coco-ssd`

We use the COCO-SSD object detection model to specifically identify cell phones in the video feed.

*   **Throttling**: To maintain performance, this detection only runs once every **500ms** (2 times per second), unlike face detection which runs every frame.
*   **Logic**:
    1.  The model scans the entire video frame.
    2.  It returns a list of detected objects with classes (e.g., 'person', 'cup', 'cell phone').
    3.  We check if any object has the class `'cell phone'`.
*   **Result**: `isPhoneDetected` is set to `true` if a phone is found.

## 4. State Priority System
**File:** `src/main.js`

The application combines these signals to determine the single "Current State" of the user. This is done using a strict priority hierarchy:

1.  **PHONE** (Highest Priority)
    *   **Condition**: `isPhoneDetected === true`
    *   **Visual**: Yellow Glow
    *   **Reasoning**: Even if you are looking at the screen, holding a phone is considered a distraction.

2.  **ABSENT**
    *   **Condition**: `face === null` (No face detected)
    *   **Visual**: Grey Glow
    *   **Reasoning**: User has left the desk or is completely out of frame.

3.  **DISTRACTED**
    *   **Condition**: `face` exists BUT `isFocused === false` (Head turned away)
    *   **Visual**: Red Glow (or Orange "Nudge" if < 10s)
    *   **Reasoning**: User is present but looking away from the screen.

4.  **FOCUSED** (Default)
    *   **Condition**: `face` exists AND `isFocused === true`
    *   **Visual**: Green Glow
    *   **Reasoning**: User is present, no phone is visible, and head is facing the screen.
