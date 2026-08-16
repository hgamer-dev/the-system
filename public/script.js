let currentUser = null;
let canUseRest = true;

// ============ SOUND EFFECTS (Web Audio API - Solo Leveling "System" style) ============
let audioCtx = null;

function getAudioCtx() {
  if (!audioCtx) {
    audioCtx = new (window.AudioContext || window.webkitAudioContext)();
  }
  if (audioCtx.state === 'suspended') {
    audioCtx.resume();
  }
  return audioCtx;
}

// Digital "tick" sound - for +1 button presses
function playTickSound() {
  try {
    const ctx = getAudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = 'square';
    osc.frequency.setValueAtTime(1200, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(700, ctx.currentTime + 0.05);

    gain.gain.setValueAtTime(0.08, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.06);

    osc.connect(gain);
    gain.connect(ctx.destination);

    osc.start(ctx.currentTime);
    osc.stop(ctx.currentTime + 0.06);
  } catch (e) { console.log('Audio error:', e); }
}

// "System" notification chime - Day Complete / Quest Complete
function playCompleteChime() {
  try {
    const ctx = getAudioCtx();
    const notes = [523.25, 783.99]; // C5, G5

    notes.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const startTime = ctx.currentTime + i * 0.12;

      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, startTime);

      gain.gain.setValueAtTime(0, startTime);
      gain.gain.linearRampToValueAtTime(0.15, startTime + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, startTime + 0.5);

      osc.connect(gain);
      gain.connect(ctx.destination);

      osc.start(startTime);
      osc.stop(startTime + 0.5);
    });

    const shimmer = ctx.createOscillator();
    const shimmerGain = ctx.createGain();
    shimmer.type = 'triangle';
    shimmer.frequency.setValueAtTime(1046.5, ctx.currentTime + 0.12);
    shimmerGain.gain.setValueAtTime(0, ctx.currentTime + 0.12);
    shimmerGain.gain.linearRampToValueAtTime(0.06, ctx.currentTime + 0.15);
    shimmerGain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.7);
    shimmer.connect(shimmerGain);
    shimmerGain.connect(ctx.destination);
    shimmer.start(ctx.currentTime + 0.12);
    shimmer.stop(ctx.currentTime + 0.7);
  } catch (e) { console.log('Audio error:', e); }
}

// "RANK UP" power surge sound
function playRankUpSound() {
  try {
    const ctx = getAudioCtx();
    const now = ctx.currentTime;

    const bass = ctx.createOscillator();
    const bassGain = ctx.createGain();
    bass.type = 'sine';
    bass.frequency.setValueAtTime(60, now);
    bassGain.gain.setValueAtTime(0.3, now);
    bassGain.gain.exponentialRampToValueAtTime(0.001, now + 0.4);
    bass.connect(bassGain);
    bassGain.connect(ctx.destination);
    bass.start(now);
    bass.stop(now + 0.4);

    const sweep = ctx.createOscillator();
    const sweepGain = ctx.createGain();
    sweep.type = 'sawtooth';
    sweep.frequency.setValueAtTime(150, now);
    sweep.frequency.exponentialRampToValueAtTime(1000, now + 0.8);
    sweepGain.gain.setValueAtTime(0.001, now);
    sweepGain.gain.linearRampToValueAtTime(0.1, now + 0.4);
    sweepGain.gain.exponentialRampToValueAtTime(0.001, now + 1.0);

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(2000, now);

    sweep.connect(filter);
    filter.connect(sweepGain);
    sweepGain.connect(ctx.destination);
    sweep.start(now);
    sweep.stop(now + 1.0);

    const chordFreqs = [523.25, 659.25, 783.99];
    chordFreqs.forEach((freq) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const startTime = now + 0.7;

      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, startTime);

      gain.gain.setValueAtTime(0, startTime);
      gain.gain.linearRampToValueAtTime(0.12, startTime + 0.05);
      gain.gain.exponentialRampToValueAtTime(0.001, startTime + 1.2);

      osc.connect(gain);
      gain.connect(ctx.destination);

      osc.start(startTime);
      osc.stop(startTime + 1.2);
    });
  } catch (e) { console.log('Audio error:', e); }
}
// ============ END SOUND EFFECTS ============

