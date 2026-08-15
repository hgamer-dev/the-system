let currentUser = null;
let canUseRest = true;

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

    // Agar intro pehle nahi dekha, to dikhao
    if (!currentUser.hasSeenIntro) {
      document.getElementById('intro-modal').classList.remove('hidden');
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
      // Naye user ke liye intro dikhao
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

// Intro modal band karo
async function closeIntro() {
  document.getElementById('intro-modal').classList.add('hidden');
  await fetch('/api/seen-intro', { method: 'POST' });
  if (currentUser) currentUser.hasSeenIntro = true;
}

// Progress UI update karo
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
// Weight log dikhao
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
}

async function addRep(exercise) {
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
  const message = document.getElementById('message');
  message.textContent = `🎉 Day Complete! Streak: ${currentUser.streak} days. Tomorrow's quest awaits.`;
}

function showLevelUpAnimation(newRank) {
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
}// Weight log entry save karo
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
}// History/calendar load karo
async function loadHistory() {
  const res = await fetch('/api/history');
  const data = await res.json();

  const grid = document.getElementById('history-grid');
  grid.innerHTML = '';

  // Last 20 din dikhao (jo bhi history mein hain)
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
}// Settings modal khol/band karo
function openSettings() {
  document.getElementById('settings-modal').classList.remove('hidden');
}

function closeSettings() {
  document.getElementById('settings-modal').classList.add('hidden');
}

// Data export karo (JSON file download)
function exportData() {
  window.location.href = '/api/export';
}

// Reset confirm karo
function confirmReset() {
  const sure = confirm('Are you sure? This will permanently delete all your progress, streak, and rank. This cannot be undone.');
  if (sure) {
    resetApp();
  }
}

async function resetApp() {
  await fetch('/api/reset', { method: 'POST' });
  location.reload();
}// Service Worker register karo (offline support ke liye)
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js')
      .then(() => console.log('Service Worker registered'))
      .catch((err) => console.log('Service Worker registration failed:', err));
  });
}