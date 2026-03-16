const express = require('express');
const mysql = require('mysql2/promise');
const cors = require('cors');
const jwt = require('jsonwebtoken');
const { v4: uuidv4 } = require('uuid');
const fs = require('fs');
const path = require('path');

function loadEnvFile(filePath) {
  try {
    if (!fs.existsSync(filePath)) return;
    const raw = fs.readFileSync(filePath, 'utf8');
    for (const line of raw.split(/\r?\n/)) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith('#')) continue;
      const eq = trimmed.indexOf('=');
      if (eq === -1) continue;
      const key = trimmed.slice(0, eq).trim();
      let value = trimmed.slice(eq + 1).trim();
      if (!key) continue;
      if (
        (value.startsWith('"') && value.endsWith('"')) ||
        (value.startsWith("'") && value.endsWith("'"))
      ) {
        value = value.slice(1, -1);
      }
      if (process.env[key] === undefined) process.env[key] = value;
    }
  } catch {
    // ignore env file errors
  }
}

// Allow configuring DB/API locally without extra dependencies (reads backend/.env if present).
loadEnvFile(path.join(__dirname, '.env'));

const app = express();
const PORT = Number(process.env.API_PORT || process.env.PORT || 8081);

// Middleware
app.use(cors({
  origin: process.env.API_CORS_ORIGIN || true,
  credentials: true,
}));
app.use(express.json());

// MySQL Connection
const dbConfig = {
  host: process.env.MYSQL_HOST || 'localhost',
  user: process.env.MYSQL_USER || 'root',
  password: process.env.MYSQL_PASSWORD || '',
  database: process.env.MYSQL_DATABASE || 'kpt_student_portal',
  port: Number(process.env.MYSQL_PORT || 3306),
};

let pool;

async function initDB() {
  try {
    pool = mysql.createPool(dbConfig);
    console.log('✅ Connected to MySQL database');
    
    // Test connection
    const [rows] = await pool.execute('SELECT 1 as test');
    console.log('✅ Database test passed:', rows[0]);
  } catch (error) {
    console.error('❌ Database connection failed:', error.message);
    process.exit(1);
  }
}

// JWT Secret
const JWT_SECRET = process.env.JWT_SECRET || 'dev-secret-change-me';
const CLERK_SECRET_KEY = process.env.CLERK_SECRET_KEY || '';

// Helper functions
function generateJWT(userId, role) {
  return jwt.sign({ userId, role }, JWT_SECRET, { expiresIn: '24h' });
}

function mapAssessmentToExamType(assessment) {
  const value = String(assessment || '').toLowerCase();
  if (value.includes('assignment')) return 'assignment';
  if (value.includes('mid')) return 'midterm';
  if (value.includes('end') || value.includes('final')) return 'final';
  return 'internals';
}

function decodeJwtPayloadUnsafe(token) {
  try {
    const parts = String(token).split('.');
    if (parts.length !== 3) return null;
    const json = Buffer.from(parts[1].replace(/-/g, '+').replace(/_/g, '/'), 'base64').toString('utf8');
    return JSON.parse(json);
  } catch {
    return null;
  }
}

async function verifyClerkToken(token) {
  if (!token) return null;

  if (CLERK_SECRET_KEY) {
    const res = await fetch('https://api.clerk.com/v1/tokens/verify', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${CLERK_SECRET_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ token }),
    });

    if (!res.ok) return null;
    const data = await res.json().catch(() => null);
    return data?.sub || null;
  }

  // DEV fallback only: decode without signature verification.
  const payload = decodeJwtPayloadUnsafe(token);
  if (!payload) return null;
  if (payload.exp && typeof payload.exp === 'number' && payload.exp < Math.floor(Date.now() / 1000)) return null;
  return payload.sub || null;
}

