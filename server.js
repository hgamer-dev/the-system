const express = require('express');
const fs = require('fs');
const path = require('path');

const app = express();
const PORT = 3000;

const DATA_FILE = path.join(__dirname, 'data', 'user.json');

app.use(express.json());
app.use(express.static('public'));

if (!fs.existsSync(path.join(__dirname, 'data'))) {
  fs.mkdirSync(path.join(__dirname, 'data'));
}

function getTodayDateString() {
  return new Date().toISOString().split('T')[0];
}

function calculateStartingTarget(maxReps) {
  const target = Math.round(maxReps * 0.4);
  return target < 5 ? 5 : target;
}

function calculateRank(totalReps) {
  if (totalReps > 900) return 'S';
  if (totalReps > 600) return 'A';
  if (totalReps > 350) return 'B';
  if (totalReps > 150) return 'C';
  if (totalReps > 50) return 'D';
  return 'E';
}

// Surprise Quest templates (Solo Leveling style)
const questTemplates = [
  { exercise: 'pushups', title: '🌌 Hidden Quest: The Iron Trial', description: 'The System has sensed untapped strength within you. Complete the additional Pushups to claim your reward.' },
  { exercise: 'squats', title: '🌌 Hidden Quest: Foundation of Power', description: 'A test of your lower-body resolve. Complete the additional Squats to prove your strength.' },
  { exercise: 'abs', title: '🌌 Hidden Quest: Core Awakening', description: 'True power begins at the core. Complete the additional Abs reps to unlock your reward.' }
];

function generateQuest(user) {
  const template = questTemplates[Math.floor(Math.random() * questTemplates.length)];
  const baseMax = user.maxRecords ? user.maxRecords[template.exercise] : 15;
  const targetAmount = Math.max(10, Math.round(baseMax * 1.5));

  return {
    title: template.title,
    description: template.description,
    exercise: template.exercise,
    targetAmount: targetAmount,
    progress: 0,
    assignedDate: getTodayDateString()
  };
}

function getUser() {
  let user = JSON.parse(fs.readFileSync(DATA_FILE, 'utf-8'));

  if (!user.todayProgress) user.todayProgress = { pushups: 0, squats: 0, abs: 0 };
  if (!user.totalReps) user.totalReps = { pushups: 0, squats: 0, abs: 0 };
  if (!user.lastActiveDate) user.lastActiveDate = getTodayDateString();
  if (user.dayCompletedToday === undefined) user.dayCompletedToday = false;
  if (user.waterCount === undefined) user.waterCount = 0;
  if (user.sleepHours === undefined) user.sleepHours = null;
  if (user.isRestDayToday === undefined) user.isRestDayToday = false;
  if (!user.lastRestDayUsed) user.lastRestDayUsed = null;
  if (user.hasSeenIntro === undefined) user.hasSeenIntro = false;
 if (!user.weightLog) {
    user.weightLog = [{ date: getTodayDateString(), weight: parseFloat(user.weight) || 0 }];
  }if (!user.history) user.history = [];
  if (!user.personalBest) {
    user.personalBest = {
      pushups: user.maxRecords ? user.maxRecords.pushups : 0,
      squats: user.maxRecords ? user.maxRecords.squats : 0,
      abs: user.maxRecords ? user.maxRecords.abs : 0
    };
  }
  if (user.activeQuest === undefined) user.activeQuest = null;
  if (user.lastQuestDate === undefined) user.lastQuestDate = null;
  if (user.mysteryBoxAvailable === undefined) user.mysteryBoxAvailable = false;
  if (user.lastMysteryBoxStreak === undefined) user.lastMysteryBoxStreak = 0;
  if (user.streakShield === undefined) user.streakShield = false;
  if (user.todayRunningKm === undefined) user.todayRunningKm = 0;
  if (user.totalRunningKm === undefined) user.totalRunningKm = 0;
  if (user.personalBestRun === undefined) user.personalBestRun = 0;

  const today = getTodayDateString();

  if (user.lastActiveDate !== today) {

    
     
if (!user.dayCompletedToday && !user.isRestDayToday) {
      if (user.streakShield) {
        user.streakShield = false;
        user.history.push({
          date: user.lastActiveDate,
          status: 'shielded',
          reps: {
            pushups: user.todayProgress.pushups,
            squats: user.todayProgress.squats,
            abs: user.todayProgress.abs
          }
        });
      } else {
        user.streak = 0;
        user.todayTarget.pushups = Math.round(user.todayTarget.pushups * 1.15);
        user.todayTarget.squats = Math.round(user.todayTarget.squats * 1.15);
        user.todayTarget.abs = Math.round(user.todayTarget.abs * 1.15);
        user.history.push({
          date: user.lastActiveDate,
          status: 'missed',
          reps: {
            pushups: user.todayProgress.pushups,
            squats: user.todayProgress.squats,
            abs: user.todayProgress.abs
          }
        });
      }
    } else if (user.isRestDayToday) {
      user.history.push({
        date: user.lastActiveDate,
        status: 'rest',
        reps: { pushups: 0, squats: 0, abs: 0 }
      });
    }
    user.todayProgress = { pushups: 0, squats: 0, abs: 0 };
    user.dayCompletedToday = false;
    user.isRestDayToday = false;
    user.lastActiveDate = today;

    user.waterCount = 0;
    user.sleepHours = null;
    user.todayRunningKm = 0;

    if (!user.activeQuest) {
      const daysSinceLastQuest = user.lastQuestDate
        ? Math.floor((new Date(today) - new Date(user.lastQuestDate)) / (1000 * 60 * 60 * 24))
        : 999;

      if (daysSinceLastQuest >= 10) {
        const chance = Math.random();
        if (chance < (1 / 15)) {
          user.activeQuest = generateQuest(user);
        }
      }
    }

    fs.writeFileSync(DATA_FILE, JSON.stringify(user, null, 2));
  }

  return user;
}

