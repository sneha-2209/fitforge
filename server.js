const express = require('express');
const path = require('path');
const cors = require('cors');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const db = require('./db');

const app = express();
const PORT = process.env.PORT || 3000;
const JWT_SECRET = process.env.JWT_SECRET || 'fitforge-secret-key';
const AUTH_EXPIRE = '7d';

app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

function runQuery(sql, params = []) {
  return new Promise((resolve, reject) => {
    db.run(sql, params, function (err) {
      if (err) return reject(err);
      resolve(this);
    });
  });
}

function getQuery(sql, params = []) {
  return new Promise((resolve, reject) => {
    db.get(sql, params, (err, row) => {
      if (err) return reject(err);
      resolve(row);
    });
  });
}

function allQuery(sql, params = []) {
  return new Promise((resolve, reject) => {
    db.all(sql, params, (err, rows) => {
      if (err) return reject(err);
      resolve(rows);
    });
  });
}

async function createTables() {
  await runQuery(`CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    username TEXT UNIQUE,
    email TEXT UNIQUE,
    phone TEXT,
    password TEXT,
    goal TEXT,
    diet_preference TEXT,
    allergens TEXT,
    is_admin INTEGER DEFAULT 0,
    created_at TEXT DEFAULT CURRENT_TIMESTAMP
  )`);

  await runQuery(`CREATE TABLE IF NOT EXISTS otps (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    email TEXT,
    code TEXT,
    expires_at INTEGER,
    verified INTEGER DEFAULT 0,
    created_at TEXT DEFAULT CURRENT_TIMESTAMP
  )`);

  await runQuery(`CREATE TABLE IF NOT EXISTS workouts (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    title TEXT,
    description TEXT,
    muscle_group TEXT,
    level TEXT,
    equipment TEXT,
    video_url TEXT,
    instructions TEXT,
    created_at TEXT DEFAULT CURRENT_TIMESTAMP
  )`);

  await runQuery(`CREATE TABLE IF NOT EXISTS diets (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT,
    type TEXT,
    calories INTEGER,
    allergens TEXT,
    meals TEXT,
    notes TEXT,
    created_at TEXT DEFAULT CURRENT_TIMESTAMP
  )`);

  await runQuery(`CREATE TABLE IF NOT EXISTS blogs (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER,
    title TEXT,
    content TEXT,
    category TEXT,
    created_at TEXT DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY(user_id) REFERENCES users(id)
  )`);

  await runQuery(`CREATE TABLE IF NOT EXISTS progress_logs (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER,
    date TEXT,
    weight REAL,
    notes TEXT,
    workout_id INTEGER,
    calories_burned INTEGER,
    created_at TEXT DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY(user_id) REFERENCES users(id),
    FOREIGN KEY(workout_id) REFERENCES workouts(id)
  )`);

  await runQuery(`CREATE TABLE IF NOT EXISTS workout_logs (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER,
    workout_id INTEGER,
    sets INTEGER,
    reps INTEGER,
    duration TEXT,
    notes TEXT,
    logged_at TEXT DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY(user_id) REFERENCES users(id),
    FOREIGN KEY(workout_id) REFERENCES workouts(id)
  )`);
}