const motivationalQuotes = [
  "Arise. The weak do not get to choose how they die.",
  "I alone level up.",
  "Power is not given. It is taken.",
  "Even the smallest step forward is still progress.",
  "The strong get to decide how the weak live.",
  "Your limits exist only in your mind, Hunter.",
  "Every rep is a step toward becoming the strongest.",
  "Discipline is the bridge between weakness and power.",
  "A Hunter never stops, even when tired.",
  "Today's grind is tomorrow's strength.",
  "You were not born weak. You chose comfort. Now choose growth.",
  "The System rewards those who show up, every single day."
];

function getDailyQuote() {
  const today = new Date().toISOString().split('T')[0];
  let hash = 0;
  for (let i = 0; i < today.length; i++) {
    hash += today.charCodeAt(i);
  }
  return motivationalQuotes[hash % motivationalQuotes.length];
}

document.addEventListener('DOMContentLoaded', async () => {
  const onboardingScreen = document.getElementById('onboarding-screen');
  const statusScreen = document.getElementById('status-screen');
  const message = document.getElementById('message');
  const form = document.getElementById('onboarding-form');

  const res = await fetch('/api/user');
  const data = await res.json();

  if (data.exists) {
    currentUser = data.user;
    canUseRest = data.canUseRestDay;
    showStatusScreen(currentUser);

    if (!currentUser.hasSeenIntro) {
      document.getElementById('intro-modal').classList.remove('hidden');
    }

    if (currentUser.activeQuest) {
      showQuestOverlay(currentUser.activeQuest);
    }
  } else {
    onboardingScreen.classList.remove('hidden');
  }

  form.addEventListener('submit', async (e) => {
    e.preventDefault();

    const userData = {
      name: document.getElementById('name').value,
      age: document.getElementById('age').value,
      weight: document.getElementById('weight').value,
      pushups: document.getElementById('pushups').value,
      squats: document.getElementById('squats').value,
      abs: document.getElementById('abs').value
    };

    const saveRes = await fetch('/api/user', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(userData)
    });

    const result = await saveRes.json();

    if (result.success) {
      currentUser = result.user;
      showStatusScreen(currentUser);
      document.getElementById('intro-modal').classList.remove('hidden');
    }
  });

  function showStatusScreen(user) {
    onboardingScreen.classList.add('hidden');
    statusScreen.classList.remove('hidden');

    message.textContent = `Welcome back, ${user.name}. Systems initialized.`;
    document.getElementById('daily-quote').textContent = `"${getDailyQuote()}"`;

    updateProgressUI(user);
    loadHistory();
  }
});

async function closeIntro() {
  document.getElementById('intro-modal').classList.add('hidden');
  await fetch('/api/seen-intro', { method: 'POST' });
  if (currentUser) currentUser.hasSeenIntro = true;
}

