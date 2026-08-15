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

  const today = getTodayDateString();

  if (user.lastActiveDate !== today) {

    
     
if (!user.dayCompletedToday && !user.isRestDayToday) {
      user.streak = 0;
      user.todayTarget.pushups = Math.round(user.todayTarget.pushups * 1.15);
      user.todayTarget.squats = Math.round(user.todayTarget.squats * 1.15);
      user.todayTarget.abs = Math.round(user.todayTarget.abs * 1.15);
      user.history.push({ date: user.lastActiveDate, status: 'missed' });
    } else if (user.isRestDayToday) {
      user.history.push({ date: user.lastActiveDate, status: 'rest' });
    }
    user.todayProgress = { pushups: 0, squats: 0, abs: 0 };
    user.dayCompletedToday = false;
    user.isRestDayToday = false;
    user.lastActiveDate = today;

    user.waterCount = 0;
    user.sleepHours = null;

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
    hasSeenIntro: false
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
    user.history.push({ date: getTodayDateString(), status: 'completed' });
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