async function ensureUserFromClerk(clerkUserId) {
  try {
    const [rows] = await pool.execute('SELECT id FROM users WHERE clerk_user_id = ? LIMIT 1', [clerkUserId]);
    if (rows.length > 0) return rows[0].id;

    const internalId = uuidv4();
    const email = `${clerkUserId}@clerk.local`;

    await pool.execute(
      'INSERT INTO users (id, email, password_hash, clerk_user_id) VALUES (?, ?, ?, ?)',
      [internalId, email, 'clerk', clerkUserId]
    );

    await pool.execute(
      'INSERT INTO profiles (id, name, email) VALUES (?, ?, ?)',
      [internalId, 'User', email]
    );

    // Default role for local dev. Change later in DB as needed.
    await pool.execute(
      'INSERT INTO user_roles (id, user_id, role) VALUES (?, ?, ?)',
      [uuidv4(), internalId, 'teacher']
    );

    await pool.execute(
      'INSERT INTO teachers (id, user_id, employee_id) VALUES (?, ?, ?)',
      [uuidv4(), internalId, 'EMP' + Math.floor(Math.random() * 10000)]
    );

    return internalId;
  } catch (error) {
    if (error && error.code === 'ER_BAD_FIELD_ERROR') {
      throw new Error('Database missing users.clerk_user_id. Run: ALTER TABLE users ADD COLUMN clerk_user_id VARCHAR(191) NULL UNIQUE;');
    }
    throw error;
  }
}

async function verifyJWT(req, res, next) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : '';

  if (!token) {
    return res.status(401).json({ error: 'No token provided' });
  }

  // 1) Try our HS256 JWT (legacy)
  try {
    const decoded = jwt.verify(token, JWT_SECRET);
    req.user = decoded;
    return next();
  } catch {
    // fall through to Clerk
  }

  // 2) Try Clerk JWT
  try {
    const clerkSub = await verifyClerkToken(token);
    if (!clerkSub) return res.status(401).json({ error: 'Invalid token' });

    const internalId = await ensureUserFromClerk(clerkSub);
    const user = await getUserById(internalId);

    req.user = { userId: internalId, role: user?.role || 'teacher', clerkSub };
    return next();
  } catch (error) {
    console.error('Auth error:', error);
    return res.status(401).json({ error: error?.message || 'Invalid token' });
  }
}

// Helper to get user from database
async function getUserById(userId) {
  const [userRows] = await pool.execute(
    'SELECT u.id, u.email, ur.role FROM users u JOIN user_roles ur ON u.id = ur.user_id WHERE u.id = ?',
    [userId]
  );
  return userRows[0];
}

// Routes
app.get('/api/health', (req, res) => {
  res.json({ ok: true });
});

// Authentication routes
app.post('/api/auth/login', async (req, res) => {
  try {
    const { email, password } = req.body;
    
    if (!email || !password) {
      return res.status(400).json({ error: 'Email and password required' });
    }
    
    // For testing with the subject owner
    if (email === 'test@teacher.com') {
      const userId = '8e66d351-fba0-4b75-8b18-d46be50bcdac'; // User ID that owns the subject
      
      // Check if user exists
      const [userRows] = await pool.execute(
        'SELECT id FROM users WHERE id = ?',
        [userId]
      );
      
      if (userRows.length === 0) {
        // Create user with specific ID
        await pool.execute(
          'INSERT INTO users (id, email, password_hash, clerk_user_id) VALUES (?, ?, ?, ?)',
          [userId, email, 'mock-password-hash', 'user_3AsY276SCfWZjXTHIz5iwydj94E']
        );
        
        // Create user role
        await pool.execute(
          'INSERT INTO user_roles (id, user_id, role) VALUES (?, ?, ?)',
          [uuidv4(), userId, 'teacher']
        );
      }
      
      // Create teacher record if not exists
      const [teacherRows] = await pool.execute(
        'SELECT id FROM teachers WHERE user_id = ?',
        [userId]
      );
      
      if (teacherRows.length === 0) {
        const teacherId = '3df08d42-09d7-4946-a0ca-9c874fd713f4'; // Teacher ID that owns the subject
        await pool.execute(
          'INSERT INTO teachers (id, user_id, department) VALUES (?, ?, ?)',
          [teacherId, userId, 'Computer Science']
        );
      }
      
      const token = jwt.sign({ userId }, JWT_SECRET, { expiresIn: '7d' });
      return res.json({ token, userId });
    }
    
    // For other emails, create new user
    const userId = uuidv4();
    
    // Check if user exists, if not create
    const [userRows] = await pool.execute(
      'SELECT id FROM users WHERE email = ?',
      [email]
    );
    
    let user;
    if (userRows.length === 0) {
      // Create user
      await pool.execute(
        'INSERT INTO users (id, email, password_hash) VALUES (?, ?, ?)',
        [userId, email, 'mock-password-hash']
      );
      
      // Create user role
      await pool.execute(
        'INSERT INTO user_roles (id, user_id, role) VALUES (?, ?, ?)',
        [uuidv4(), userId, 'teacher']
      );
      
      // Create teacher
      await pool.execute(
        'INSERT INTO teachers (id, user_id, employee_id) VALUES (?, ?, ?)',
        [uuidv4(), userId, 'EMP' + Math.floor(Math.random() * 10000)]
      );
      
      user = { id: userId, role: 'teacher' };
    } else {
      user = await getUserById(userRows[0].id);
    }
    
    const token = generateJWT(user.id, user.role);
    res.json({ success: true, token, user });
  } catch (error) {
    console.error('Login error:', error);
    res.status(500).json({ error: 'Login failed' });
  }
});