function updateProgressUI(user) {
  const exercises = ['pushups', 'squats', 'abs'];

  exercises.forEach(ex => {
    const done = user.todayProgress[ex];
    const target = user.todayTarget[ex];

    document.getElementById(`${ex}-done`).textContent = done;
    document.getElementById(`${ex}-target`).textContent = target;

    const card = document.getElementById(`${ex}-card`);
    if (done >= target) {
      card.classList.add('completed');
    } else {
      card.classList.remove('completed');
    }
  });

  document.getElementById('rank-value').textContent = user.rank;
  document.getElementById('streak-value').textContent = user.streak;

  document.getElementById('pb-pushups').textContent = user.personalBest.pushups;
  document.getElementById('pb-squats').textContent = user.personalBest.squats;
  document.getElementById('pb-abs').textContent = user.personalBest.abs;

  if (user.weightLog && user.weightLog.length > 0) {
    const latest = user.weightLog[user.weightLog.length - 1];
    document.getElementById('weight-current').textContent = `Current: ${latest.weight} kg (${latest.date})`;
  }
  document.getElementById('water-count').textContent = user.waterCount;

  const sleepDisplay = document.getElementById('sleep-display');
  if (user.sleepHours) {
    sleepDisplay.textContent = `Logged: ${user.sleepHours}h`;
  } else {
    sleepDisplay.textContent = 'Not logged yet';
  }

  document.querySelectorAll('.sleep-btn').forEach(btn => btn.classList.remove('selected'));
  if (user.sleepHours) {
    document.querySelectorAll('.sleep-btn').forEach(btn => {
      if (btn.textContent.includes(user.sleepHours.toString())) {
        btn.classList.add('selected');
      }
    });
  }

  const restBtn = document.getElementById('rest-day-btn');
  const restNote = document.getElementById('rest-day-note');

  if (user.isRestDayToday) {
    restBtn.disabled = true;
    restBtn.textContent = '🛌 Today is a Rest Day';
    restNote.textContent = 'Streak safe. Enjoy your recovery.';
  } else if (!canUseRest) {
    restBtn.disabled = true;
    restBtn.textContent = '🛌 Rest Day Unavailable';
    restNote.textContent = 'You can use this once per week.';
  } else {
    restBtn.disabled = false;
    restBtn.textContent = '🛌 Mark Today as Rest Day';
    restNote.textContent = 'Use only for genuine recovery (1x per week).';
  }

  const mysteryBtn = document.getElementById('mystery-box-btn');
  if (user.mysteryBoxAvailable) {
    mysteryBtn.classList.remove('hidden');
    mysteryBtn.style.display = 'block';
  } else {
    mysteryBtn.classList.add('hidden');
    mysteryBtn.style.display = 'none';
  }

  document.getElementById('running-today').textContent = user.todayRunningKm.toFixed(1);
  document.getElementById('running-best').textContent = user.personalBestRun.toFixed(1);
}

async function addRep(exercise) {
  playTickSound();

  const res = await fetch('/api/progress', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ exercise })
  });

  const result = await res.json();

  if (result.success) {
    currentUser = result.user;
    updateProgressUI(currentUser);

    if (result.rankedUp) {
      showLevelUpAnimation(result.newRank);
    } else if (result.justCompleted) {
      showDayCompleteMessage();
    }
  }
}
function showDayCompleteMessage() {
  playCompleteChime();
  const message = document.getElementById('message');
  message.textContent = `🎉 Day Complete! Streak: ${currentUser.streak} days. Tomorrow's quest awaits.`;
}

function showLevelUpAnimation(newRank) {
  playRankUpSound();
  const overlay = document.getElementById('levelup-overlay');
  const rankText = document.getElementById('levelup-rank');

  rankText.textContent = newRank;
  overlay.classList.remove('hidden');

  setTimeout(() => {
    overlay.classList.add('hidden');
  }, 2500);
}

async function addWater() {
  const res = await fetch('/api/water', { method: 'POST' });
  const result = await res.json();

  if (result.success) {
    currentUser = result.user;
    updateProgressUI(currentUser);
  }
}

async function setSleep(hours) {
  const res = await fetch('/api/sleep', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ hours })
  });

  const result = await res.json();

  if (result.success) {
    currentUser = result.user;
    updateProgressUI(currentUser);
  }
}

async function markRestDay() {
  const res = await fetch('/api/rest-day', { method: 'POST' });
  const result = await res.json();

  if (result.success) {
    currentUser = result.user;
    canUseRest = false;
    updateProgressUI(currentUser);

    const message = document.getElementById('message');
    message.textContent = `🛌 Rest day activated. Streak protected. Recover well, Hunter.`;
  } else {
    alert('Rest day already used this week!');
  }
}

async function logWeight() {
  const input = document.getElementById('weight-input');
  const weight = input.value;

  if (!weight) return;

  const res = await fetch('/api/weight', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ weight })
  });

  const result = await res.json();

  if (result.success) {
    currentUser = result.user;
    updateProgressUI(currentUser);
    input.value = '';
  }
}