function canUseRestDay(lastRestDayUsed) {
  if (!lastRestDayUsed) return true;
  const last = new Date(lastRestDayUsed);
  const today = new Date();
  const diffDays = Math.floor((today - last) / (1000 * 60 * 60 * 24));
  return diffDays >= 7;
}

app.get('/api/user', (req, res) => {
  if (fs.existsSync(DATA_FILE)) {
    const user = getUser();
    res.json({ exists: true, user: user, canUseRestDay: canUseRestDay(user.lastRestDayUsed) });
  } else {
    res.json({ exists: false });
  }
});

app.post('/api/user', (req, res) => {
  const formData = req.body;

  const userData = {
    name: formData.name,
    age: formData.age,
    weight: formData.weight,
    maxRecords: {
      pushups: parseInt(formData.pushups),
      squats: parseInt(formData.squats),
      abs: parseInt(formData.abs)
    },
    todayTarget: {
      pushups: calculateStartingTarget(formData.pushups),
      squats: calculateStartingTarget(formData.squats),
      abs: calculateStartingTarget(formData.abs)
    },
    todayProgress: { pushups: 0, squats: 0, abs: 0 },
    totalReps: { pushups: 0, squats: 0, abs: 0 },
    personalBest: {
      pushups: parseInt(formData.pushups),
      squats: parseInt(formData.squats),
      abs: parseInt(formData.abs)
    },
    rank: 'E',
    streak: 0,
    lastActiveDate: getTodayDateString(),
    dayCompletedToday: false,
    waterCount: 0,
    sleepHours: null,
    isRestDayToday: false,
    lastRestDayUsed: null,
    hasSeenIntro: false,
    activeQuest: null,
    lastQuestDate: null,
    mysteryBoxAvailable: false,
    lastMysteryBoxStreak: 0,
    streakShield: false,
    todayRunningKm: 0,
    totalRunningKm: 0,
    personalBestRun: 0
  };

  fs.writeFileSync(DATA_FILE, JSON.stringify(userData, null, 2));
  res.json({ success: true, user: userData });
});

app.post('/api/progress', (req, res) => {
  const { exercise } = req.body;
  const user = getUser();

  const rankBefore = user.rank;

  if (user.todayProgress[exercise] < user.todayTarget[exercise]) {
    user.todayProgress[exercise] += 1;
    user.totalReps[exercise] += 1;
  }

  const allComplete =
    user.todayProgress.pushups >= user.todayTarget.pushups &&
    user.todayProgress.squats >= user.todayTarget.squats &&
    user.todayProgress.abs >= user.todayTarget.abs;

  let justCompleted = false;

  if (allComplete && !user.dayCompletedToday) {
    user.dayCompletedToday = true;
    user.streak += 1;
    justCompleted = true;

    user.todayTarget.pushups = Math.round(user.todayTarget.pushups * 1.1);
    user.todayTarget.squats = Math.round(user.todayTarget.squats * 1.1);
    user.todayTarget.abs = Math.round(user.todayTarget.abs * 1.1);

    const totalAllReps = user.totalReps.pushups + user.totalReps.squats + user.totalReps.abs;
    user.rank = calculateRank(totalAllReps);

    ['pushups', 'squats', 'abs'].forEach(ex => {
      if (user.todayProgress[ex] > user.personalBest[ex]) {
        user.personalBest[ex] = user.todayProgress[ex];
      }
    });
    user.history.push({
      date: getTodayDateString(),
      status: 'completed',
      reps: {
        pushups: user.todayProgress.pushups,
        squats: user.todayProgress.squats,
        abs: user.todayProgress.abs
      }
    });

    if (user.streak % 7 === 0 && user.lastMysteryBoxStreak !== user.streak) {
      user.mysteryBoxAvailable = true;
      user.lastMysteryBoxStreak = user.streak;
    }
  }

  const rankedUp = user.rank !== rankBefore;

  fs.writeFileSync(DATA_FILE, JSON.stringify(user, null, 2));
  res.json({ success: true, user: user, justCompleted: justCompleted, rankedUp: rankedUp, newRank: user.rank });
});