app.get('/api/auth/me', verifyJWT, async (req, res) => {
  try {
    const user = await getUserById(req.user.userId);
    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }
    res.json({ user });
  } catch (error) {
    console.error('Auth me error:', error);
    res.status(500).json({ error: 'Failed to get user info' });
  }
});

// Teacher Subjects Routes (with authentication)
app.get('/api/teacher/subjects', verifyJWT, async (req, res) => {
  try {
    // Get teacher record from user_id
    const [teacherRows] = await pool.execute(
      'SELECT id FROM teachers WHERE user_id = ?',
      [req.user.userId]
    );
    
    if (teacherRows.length === 0) {
      return res.status(404).json({ error: 'Teacher not found' });
    }
    
    const teacherId = teacherRows[0].id;
    
    // Get subjects for this teacher
    const [subjects] = await pool.execute(`
      SELECT s.*, 
             (SELECT COUNT(*) FROM enrollments e WHERE e.subject_id = s.id AND e.status = 'enrolled') as enrolledStudents
      FROM subjects s 
      WHERE s.teacher_id = ?
      ORDER BY s.created_at DESC
    `, [teacherId]);
    
    res.json({ subjects });
  } catch (error) {
    console.error('Error fetching subjects:', error);
    res.status(500).json({ error: 'Failed to fetch subjects' });
  }
});

app.post('/api/teacher/subjects', verifyJWT, async (req, res) => {
  try {
    const { code, name, description, credits = 3, semester = 1, max_students = 60 } = req.body;
    
    if (!code || !name) {
      return res.status(400).json({ error: 'Subject code and name are required' });
    }
    
    // Get teacher record
    const [teacherRows] = await pool.execute(
      'SELECT id FROM teachers WHERE user_id = ?',
      [req.user.userId]
    );
    
    if (teacherRows.length === 0) {
      return res.status(404).json({ error: 'Teacher not found' });
    }
    
    const teacherId = teacherRows[0].id;
    const subjectId = uuidv4();
    
    await pool.execute(`
      INSERT INTO subjects (id, code, name, description, credits, semester, teacher_id, max_students)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `, [subjectId, code, name, description || null, credits, semester, teacherId, max_students]);
    
    res.status(201).json({
      message: 'Subject created successfully',
      data: { id: subjectId, code, name, description, credits, semester, max_students }
    });
  } catch (error) {
    console.error('Error creating subject:', error);
    if (error.code === 'ER_DUP_ENTRY') {
      res.status(409).json({ error: 'Subject code already exists' });
    } else {
      res.status(500).json({ error: 'Failed to create subject' });
    }
  }
});