async function seedData() {
  const admin = await getQuery('SELECT id FROM users WHERE email = ?', ['admin@fitforge.com']);
  if (!admin) {
    const passwordHash = bcrypt.hashSync('Admin@123', 10);
    await runQuery(
      'INSERT INTO users (username, email, phone, password, goal, diet_preference, allergens, is_admin) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
      ['fitforge_admin', 'admin@fitforge.com', '0000000000', passwordHash, 'build strength', 'mixed', 'none', 1]
    );
  }

  const workoutCount = await getQuery('SELECT COUNT(*) AS count FROM workouts');
  if (workoutCount.count === 0) {
    const workouts = [
      ['Push-Up Flow', 'Chest-focused bodyweight workout', 'chest', 'beginner', 'bodyweight', 'https://www.youtube.com/embed/_l3ySVKYVJ8', '3 sets of 10-15 push-ups, rest 60 seconds between rounds.'],
      ['Dumbbell Row', 'Build upper back strength', 'back', 'intermediate', 'dumbbell', 'https://www.youtube.com/embed/pYcpY20QaE8', '4 sets of 10-12 reps each side. Keep core tight.'],
      ['Squat Circuit', 'Leg power and endurance', 'legs', 'beginner', 'bodyweight', 'https://www.youtube.com/embed/aclHkVaku9U', '3 rounds of 15 bodyweight squats, 12 lunges, 20 calf raises.'],
      ['Plank Progression', 'Core activation and stability', 'core', 'beginner', 'bodyweight', 'https://www.youtube.com/embed/pSHjTRCQxIw', 'Hold plank for 30-60 seconds. Repeat 4 times with short rest.'],
      ['Shoulder Burn', 'Deltoid strengthening', 'shoulders', 'advanced', 'dumbbell', 'https://www.youtube.com/embed/qEwKCR5JCog', '4 sets of overhead presses, lateral raises, and front raises.'],
      ['Glute Bridge', 'Posterior chain activation', 'glutes', 'intermediate', 'bodyweight', 'https://www.youtube.com/embed/m2uT1_QBrs4', '3 sets of 12-15 reps. Pause at top for 2 seconds.']
    ];

    for (const w of workouts) {
      await runQuery(
        'INSERT INTO workouts (title, description, muscle_group, level, equipment, video_url, instructions) VALUES (?, ?, ?, ?, ?, ?, ?)',
        w
      );
    }
  }

  const dietCount = await getQuery('SELECT COUNT(*) AS count FROM diets');
  if (dietCount.count === 0) {
    const diets = [
      ['Green Fuel Bowl', 'veg', 520, 'nuts', 'Quinoa, roasted veggies, chickpeas, tahini dressing', 'Balanced protein and fiber for active days.'],
      ['Chicken Power Plate', 'non-veg', 650, 'gluten', 'Grilled chicken, brown rice, steamed broccoli, avocado', 'High protein meal for muscle recovery.'],
      ['Mixed Energy Plan', 'mixed', 600, 'dairy', 'Egg scramble, mixed greens, salmon salad, fruit bowl', 'Suitable for balanced goals with lean protein and healthy fats.']
    ];

    for (const d of diets) {
      await runQuery(
        'INSERT INTO diets (name, type, calories, allergens, meals, notes) VALUES (?, ?, ?, ?, ?, ?)',
        d
      );
    }
  }

  const blogCount = await getQuery('SELECT COUNT(*) AS count FROM blogs');
  if (blogCount.count === 0) {
    const author = await getQuery('SELECT id FROM users WHERE email = ?', ['admin@fitforge.com']);
    const blogs = [
      ['How to Start Home Workouts', 'Simple preparation, progressive overload, and consistency will help you stay on track. Use downtime effectively and keep your form strong.', 'workout'],
      ['Nutrition for Recovery', 'After hard sessions, prioritize protein, hydration, and sleep. A balanced plate supports muscle repair and energy levels.', 'nutrition'],
      ['Hydration and Sleep', 'Water intake and quality rest are the foundation of any fitness journey. Track habits to stay accountable.', 'wellness']
    ];

    for (const b of blogs) {
      await runQuery(
        'INSERT INTO blogs (user_id, title, content, category) VALUES (?, ?, ?, ?)',
        [author.id, b[0], b[1], b[2]]
      );
    }
  }
}

function generateToken(user) {
  return jwt.sign({ id: user.id, email: user.email, isAdmin: user.is_admin }, JWT_SECRET, {
    expiresIn: AUTH_EXPIRE,
  });
}

function authenticateToken(req, res, next) {
  const auth = req.headers.authorization || req.headers['x-access-token'];
  const token = auth && auth.split(' ')[1] ? auth.split(' ')[1] : auth;
  if (!token) return res.status(401).json({ error: 'Authorization token missing' });

  jwt.verify(token, JWT_SECRET, (err, user) => {
    if (err) return res.status(403).json({ error: 'Invalid or expired token' });
    req.user = user;
    next();
  });
}

