
import './style.css';
import { Camera } from './camera';
import { FaceDetector } from './detector';
import { SessionManager } from './session';
import { FocusGraph } from './graph';
import { ObjectDetector } from './object-detector';
import { TimelineGraph } from './timeline';
import { generateFocusPlan } from './coach';

const app = async () => {
  // UI Elements
  const statusText = document.getElementById('status-text');
  const ambientGlow = document.getElementById('ambient-glow');
  const canvas = document.getElementById('output');
  const ctx = canvas.getContext('2d');

  // Stats Elements
  const statTime = document.getElementById('stat-time');
  const statScore = document.getElementById('stat-score');
  const statDistractions = document.getElementById('stat-distractions');
  const statPhone = document.getElementById('stat-phone');
  const statAbsent = document.getElementById('stat-absent');

  // ... (rest of setup)

  function updateUI(state, isFocused, distractionDuration) {
    // Update Status Text
    updateStatus(state);

    // Update Glow (only if not in alert/nudge mode)
    if (distractionDuration <= 3000) {
      if (state === 'Phone') {
        setGlow('phone');
      } else if (state === 'Absent') {
        setGlow('absent');
      } else if (isFocused) {
        setGlow('focused');
      } else {
        setGlow('distracted');
      }
    }

    // Update Stats
    const stats = session.getStats();
    statTime.textContent = stats.focusTime;
    statScore.textContent = stats.score + '%';
    statDistractions.textContent = stats.distractions;
    statPhone.textContent = stats.phoneTime;
    statAbsent.textContent = stats.absentTime;
  }

  // Settings UI
  const settingsToggle = document.getElementById('settings-toggle');
  const settingsPanel = document.getElementById('settings-panel');
  const showMeshInput = document.getElementById('show-mesh');
  const timelineDurationInput = document.getElementById('timeline-duration');

  // Coach UI
  const coachButton = document.createElement('button');
  coachButton.textContent = "Generate Focus Plan";
  coachButton.className = "coach-btn"; // Add styling in CSS
  coachButton.style.cssText = "margin-top: 10px; width: 100%; padding: 8px; background: rgba(255,255,255,0.1); border: 1px solid rgba(255,255,255,0.2); color: white; cursor: pointer; border-radius: 4px;";
  settingsPanel.appendChild(coachButton);

  const coachOutput = document.createElement('div');
  coachOutput.id = "coach-output";
  coachOutput.style.cssText = "margin-top: 10px; font-size: 0.8rem; color: #ccc; white-space: pre-wrap;";
  settingsPanel.appendChild(coachOutput);

  coachButton.addEventListener('click', async () => {
    coachButton.textContent = "Generating...";
    coachButton.disabled = true;
    const result = await generateFocusPlan();
    coachOutput.textContent = `💡 Insight: ${result.insight}\n\n📅 Plan: ${result.plan}\n\n"${result.quote}"`;
    coachButton.textContent = "Generate Focus Plan";
    coachButton.disabled = false;
  });


  const camera = new Camera();
  const detector = new FaceDetector();
  const objectDetector = new ObjectDetector();
  const session = new SessionManager();
  const graph = new FocusGraph('focus-graph');
  const timeline = new TimelineGraph('timeline');

  // Save session on close
  window.addEventListener('beforeunload', async () => {
    await session.saveSession();
  });

  const settings = {
    showMesh: true,
  };

  // Event Listeners
  settingsToggle.addEventListener('click', () => {
    settingsPanel.classList.toggle('open');
  });

  showMeshInput.checked = settings.showMesh;
  showMeshInput.addEventListener('change', (e) => {
    settings.showMesh = e.target.checked;
  });


  timelineDurationInput.addEventListener('change', (e) => {
    const duration = parseInt(e.target.value, 10);
    timeline.setDuration(duration);
  });

  const sanitySyncToggle = document.getElementById('sanity-sync-toggle');
  sanitySyncToggle.addEventListener('change', (e) => {
    session.setSyncEnabled(e.target.checked);
  });

  try {
    const video = await camera.setup();
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;

    await detector.load();
    await objectDetector.load();
    updateStatus('Ready');

    const renderPrediction = async () => {
      const face = await detector.detect(video);
      const isPhoneDetected = await objectDetector.detect(video);

      // Draw video
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(video, 0, 0, canvas.width, canvas.height);

      // Determine State Priority
      // 1. Phone (Highest Priority Distraction)
      // 2. Absent (No Face)
      // 3. Distracted (Face but looking away)
      // 4. Focused (Face and looking at screen)

      let currentState = 'Focused';
      let isFocused = false;

      if (isPhoneDetected) {
        currentState = 'Phone';
      } else if (!face) {
        currentState = 'Absent';
      } else {
        const result = detector.analyzeState(face);
        if (result.isFocused) {
          currentState = 'Focused';
          isFocused = true;
        } else {
          currentState = 'Distracted';
        }
      }

      // Update Session
      session.update(currentState);

      // Update Graph
      graph.draw(session.getHistory());

      // Update Timeline
      timeline.draw(session.getHistory());

      const distractionDuration = session.getDistractionDuration();

      // Quick Nudge (3s - 10s)
      if (distractionDuration > 3000 && distractionDuration < 10000) {
        setGlow('nudge'); // Yellow/Orange warning
      }

      // Full Alert (> 10s)
      if (distractionDuration > 10000) {
        if (!window.speechSynthesis.speaking) {
          const utterance = new SpeechSynthesisUtterance("Please start working again");
          window.speechSynthesis.speak(utterance);
        }
        setGlow('alert'); // Intense red
      }

      if (face) {
        if (settings.showMesh) {
          drawTechMesh(ctx, face, isFocused);
        }
      }

      updateUI(currentState, isFocused, distractionDuration);

      requestAnimationFrame(renderPrediction);
    };

    renderPrediction();

  } catch (error) {
    console.error(error);
    updateStatus('Error');
  }

  function updateUI(state, isFocused, distractionDuration) {
    // Update Status Text
    updateStatus(state);

    // Update Glow (only if not in alert/nudge mode)
    if (distractionDuration <= 3000) {
      if (state === 'Phone') {
        setGlow('phone');
      } else if (state === 'Absent') {
        setGlow('absent');
      } else if (isFocused) {
        setGlow('focused');
      } else {
        setGlow('distracted');
      }
    }

    // Update Stats
    const stats = session.getStats();
    statTime.textContent = stats.focusTime;
    statScore.textContent = stats.score + '%';
    statDistractions.textContent = stats.distractions;
  }

  function updateStatus(main) {
    if (statusText.textContent !== main) {
      statusText.style.opacity = '0';
      setTimeout(() => {
        statusText.textContent = main;
        statusText.style.opacity = '0.9';
      }, 200);
    }
  }

  function setGlow(state) {
    // Remove all state classes
    ambientGlow.classList.remove('state-focused', 'state-distracted', 'state-blinking');

    if (state !== 'none') {
      ambientGlow.classList.add(`state-${state.toLowerCase()}`);
      ambientGlow.style.opacity = '1';
    } else {
      ambientGlow.style.opacity = '0';
    }
  }

  let scanY = 0; // Scanning line position

  function drawTechMesh(ctx, face, isFocused) {
    const keypoints = face.keypoints;
    const width = ctx.canvas.width;
    const height = ctx.canvas.height;

    // Color based on state
    const color = isFocused ? '0, 255, 157' : '255, 59, 48'; // Green or Red
    const baseColor = `rgba(${color}, 0.3)`;
    const activeColor = `rgba(${color}, 0.8)`;

    ctx.strokeStyle = baseColor;
    ctx.lineWidth = 1;

    // Draw Contours (Tech Style - Connected Lines)
    // Face Oval
    drawContour(ctx, keypoints, [10, 338, 297, 332, 284, 251, 389, 356, 454, 323, 361, 288, 397, 365, 379, 378, 400, 377, 152, 148, 176, 149, 150, 136, 172, 58, 132, 93, 234, 127, 162, 21, 54, 103, 67, 109]);
    // Lips
    drawContour(ctx, keypoints, [61, 185, 40, 39, 37, 0, 267, 269, 270, 409, 291, 375, 321, 405, 314, 17, 84, 181, 91, 146, 61]);
    // Eyes
    drawContour(ctx, keypoints, [33, 160, 158, 133, 153, 144, 33]);
    drawContour(ctx, keypoints, [362, 385, 387, 263, 373, 380, 362]);
    // Eyebrows
    drawContour(ctx, keypoints, [70, 63, 105, 66, 107, 55, 65, 52, 53, 46]);
    drawContour(ctx, keypoints, [336, 296, 334, 293, 300, 276, 283, 282, 295, 285]);

    // Draw Points (Tech Dots)
    ctx.fillStyle = activeColor;
    keypoints.forEach((point, index) => {
      if (index % 5 === 0) { // Draw every 5th point to avoid clutter but keep density
        ctx.beginPath();
        ctx.arc(point.x, point.y, 1, 0, 2 * Math.PI);
        ctx.fill();
      }
    });
  }

  function drawContour(ctx, keypoints, indices) {
    ctx.beginPath();
    const first = keypoints[indices[0]];
    ctx.moveTo(first.x, first.y);
    for (let i = 1; i < indices.length; i++) {
      const p = keypoints[indices[i]];
      ctx.lineTo(p.x, p.y);
    }
    ctx.stroke();
  }
};

app();

// Register Service Worker for PWA
import { registerSW } from 'virtual:pwa-register';

const updateSW = registerSW({
  onNeedRefresh() {
    if (confirm('New content available. Reload?')) {
      updateSW(true);
    }
  },
  onOfflineReady() {
    console.log('App ready to work offline');
  },
});

// Debug Helper for Sanity Integration
import { createSanitySession } from './sanityClient';
import { vaultSessionData } from './vault';

window.__debugCreateFakeSession = async function () {
  const fakeSummary = {
    sessionId: 'debug-session-' + Date.now(),
    startTime: new Date().toISOString(),
    endTime: new Date().toISOString(),
    duration: 10, // minutes
    score: 80,
    stats: {
      focused: 500000,
      distracted: 50000,
      phone: 30000,
      absent: 20000,
    },
  };

  const { tokenizedUserId } = await vaultSessionData({
    sessionId: fakeSummary.sessionId,
    startTime: Date.now(),
    endTime: Date.now(),
    history: [],
    stats: fakeSummary.stats,
  });

  const doc = await createSanitySession(fakeSummary, tokenizedUserId);
  console.log('Debug Sanity session created:', doc);
};