app.delete('/api/teacher/subjects/:id', verifyJWT, async (req, res) => {
  try {
    const subjectId = req.params.id;
    
    // Verify subject belongs to this teacher
    const [subjectRows] = await pool.execute(`
      SELECT s.id FROM subjects s
      JOIN teachers t ON s.teacher_id = t.id
      WHERE s.id = ? AND t.user_id = ?
    `, [subjectId, req.user.userId]);
    
    if (subjectRows.length === 0) {
      return res.status(404).json({ error: 'Subject not found or access denied' });
    }
    
    await pool.execute('DELETE FROM subjects WHERE id = ?', [subjectId]);
    
    res.json({ message: 'Subject deleted successfully' });
  } catch (error) {
    console.error('Error deleting subject:', error);
    res.status(500).json({ error: 'Failed to delete subject' });
  }
});

app.get('/api/teacher/subjects/:id/students', verifyJWT, async (req, res) => {
  try {
    const subjectId = req.params.id;

    const [teacherRows] = await pool.execute(
      'SELECT id FROM teachers WHERE user_id = ? LIMIT 1',
      [req.user.userId]
    );

    if (teacherRows.length === 0) {
      return res.status(404).json({ error: 'Teacher not found' });
    }

    const teacherId = teacherRows[0].id;

    const [subjectRows] = await pool.execute(
      'SELECT id FROM subjects WHERE id = ? AND teacher_id = ? LIMIT 1',
      [subjectId, teacherId]
    );

    if (subjectRows.length === 0) {
      return res.status(404).json({ error: 'Subject not found or access denied' });
    }

    const [rows] = await pool.execute(
      `
      SELECT
        st.id AS studentId,
        st.user_id AS userId,
        st.roll_number AS rollNumber,
        p.name AS name,
        p.email AS email
      FROM enrollments e
      JOIN students st ON st.id = e.student_id
      JOIN profiles p ON p.id = st.user_id
      WHERE e.subject_id = ? AND e.status = 'enrolled'
      ORDER BY st.roll_number ASC, p.name ASC
      `,
      [subjectId]
    );

    res.json({ students: rows || [] });
  } catch (error) {
    console.error('Error fetching enrolled students:', error);
    res.status(500).json({ error: 'Failed to fetch enrolled students' });
  }
});