function requireAdmin(req, res, next) {
  if (!req.user?.isAdmin) return res.status(403).json({ error: 'Admin privileges required' });
  next();
}

app.post('/api/auth/signup', async (req, res) => {
  try {
    const { username, email, phone, password, goal, diet_preference, allergens } = req.body;
    if (!username || !email || !phone || !password) {
      return res.status(400).json({ error: 'Missing required fields' });
    }
    const existing = await getQuery('SELECT id FROM users WHERE email = ? OR username = ?', [email, username]);
    if (existing) {
      return res.status(400).json({ error: 'User already exists' });
    }

    const hashedPassword = bcrypt.hashSync(password, 10);
    const result = await runQuery(
      'INSERT INTO users (username, email, phone, password, goal, diet_preference, allergens) VALUES (?, ?, ?, ?, ?, ?, ?)',
      [username, email, phone, hashedPassword, goal || 'maintain weight', diet_preference || 'mixed', allergens || 'none']
    );
    const user = { id: result.lastID, username, email, phone, goal, diet_preference, allergens, is_admin: 0 };
    res.json({ message: 'Account created', user, token: generateToken(user) });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Signup failed' });
  }
});

app.post('/api/auth/login', async (req, res) => {
  try {
    const { identifier, password } = req.body;
    if (!identifier || !password) return res.status(400).json({ error: 'Missing login credentials' });

    const user = await getQuery('SELECT * FROM users WHERE email = ? OR username = ?', [identifier, identifier]);
    if (!user || !bcrypt.compareSync(password, user.password)) {
      return res.status(401).json({ error: 'Invalid credentials' });
    }
    const token = generateToken(user);
    res.json({ message: 'Login successful', user: { id: user.id, username: user.username, email: user.email, goal: user.goal, diet_preference: user.diet_preference, allergens: user.allergens, is_admin: user.is_admin }, token });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Login failed' });
  }
});

app.post('/api/auth/forgot-otp', async (req, res) => {
  try {
    const { email } = req.body;
    if (!email) return res.status(400).json({ error: 'Email is required' });

    const user = await getQuery('SELECT id FROM users WHERE email = ?', [email]);
    if (!user) return res.status(404).json({ error: 'No account found for that email' });

    const code = Math.floor(100000 + Math.random() * 900000).toString();
    const expiresAt = Date.now() + 1000 * 60 * 10;
    await runQuery('INSERT INTO otps (email, code, expires_at) VALUES (?, ?, ?)', [email, code, expiresAt]);
    console.log(`FITFORGE OTP for ${email}: ${code}`);
    res.json({ message: 'OTP generated. Check the server log for the code in this demo.' });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Unable to generate OTP' });
  }
});

app.post('/api/auth/verify-otp', async (req, res) => {
  try {
    const { email, code } = req.body;
    const record = await getQuery('SELECT * FROM otps WHERE email = ? AND code = ? AND verified = 0 ORDER BY created_at DESC LIMIT 1', [email, code]);
    if (!record || record.expires_at < Date.now()) {
      return res.status(400).json({ error: 'OTP invalid or expired' });
    }
    await runQuery('UPDATE otps SET verified = 1 WHERE id = ?', [record.id]);
    res.json({ message: 'OTP verified successfully' });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'OTP verification failed' });
  }
});

app.post('/api/auth/reset-password', async (req, res) => {
  try {
    const { email, code, newPassword } = req.body;
    if (!email || !code || !newPassword) {
      return res.status(400).json({ error: 'Missing reset password fields' });
    }
    const record = await getQuery('SELECT * FROM otps WHERE email = ? AND code = ? AND verified = 1 ORDER BY created_at DESC LIMIT 1', [email, code]);
    if (!record) return res.status(400).json({ error: 'OTP not verified' });

    const hashedPassword = bcrypt.hashSync(newPassword, 10);
    await runQuery('UPDATE users SET password = ? WHERE email = ?', [hashedPassword, email]);
    res.json({ message: 'Password reset successfully' });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Unable to reset password' });
  }
});