app.post('/api/water', (req, res) => {
  const user = getUser();
  user.waterCount += 1;
  fs.writeFileSync(DATA_FILE, JSON.stringify(user, null, 2));
  res.json({ success: true, user: user });
});

app.post('/api/sleep', (req, res) => {
  const { hours } = req.body;
  const user = getUser();
  user.sleepHours = hours;
  fs.writeFileSync(DATA_FILE, JSON.stringify(user, null, 2));
  res.json({ success: true, user: user });
});

app.post('/api/rest-day', (req, res) => {
  const user = getUser();

  if (!canUseRestDay(user.lastRestDayUsed)) {
    return res.json({ success: false, reason: 'Already used this week' });
  }

  user.isRestDayToday = true;
  user.dayCompletedToday = true;
  user.lastRestDayUsed = getTodayDateString();

  fs.writeFileSync(DATA_FILE, JSON.stringify(user, null, 2));
  res.json({ success: true, user: user });
});
// POST - naya weight log entry add karo
app.post('/api/weight', (req, res) => {
  const { weight } = req.body;
  const user = getUser();

  user.weightLog.push({ date: getTodayDateString(), weight: parseFloat(weight) });
  user.weight = weight;

  fs.writeFileSync(DATA_FILE, JSON.stringify(user, null, 2));
  res.json({ success: true, user: user });
});
app.post('/api/seen-intro', (req, res) => {
  const user = getUser();
  user.hasSeenIntro = true;
  fs.writeFileSync(DATA_FILE, JSON.stringify(user, null, 2));
  res.json({ success: true });
});
// GET - history data bhejo (calendar ke liye)
app.get('/api/history', (req, res) => {
  const user = getUser();
  res.json({ history: user.history });
});

// GET - weekly report bhejo (last 7 din ka summary)
app.get('/api/weekly-report', (req, res) => {
  const user = getUser();

  const last7Dates = [];
  for (let i = 6; i >= 0; i--) {
    const d = new Date();
    d.setDate(d.getDate() - i);
    last7Dates.push(d.toISOString().split('T')[0]);
  }

  const weekEntries = user.history.filter(entry => last7Dates.includes(entry.date));

  let daysCompleted = 0;
  let daysMissed = 0;
  let daysRest = 0;
  const totalReps = { pushups: 0, squats: 0, abs: 0 };

  weekEntries.forEach(entry => {
    if (entry.status === 'completed') daysCompleted++;
    if (entry.status === 'missed') daysMissed++;
    if (entry.status === 'rest') daysRest++;

    if (entry.reps) {
      totalReps.pushups += entry.reps.pushups || 0;
      totalReps.squats += entry.reps.squats || 0;
      totalReps.abs += entry.reps.abs || 0;
    }
  });

  const today = getTodayDateString();
  const todayAlreadyInHistory = weekEntries.some(e => e.date === today);
  if (!todayAlreadyInHistory) {
    totalReps.pushups += user.todayProgress.pushups;
    totalReps.squats += user.todayProgress.squats;
    totalReps.abs += user.todayProgress.abs;
  }

  const totalRepsAll = totalReps.pushups + totalReps.squats + totalReps.abs;
  const daysTracked = weekEntries.length + (todayAlreadyInHistory ? 0 : 1);

  res.json({
    daysCompleted,
    daysMissed,
    daysRest,
    daysTracked,
    totalReps,
    totalRepsAll,
    currentStreak: user.streak
  });
});