app.post('/api/teacher/subjects/:id/bulk-enroll', verifyJWT, async (req, res) => {
  const subjectId = req.params.id;

  try {
    const enrollments = Array.isArray(req.body?.enrollments) ? req.body.enrollments : null;
    if (!enrollments || enrollments.length === 0) {
      return res.status(400).json({ error: 'enrollments is required' });
    }

    const [teacherRows] = await pool.execute(
      'SELECT id FROM teachers WHERE user_id = ? LIMIT 1',
      [req.user.userId]
    );

    if (teacherRows.length === 0) {
      return res.status(404).json({ error: 'Teacher not found' });
    }

    const teacherId = teacherRows[0].id;

    const [subjectRows] = await pool.execute(
      'SELECT id, code FROM subjects WHERE id = ? AND teacher_id = ? LIMIT 1',
      [subjectId, teacherId]
    );

    if (subjectRows.length === 0) {
      return res.status(404).json({ error: 'Subject not found or access denied' });
    }

    const subjectCode = subjectRows[0].code;

    const result = {
      success: 0,
      failed: 0,
      errors: [],
    };

    const nowYear = new Date().getFullYear();
    const normalizeEmail = (value) => String(value || '').trim().toLowerCase();
    const isValidEmail = (email) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
    const defaultNameFromEmail = (email) =>
      email
        .split('@')[0]
        .replace(/[._-]+/g, ' ')
        .trim()
        .replace(/\b\w/g, (c) => c.toUpperCase()) || 'Student';

    const generateRollNumber = () => {
      const base = Date.now().toString().slice(-6);
      const rand = Math.random().toString(36).slice(2, 6).toUpperCase();
      return `AUTO${base}${rand}`;
    };

    for (let i = 0; i < enrollments.length; i++) {
      const rowNum = i + 2; // header row + 1-based data rows
      const enrollment = enrollments[i] || {};
      const email = normalizeEmail(enrollment.studentEmail || enrollment.email);
      const status = (String(enrollment.status || 'enrolled').toLowerCase() || 'enrolled');
      const enrollmentDate = enrollment.enrollmentDate || null;

      if (!email || !isValidEmail(email)) {
        result.failed++;
        result.errors.push({
          row: rowNum,
          email: enrollment.studentEmail || '',
          subject: enrollment.subjectCode || subjectCode,
          error: `Invalid email: ${enrollment.studentEmail || ''}`,
        });
        continue;
      }

      if (!['enrolled', 'dropped', 'completed'].includes(status)) {
        result.failed++;
        result.errors.push({
          row: rowNum,
          email,
          subject: enrollment.subjectCode || subjectCode,
          error: `Invalid status: ${status}`,
        });
        continue;
      }

      try {
        // Find or create user by email
        let userId = null;
        const [userRows] = await pool.execute('SELECT id FROM users WHERE LOWER(email) = ? LIMIT 1', [email]);
        if (userRows.length > 0) {
          userId = userRows[0].id;
        } else {
          userId = uuidv4();
          const passwordHash = 'generated-' + Math.random().toString(36).slice(2);
          await pool.execute('INSERT INTO users (id, email, password_hash) VALUES (?, ?, ?)', [userId, email, passwordHash]);
        }

        // Ensure profile
        const [profileRows] = await pool.execute('SELECT id FROM profiles WHERE id = ? LIMIT 1', [userId]);
        if (profileRows.length === 0) {
          const name = String(enrollment.name || '').trim() || defaultNameFromEmail(email);
          const department = enrollment.department ? String(enrollment.department).trim() : 'General';
          await pool.execute(
            'INSERT INTO profiles (id, name, email, department) VALUES (?, ?, ?, ?)',
            [userId, name, email, department]
          );
        }

        // Ensure student role
        const [roleRows] = await pool.execute('SELECT role FROM user_roles WHERE user_id = ? LIMIT 1', [userId]);
        if (roleRows.length === 0) {
          await pool.execute('INSERT INTO user_roles (id, user_id, role) VALUES (?, ?, ?)', [uuidv4(), userId, 'student']);
        } else if (roleRows[0].role !== 'student') {
          // Do not auto-escalate roles; treat as failure for safety.
          result.failed++;
          result.errors.push({
            row: rowNum,
            email,
            subject: enrollment.subjectCode || subjectCode,
            error: `User role is '${roleRows[0].role}', not 'student'`,
          });
          continue;
        }

        // Ensure student record
        let studentId = null;
        const [studentRows] = await pool.execute('SELECT id FROM students WHERE user_id = ? LIMIT 1', [userId]);
        if (studentRows.length > 0) {
          studentId = studentRows[0].id;
        } else {
          studentId = uuidv4();
          const semester = Number.isFinite(Number(enrollment.semester)) ? Number(enrollment.semester) : 1;
          const rollNumber = String(enrollment.rollNumber || '').trim() || generateRollNumber();

          try {
            await pool.execute(
              'INSERT INTO students (id, user_id, roll_number, semester) VALUES (?, ?, ?, ?)',
              [studentId, userId, rollNumber, semester]
            );
          } catch (e) {
            if (e && e.code === 'ER_DUP_ENTRY') {
              // Roll number collision; retry once with a different roll number.
              const retryRoll = generateRollNumber();
              await pool.execute(
                'INSERT INTO students (id, user_id, roll_number, semester) VALUES (?, ?, ?, ?)',
                [studentId, userId, retryRoll, semester]
              );
            } else {
              throw e;
            }
          }
        }

        // Create enrollment
        const enrollmentId = uuidv4();
        const sql = enrollmentDate
          ? 'INSERT INTO enrollments (id, student_id, subject_id, enrollment_date, status) VALUES (?, ?, ?, ?, ?)'
          : 'INSERT INTO enrollments (id, student_id, subject_id, status) VALUES (?, ?, ?, ?)';
        const params = enrollmentDate
          ? [enrollmentId, studentId, subjectId, enrollmentDate, status]
          : [enrollmentId, studentId, subjectId, status];

        await pool.execute(sql, params);
        result.success++;
      } catch (e) {
        if (e && e.code === 'ER_DUP_ENTRY') {
          result.failed++;
          result.errors.push({
            row: rowNum,
            email,
            subject: enrollment.subjectCode || subjectCode,
            error: 'Student already enrolled in this subject',
          });
          continue;
        }

        result.failed++;
        result.errors.push({
          row: rowNum,
          email,
          subject: enrollment.subjectCode || subjectCode,
          error: e?.message || 'Bulk enrollment failed',
        });
      }
    }

    res.json(result);
  } catch (error) {
    console.error('Bulk enroll error:', error);
    res.status(500).json({ error: 'Bulk enrollment failed' });
  }
});