app.get('/api/user/profile', authenticateToken, async (req, res) => {
  try {
    const user = await getQuery('SELECT id, username, email, phone, goal, diet_preference, allergens, is_admin FROM users WHERE id = ?', [req.user.id]);
    if (!user) return res.status(404).json({ error: 'User not found' });
    res.json({ user });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Unable to fetch profile' });
  }
});

app.put('/api/user/profile', authenticateToken, async (req, res) => {
  try {
    const { username, phone, goal, diet_preference, allergens } = req.body;
    await runQuery(
      'UPDATE users SET username = ?, phone = ?, goal = ?, diet_preference = ?, allergens = ? WHERE id = ?',
      [username, phone, goal, diet_preference, allergens, req.user.id]
    );
    const user = await getQuery('SELECT id, username, email, phone, goal, diet_preference, allergens, is_admin FROM users WHERE id = ?', [req.user.id]);
    res.json({ message: 'Profile updated', user });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Unable to update profile' });
  }
});

app.get('/api/user/dashboard', authenticateToken, async (req, res) => {
  try {
    const workoutCount = await getQuery('SELECT COUNT(*) AS count FROM workout_logs WHERE user_id = ?', [req.user.id]);
    const progressCount = await getQuery('SELECT COUNT(*) AS count FROM progress_logs WHERE user_id = ?', [req.user.id]);
    const blogsCount = await getQuery('SELECT COUNT(*) AS count FROM blogs WHERE user_id = ?', [req.user.id]);
    const latestProgress = await allQuery('SELECT date, weight, calories_burned FROM progress_logs WHERE user_id = ? ORDER BY date DESC LIMIT 7', [req.user.id]);
    res.json({ summary: { workoutCount: workoutCount.count, progressCount: progressCount.count, blogsCount: blogsCount.count, recentProgress: latestProgress } });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Unable to load dashboard' });
  }
});

app.get('/api/workouts', authenticateToken, async (req, res) => {
  try {
    const { muscle_group, level } = req.query;
    const conditions = [];
    const params = [];
    if (muscle_group) {
      conditions.push('muscle_group = ?');
      params.push(muscle_group);
    }
    if (level) {
      conditions.push('level = ?');
      params.push(level);
    }
    const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
    const workouts = await allQuery(`SELECT * FROM workouts ${where} ORDER BY level, muscle_group` , params);
    res.json({ workouts });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Unable to fetch workouts' });
  }
});

app.get('/api/diets', authenticateToken, async (req, res) => {
  try {
    const { type, allergen } = req.query;
    const conditions = [];
    const params = [];
    if (type) {
      conditions.push('type = ?');
      params.push(type);
    }
    if (allergen) {
      conditions.push('allergens NOT LIKE ?');
      params.push(`%${allergen}%`);
    }
    const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
    const diets = await allQuery(`SELECT * FROM diets ${where} ORDER BY calories ASC`, params);
    res.json({ diets });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Unable to fetch diets' });
  }
});

app.post('/api/progress/log', authenticateToken, async (req, res) => {
  try {
    const { date, weight, notes, workout_id, calories_burned } = req.body;
    await runQuery(
      'INSERT INTO progress_logs (user_id, date, weight, notes, workout_id, calories_burned) VALUES (?, ?, ?, ?, ?, ?)',
      [req.user.id, date || new Date().toISOString().slice(0, 10), weight, notes, workout_id || null, calories_burned || 0]
    );
    res.json({ message: 'Progress log saved' });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Unable to save progress log' });
  }
});

app.get('/api/progress/logs', authenticateToken, async (req, res) => {
  try {
    const logs = await allQuery('SELECT pl.*, w.title AS workout_name FROM progress_logs pl LEFT JOIN workouts w ON pl.workout_id = w.id WHERE pl.user_id = ? ORDER BY pl.date DESC', [req.user.id]);
    res.json({ logs });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Unable to load progress logs' });
  }
});