async function loadHistory() {
  const res = await fetch('/api/history');
  const data = await res.json();

  const grid = document.getElementById('history-grid');
  grid.innerHTML = '';

  const recentHistory = data.history.slice(-20);

  if (recentHistory.length === 0) {
    grid.innerHTML = '<p style="color: #7fd8e0; font-size: 0.85rem;">No history yet. Complete your first day!</p>';
    return;
  }

  recentHistory.forEach(entry => {
    const day = document.createElement('div');
    day.className = `history-day ${entry.status}`;
    const dateObj = new Date(entry.date);
    day.textContent = dateObj.getDate();
    day.title = `${entry.date}: ${entry.status}`;
    grid.appendChild(day);
  });
}

function openSettings() {
  document.getElementById('settings-modal').classList.remove('hidden');
}

function closeSettings() {
  document.getElementById('settings-modal').classList.add('hidden');
}

function exportData() {
  window.location.href = '/api/export';
}

function confirmReset() {
  const sure = confirm('Are you sure? This will permanently delete all your progress, streak, and rank. This cannot be undone.');
  if (sure) {
    resetApp();
  }
}

async function resetApp() {
  await fetch('/api/reset', { method: 'POST' });
  location.reload();
}

async function openWeeklyReport() {
  document.getElementById('weekly-report-modal').classList.remove('hidden');

  const res = await fetch('/api/weekly-report');
  const data = await res.json();

  document.getElementById('wr-days-tracked').textContent =
    `📅 Last ${data.daysTracked} day(s) tracked`;
  document.getElementById('wr-days-completed').textContent =
    `✅ Days Completed: ${data.daysCompleted}`;
  document.getElementById('wr-days-missed').textContent =
    `❌ Days Missed: ${data.daysMissed}`;
  document.getElementById('wr-days-rest').textContent =
    `🛌 Rest Days: ${data.daysRest}`;
  document.getElementById('wr-total-reps').textContent =
    `💪 Total Reps: ${data.totalRepsAll}`;
  document.getElementById('wr-breakdown').textContent =
    `(Pushups: ${data.totalReps.pushups} | Squats: ${data.totalReps.squats} | Abs: ${data.totalReps.abs})`;
  document.getElementById('wr-streak').textContent =
    `🔥 Current Streak: ${data.currentStreak} days`;
}

function closeWeeklyReport() {
  document.getElementById('weekly-report-modal').classList.add('hidden');
}

function showQuestOverlay(quest) {
  document.getElementById('quest-title').textContent = quest.title;
  document.getElementById('quest-description').textContent = quest.description;
  document.getElementById('quest-progress-text').textContent =
    `Progress: ${quest.progress} / ${quest.targetAmount}`;
  document.getElementById('quest-overlay').classList.remove('hidden');
}

async function addQuestProgress() {
  playTickSound();

  const res = await fetch('/api/quest-progress', { method: 'POST' });
  const result = await res.json();

  if (!result.success) return;

  currentUser = result.user;

  if (result.questCompleted) {
    playCompleteChime();
    document.getElementById('quest-overlay').classList.add('hidden');
    updateProgressUI(currentUser);

    const message = document.getElementById('message');
    message.textContent = `🌌 Quest Cleared! The System has rewarded you with +${result.bonusReps} bonus reps.`;
  } else {
    document.getElementById('quest-progress-text').textContent =
      `Progress: ${currentUser.activeQuest.progress} / ${currentUser.activeQuest.targetAmount}`;
  }
}

async function openMysteryBox() {
  const res = await fetch('/api/mystery-box', { method: 'POST' });
  const result = await res.json();

  if (!result.success) return;

  playCompleteChime();

  currentUser = result.user;
  updateProgressUI(currentUser);

  document.getElementById('mystery-reward-text').textContent = result.rewardMessage;
  document.getElementById('mystery-reveal-modal').classList.remove('hidden');
}

function closeMysteryReveal() {
  document.getElementById('mystery-reveal-modal').classList.add('hidden');
}

async function logRunning() {
  const input = document.getElementById('running-input');
  const km = input.value;

  if (!km || parseFloat(km) <= 0) return;

  const res = await fetch('/api/running', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ km })
  });

  const result = await res.json();

  if (result.success) {
    currentUser = result.user;
    updateProgressUI(currentUser);
    input.value = '';
  }
}

if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js')
      .then(() => console.log('Service Worker registered'))
      .catch((err) => console.log('Service Worker registration failed:', err));
  });
}