// Teacher dashboard helpers
app.get('/api/teacher/me', verifyJWT, async (req, res) => {
  try {
    const [rows] = await pool.execute(
      'SELECT name, email, department FROM profiles WHERE id = ? LIMIT 1',
      [req.user.userId]
    );

    if (rows.length === 0) {
      return res.status(404).json({ error: 'Profile not found' });
    }

    // Get teacher record
    const [teacherRows] = await pool.execute(
      'SELECT id FROM teachers WHERE user_id = ? LIMIT 1',
      [req.user.userId]
    );

    res.json({ 
      profile: rows[0],
      teacher: teacherRows.length > 0 ? { id: teacherRows[0].id } : null
    });
  } catch (error) {
    console.error('Teacher me error:', error);
    res.status(500).json({ error: 'Failed to fetch profile' });
  }
});

app.get('/api/teacher/dashboard', verifyJWT, async (req, res) => {
  try {
    // Get teacher record from user_id
    const [teacherRows] = await pool.execute(
      'SELECT id FROM teachers WHERE user_id = ? LIMIT 1',
      [req.user.userId]
    );

    if (teacherRows.length === 0) {
      return res.status(404).json({ error: 'Teacher not found' });
    }

    const teacherId = teacherRows[0].id;

    // Fetch all subjects for this teacher with enrolled counts
    const [subjects] = await pool.execute(`
      SELECT s.id, s.code, s.name, s.credits, s.semester,
             (SELECT COUNT(*) FROM enrollments e WHERE e.subject_id = s.id AND e.status = 'enrolled') as enrolledStudents
      FROM subjects s
      WHERE s.teacher_id = ?
      ORDER BY s.created_at DESC
    `, [teacherId]);

    const totalStudents = (subjects || []).reduce((sum, s) => sum + Number(s.enrolledStudents || 0), 0);

    // Recent announcements for teachers
    const [announcements] = await pool.execute(`
      SELECT id, title, content, published_at as created_at
      FROM announcements
      WHERE (target_audience = 'teacher' OR target_audience = 'all' OR target_audience IS NULL)
      ORDER BY published_at DESC
      LIMIT 5
    `);

    res.json({
      data: {
        subjects: subjects || [],
        totalStudents,
        totalSubjects: (subjects || []).length,
        announcements: announcements || [],
      },
    });
  } catch (error) {
    console.error('Teacher dashboard error:', error);
    res.status(500).json({ error: 'Failed to fetch dashboard data' });
  }
});

// Teacher announcement endpoints
app.get('/api/teacher/announcements', verifyJWT, async (req, res) => {
  try {
    const [teacherRows] = await pool.execute(
      'SELECT id FROM teachers WHERE user_id = ? LIMIT 1',
      [req.user.userId]
    );

    if (teacherRows.length === 0) {
      return res.status(404).json({ error: 'Teacher not found' });
    }

    const teacherId = teacherRows[0].id;

    // Get teacher's announcements and global announcements
    const [announcements] = await pool.execute(`
      SELECT id, title, content, target_audience, published_at as created_at
      FROM announcements
      WHERE author_id = ? OR target_audience IN ('all', 'teacher')
      ORDER BY published_at DESC
      LIMIT 50
    `, [teacherId]);

    res.json({ announcements: announcements || [] });
  } catch (error) {
    console.error('Get announcements error:', error);
    res.status(500).json({ error: 'Failed to fetch announcements' });
  }
});