app.post('/api/blogs', authenticateToken, async (req, res) => {
  try {
    const { title, content, category } = req.body;
    if (!title || !content) return res.status(400).json({ error: 'Title and content are required' });
    await runQuery('INSERT INTO blogs (user_id, title, content, category) VALUES (?, ?, ?, ?)', [req.user.id, title, content, category || 'general']);
    res.json({ message: 'Blog posted successfully' });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Unable to create blog' });
  }
});

app.get('/api/blogs', authenticateToken, async (req, res) => {
  try {
    const blogs = await allQuery('SELECT b.id, b.title, b.content, b.category, b.created_at, u.username AS author FROM blogs b LEFT JOIN users u ON b.user_id = u.id ORDER BY b.created_at DESC');
    res.json({ blogs });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Unable to fetch blogs' });
  }
});

app.put('/api/blogs/:id', authenticateToken, async (req, res) => {
  try {
    const { id } = req.params;
    const { title, content, category } = req.body;
    const blog = await getQuery('SELECT user_id FROM blogs WHERE id = ?', [id]);
    if (!blog) return res.status(404).json({ error: 'Blog not found' });
    if (blog.user_id !== req.user.id && !req.user.isAdmin) {
      return res.status(403).json({ error: 'Permission denied' });
    }
    await runQuery('UPDATE blogs SET title = ?, content = ?, category = ? WHERE id = ?', [title, content, category || 'general', id]);
    res.json({ message: 'Blog updated' });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Unable to update blog' });
  }
});

app.delete('/api/blogs/:id', authenticateToken, async (req, res) => {
  try {
    const { id } = req.params;
    const blog = await getQuery('SELECT user_id FROM blogs WHERE id = ?', [id]);
    if (!blog) return res.status(404).json({ error: 'Blog not found' });
    if (blog.user_id !== req.user.id && !req.user.isAdmin) {
      return res.status(403).json({ error: 'Permission denied' });
    }
    await runQuery('DELETE FROM blogs WHERE id = ?', [id]);
    res.json({ message: 'Blog deleted' });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Unable to delete blog' });
  }
});

app.get('/api/health/bmi', authenticateToken, (req, res) => {
  const { height_cm, weight_kg } = req.query;
  const height = Number(height_cm) / 100;
  const weight = Number(weight_kg);
  if (!height || !weight) {
    return res.status(400).json({ error: 'Height and weight are required' });
  }
  const bmi = weight / (height * height);
  let category = 'Normal';
  let suggestion = 'Maintain your current plan and stay consistent.';
  if (bmi < 18.5) {
    category = 'Underweight';
    suggestion = 'Add lean calories and strength training to gain healthy weight.';
  } else if (bmi < 24.9) {
    category = 'Normal';
    suggestion = 'Keep balanced nutrition and stay active.';
  } else if (bmi < 29.9) {
    category = 'Overweight';
    suggestion = 'Reduce calories slightly and increase cardio for gradual fat loss.';
  } else {
    category = 'Obese';
    suggestion = 'Focus on portion control, nutrient-dense foods, and consistent activity.';
  }
  res.json({ bmi: Number(bmi.toFixed(1)), category, suggestion });
});

app.get('/api/health/calorie', authenticateToken, (req, res) => {
  const { age, weight_kg, height_cm, gender, activity_level, goal } = req.query;
  const ageNum = Number(age);
  const weight = Number(weight_kg);
  const height = Number(height_cm);
  if (!ageNum || !weight || !height || !gender) {
    return res.status(400).json({ error: 'Age, weight, height, and gender are required' });
  }
  const isMale = gender.toLowerCase() === 'male';
  const bmr = isMale
    ? 10 * weight + 6.25 * height - 5 * ageNum + 5
    : 10 * weight + 6.25 * height - 5 * ageNum - 161;
  const activityMap = {
    sedentary: 1.2,
    light: 1.375,
    moderate: 1.55,
    active: 1.725,
    very_active: 1.9,
  };
  const factor = activityMap[activity_level] || 1.375;
  let maintenance = bmr * factor;
  if (goal === 'lose') maintenance -= 300;
  if (goal === 'gain') maintenance += 300;
  const protein = Math.round((weight * 2.2) * 0.8);
  const fat = Math.round((maintenance * 0.25) / 9);
  const carbs = Math.round((maintenance - protein * 4 - fat * 9) / 4);
  res.json({ calories: Math.round(maintenance), macros: { protein, carbs, fat } });
});