// POST - Surprise Quest progress add karo
app.post('/api/quest-progress', (req, res) => {
  const user = getUser();

  if (!user.activeQuest) {
    return res.json({ success: false, reason: 'No active quest' });
  }

  user.activeQuest.progress += 1;

  let questCompleted = false;
  let bonusReps = 0;

  if (user.activeQuest.progress >= user.activeQuest.targetAmount) {
    questCompleted = true;
    const exercise = user.activeQuest.exercise;
    bonusReps = Math.round(user.activeQuest.targetAmount * 0.3);

    user.totalReps[exercise] += bonusReps;

    const totalAllReps = user.totalReps.pushups + user.totalReps.squats + user.totalReps.abs;
    user.rank = calculateRank(totalAllReps);

    user.activeQuest = null;
    user.lastQuestDate = getTodayDateString();
  }

  fs.writeFileSync(DATA_FILE, JSON.stringify(user, null, 2));
  res.json({ success: true, user: user, questCompleted: questCompleted, bonusReps: bonusReps });
});

// POST - Mystery Box kholo (random reward)
app.post('/api/mystery-box', (req, res) => {
  const user = getUser();

  if (!user.mysteryBoxAvailable) {
    return res.json({ success: false, reason: 'No mystery box available' });
  }

  const rewardTypes = ['bonusReps', 'streakShield', 'targetMercy', 'rankBoost'];
  const weights = [40, 25, 25, 10];
  let rand = Math.random() * 100;
  let chosen = rewardTypes[0];
  let cumulative = 0;
  for (let i = 0; i < rewardTypes.length; i++) {
    cumulative += weights[i];
    if (rand <= cumulative) {
      chosen = rewardTypes[i];
      break;
    }
  }

  let rewardMessage = '';

  if (chosen === 'bonusReps') {
    const exercises = ['pushups', 'squats', 'abs'];
    const ex = exercises[Math.floor(Math.random() * exercises.length)];
    const amount = Math.floor(Math.random() * 11) + 10;
    user.totalReps[ex] += amount;
    rewardMessage = `💪 Power Surge! +${amount} bonus ${ex} added to your total strength.`;
  } else if (chosen === 'streakShield') {
    user.streakShield = true;
    rewardMessage = `🛡️ Streak Shield acquired! Your next missed day will NOT break your streak.`;
  } else if (chosen === 'targetMercy') {
    user.todayTarget.pushups = Math.max(5, Math.round(user.todayTarget.pushups * 0.8));
    user.todayTarget.squats = Math.max(5, Math.round(user.todayTarget.squats * 0.8));
    user.todayTarget.abs = Math.max(5, Math.round(user.todayTarget.abs * 0.8));
    rewardMessage = `⚡ The System eases your burden. Today's targets reduced by 20%.`;
  } else if (chosen === 'rankBoost') {
    user.totalReps.pushups += 10;
    user.totalReps.squats += 10;
    user.totalReps.abs += 10;
    rewardMessage = `🌟 RARE REWARD! +10 bonus reps across ALL exercises. The System is impressed.`;
  }

  const totalAllReps = user.totalReps.pushups + user.totalReps.squats + user.totalReps.abs;
  user.rank = calculateRank(totalAllReps);
  user.mysteryBoxAvailable = false;

  fs.writeFileSync(DATA_FILE, JSON.stringify(user, null, 2));
  res.json({ success: true, user: user, rewardMessage: rewardMessage });
});

// POST - Running log karo (KM add karo)
app.post('/api/running', (req, res) => {
  const { km } = req.body;
  const user = getUser();
  const kmValue = parseFloat(km);

  if (isNaN(kmValue) || kmValue <= 0) {
    return res.json({ success: false, reason: 'Invalid distance' });
  }

  user.todayRunningKm += kmValue;
  user.totalRunningKm += kmValue;

  if (kmValue > user.personalBestRun) {
    user.personalBestRun = kmValue;
  }

  fs.writeFileSync(DATA_FILE, JSON.stringify(user, null, 2));
  res.json({ success: true, user: user });
});

app.listen(PORT, () => {
  console.log(`Server running at http://localhost:${PORT}`);
});// GET - poora data export karo (backup ke liye)
app.get('/api/export', (req, res) => {
  const user = getUser();
  res.setHeader('Content-Disposition', 'attachment; filename=the-system-backup.json');
  res.setHeader('Content-Type', 'application/json');
  res.send(JSON.stringify(user, null, 2));
});

// POST - poora data reset karo (fresh start)
app.post('/api/reset', (req, res) => {
  if (fs.existsSync(DATA_FILE)) {
    fs.unlinkSync(DATA_FILE);
  }
  res.json({ success: true });
});