app.post('/api/teacher/announcements', verifyJWT, async (req, res) => {
  try {
    const { title, content, target_audience } = req.body;

    if (!title || !content) {
      return res.status(400).json({ error: 'Title and content are required' });
    }

    const [teacherRows] = await pool.execute(
      'SELECT id FROM teachers WHERE user_id = ? LIMIT 1',
      [req.user.userId]
    );

    if (teacherRows.length === 0) {
      return res.status(404).json({ error: 'Teacher not found' });
    }

    const teacherId = teacherRows[0].id;
    const announcementId = uuidv4();

    await pool.execute(`
      INSERT INTO announcements (id, title, content, author_id, target_audience, published_at)
      VALUES (?, ?, ?, ?, ?, NOW())
    `, [announcementId, title, content, teacherId, target_audience || 'all']);

    res.json({ success: true, id: announcementId });
  } catch (error) {
    console.error('Create announcement error:', error);
    res.status(500).json({ error: 'Failed to create announcement' });
  }
});

app.delete('/api/teacher/announcements/:id', verifyJWT, async (req, res) => {
  try {
    const { id } = req.params;

    const [teacherRows] = await pool.execute(
      'SELECT id FROM teachers WHERE user_id = ? LIMIT 1',
      [req.user.userId]
    );

    if (teacherRows.length === 0) {
      return res.status(404).json({ error: 'Teacher not found' });
    }

    const teacherId = teacherRows[0].id;

    // Delete only if the announcement belongs to this teacher
    const [result] = await pool.execute(
      'DELETE FROM announcements WHERE id = ? AND author_id = ?',
      [id, teacherId]
    );

    if (result.affectedRows === 0) {
      return res.status(404).json({ error: 'Announcement not found or not authorized' });
    }

    res.json({ success: true });
  } catch (error) {
    console.error('Delete announcement error:', error);
    res.status(500).json({ error: 'Failed to delete announcement' });
  }
});

// Teacher marks endpoints
app.get('/api/teacher/subjects/:id/marks', verifyJWT, async (req, res) => {
  try {
    const { id: subjectId } = req.params;
    const { assessment } = req.query;

    const [teacherRows] = await pool.execute(
      'SELECT id FROM teachers WHERE user_id = ? LIMIT 1',
      [req.user.userId]
    );

    if (teacherRows.length === 0) {
      return res.status(404).json({ error: 'Teacher not found' });
    }

    const teacherId = teacherRows[0].id;

    // Verify subject belongs to teacher
    const [subjectRows] = await pool.execute(
      'SELECT id FROM subjects WHERE id = ? AND teacher_id = ? LIMIT 1',
      [subjectId, teacherId]
    );

    if (subjectRows.length === 0) {
      return res.status(404).json({ error: 'Subject not found or access denied' });
    }

    let query = `
      SELECT m.id, m.student_id, m.subject_id, m.exam_type as assessment, 
             m.marks_obtained AS obtained_marks, m.total_marks AS max_marks, m.created_at,
             s.roll_number, p.name as student_name, p.email
      FROM marks m
      JOIN students s ON m.student_id = s.id
      JOIN profiles p ON s.user_id = p.id
      WHERE m.subject_id = ?
    `;
    const params = [subjectId];

    if (assessment) {
      query += ' AND m.exam_type = ?';
      params.push(mapAssessmentToExamType(assessment));
    }

    query += ' ORDER BY s.roll_number';

    const [marks] = await pool.execute(query, params);
    res.json({ marks: marks || [] });
  } catch (error) {
    console.error('Get marks error:', error);
    res.status(500).json({ error: 'Failed to fetch marks' });
  }
});