app.get('/api/health/water', authenticateToken, (req, res) => {
  const { weight_kg, activity_level } = req.query;
  const weight = Number(weight_kg);
  if (!weight) return res.status(400).json({ error: 'Weight is required' });
  const activityFactor = req.query.activity_level === 'high' ? 0.5 : 0.3;
  const liters = Number((weight * 0.033 + activityFactor).toFixed(2));
  res.json({ water_liters: liters, recommendation: 'Drink water consistently throughout the day and around workouts.' });
});

app.get('/api/admin/users', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const users = await allQuery('SELECT id, username, email, phone, goal, diet_preference, allergens, is_admin, created_at FROM users ORDER BY created_at DESC');
    res.json({ users });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Unable to load users' });
  }
});

app.get('/api/admin/workouts', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const workouts = await allQuery('SELECT * FROM workouts ORDER BY muscle_group, level');
    res.json({ workouts });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Unable to load workouts' });
  }
});

app.get('/api/admin/diets', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const diets = await allQuery('SELECT * FROM diets ORDER BY type, calories');
    res.json({ diets });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Unable to load diets' });
  }
});

app.get('/api/admin/blogs', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const blogs = await allQuery('SELECT b.id, b.title, b.category, b.content, b.created_at, u.username AS author FROM blogs b LEFT JOIN users u ON b.user_id = u.id ORDER BY b.created_at DESC');
    res.json({ blogs });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Unable to load blogs' });
  }
});

app.get('/api/admin/progress', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const logs = await allQuery('SELECT pl.*, u.username AS user_name, w.title AS workout_name FROM progress_logs pl LEFT JOIN users u ON pl.user_id = u.id LEFT JOIN workouts w ON pl.workout_id = w.id ORDER BY pl.date DESC');
    res.json({ logs });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Unable to load progress logs' });
  }
});

app.delete('/api/admin/users/:id', authenticateToken, requireAdmin, async (req, res) => {
  try {
    await runQuery('DELETE FROM users WHERE id = ?', [req.params.id]);
    res.json({ message: 'User deleted' });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Unable to delete user' });
  }
});

app.delete('/api/admin/workouts/:id', authenticateToken, requireAdmin, async (req, res) => {
  try {
    await runQuery('DELETE FROM workouts WHERE id = ?', [req.params.id]);
    res.json({ message: 'Workout deleted' });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Unable to delete workout' });
  }
});

app.delete('/api/admin/diets/:id', authenticateToken, requireAdmin, async (req, res) => {
  try {
    await runQuery('DELETE FROM diets WHERE id = ?', [req.params.id]);
    res.json({ message: 'Diet deleted' });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Unable to delete diet' });
  }
});

app.delete('/api/admin/blogs/:id', authenticateToken, requireAdmin, async (req, res) => {
  try {
    await runQuery('DELETE FROM blogs WHERE id = ?', [req.params.id]);
    res.json({ message: 'Blog deleted' });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Unable to delete blog' });
  }
});

app.delete('/api/admin/progress/:id', authenticateToken, requireAdmin, async (req, res) => {
  try {
    await runQuery('DELETE FROM progress_logs WHERE id = ?', [req.params.id]);
    res.json({ message: 'Progress log deleted' });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Unable to delete progress log' });
  }
});

app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

(async () => {
  try {
    await createTables();
    await seedData();
    const server = app.listen(PORT, () => {
      console.log(`FITFORGE server running at http://localhost:${PORT}`);
    });

    server.on('error', (error) => {
      if (error.code === 'EADDRINUSE') {
        console.error(`Port ${PORT} is already in use. Use a different PORT or stop the process using it.`);
        process.exit(1);
      }
      console.error('Server error', error);
    });
  } catch (error) {
    console.error('Startup error', error);
  }
})();