app.post('/api/teacher/marks', verifyJWT, async (req, res) => {
  try {
    const { marks: marksData } = req.body;

    if (!Array.isArray(marksData) || marksData.length === 0) {
      return res.status(400).json({ error: 'Marks data is required' });
    }

    const [teacherRows] = await pool.execute(
      'SELECT id FROM teachers WHERE user_id = ? LIMIT 1',
      [req.user.userId]
    );

    if (teacherRows.length === 0) {
      return res.status(404).json({ error: 'Teacher not found' });
    }

    const validationErrors = [];
    for (const mark of marksData) {
      if (!mark?.studentId || !mark?.subjectId) {
        validationErrors.push('Each mark entry must include studentId and subjectId');
        continue;
      }

      const [authorizedRows] = await pool.execute(
        `
        SELECT s.id AS subject_id, e.student_id
        FROM subjects s
        JOIN teachers t ON t.id = s.teacher_id
        LEFT JOIN enrollments e
          ON e.subject_id = s.id
         AND e.student_id = ?
         AND e.status = 'enrolled'
        WHERE s.id = ? AND t.user_id = ?
        LIMIT 1
        `,
        [mark.studentId, mark.subjectId, req.user.userId]
      );

      if (authorizedRows.length === 0) {
        validationErrors.push(`Subject ${mark.subjectId} not found or access denied`);
        continue;
      }

      if (!authorizedRows[0].student_id) {
        validationErrors.push(`Student ${mark.studentId} is not enrolled in subject ${mark.subjectId}`);
      }
    }

    if (validationErrors.length > 0) {
      return res.status(400).json({ error: validationErrors[0] });
    }

    const results = [];
    for (const mark of marksData) {
      const markId = uuidv4();

      try {
        const examType = mark.examType || mapAssessmentToExamType(mark.assessment);
        const totalMarks = Number(mark.maxMarks);
        const obtainedMarks = Number(mark.obtainedMarks);

        if (!Number.isFinite(totalMarks) || totalMarks <= 0) {
          throw new Error('maxMarks must be greater than 0');
        }

        if (!Number.isFinite(obtainedMarks) || obtainedMarks < 0 || obtainedMarks > totalMarks) {
          throw new Error('obtainedMarks must be between 0 and maxMarks');
        }

        const percentage = Number(((obtainedMarks / totalMarks) * 100).toFixed(2));

        await pool.execute(
          `
          INSERT INTO marks (id, student_id, subject_id, exam_type, marks_obtained, total_marks, percentage)
          VALUES (?, ?, ?, ?, ?, ?, ?)
          ON DUPLICATE KEY UPDATE
            marks_obtained = VALUES(marks_obtained),
            total_marks = VALUES(total_marks),
            percentage = VALUES(percentage),
            updated_at = CURRENT_TIMESTAMP
          `,
          [markId, mark.studentId, mark.subjectId, examType, obtainedMarks, totalMarks, percentage]
        );

        results.push({ success: true, studentId: mark.studentId });
      } catch (error) {
        console.error('Error saving mark for student', mark.studentId, error);
        results.push({
          success: false,
          studentId: mark.studentId,
          error: error instanceof Error ? error.message : 'Failed to save mark',
        });
      }
    }

    const failedResults = results.filter((result) => !result.success);
    if (failedResults.length > 0) {
      return res.status(400).json({
        error: failedResults[0].error || 'Failed to save one or more marks',
        results,
      });
    }

    res.json({ results });
  } catch (error) {
    console.error('Save marks error:', error);
    res.status(500).json({ error: 'Failed to save marks' });
  }
});

// Start server
async function startServer() {
  await initDB();

  const server = app.listen(PORT, () => {
    console.log(`🚀 Node.js API server running on http://localhost:${PORT}`);
    console.log(`📡 API endpoints available at http://localhost:${PORT}/api`);
  });

  server.on('error', (error) => {
    if (error.code === 'EADDRINUSE') {
      console.error(`❌ Port ${PORT} is already in use. Stop the existing process on that port or change API_PORT in backend/.env.`);
      return process.exit(1);
    }

    console.error('❌ Failed to start server:', error);
    process.exit(1);
  });
}

startServer().catch(console.error);
