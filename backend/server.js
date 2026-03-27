const express = require('express');
const mysql = require('mysql2/promise');
const cors = require('cors');
const { v4: uuidv4 } = require('uuid');
const fs = require('fs');
const path = require('path');
const { 
  setupLoginEndpoint, 
  setupChangePasswordEndpoint, 
  setupCreateStudentEndpoint, 
  verifyJWT 
} = require('./auth-endpoints');

// Load environment variables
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
      if (value.startsWith('"') && value.endsWith('"')) value = value.slice(1, -1);
      process.env[key] = value;
    }
  } catch (e) {
    console.error('Failed to load .env file:', e);
  }
}

loadEnvFile(path.join(__dirname, '.env'));

const app = express();
const PORT = process.env.PORT || 8081;

// Middleware
app.use(cors());
app.use(express.json({ limit: '10mb' }));

// Database connection
let pool;
async function initDB() {
  try {
    pool = mysql.createPool({
      host: process.env.MYSQL_HOST || 'localhost',
      port: process.env.MYSQL_PORT || 3306,
      user: process.env.MYSQL_USER || 'root',
      password: process.env.MYSQL_PASSWORD || '',
      database: process.env.MYSQL_DATABASE || 'kpt_student_management',
      waitForConnections: true,
      connectionLimit: 10,
    });

    console.log('✅ Connected to MySQL database');
    
    // Test database connection
    const [test] = await pool.execute('SELECT 1 as test');
    console.log('✅ Database test passed:', test[0]);
    
  } catch (error) {
    console.error('❌ Database connection failed:', error);
    process.exit(1);
  }
}

// Helper function to get user by ID
async function getUserById(userId) {
  const [rows] = await pool.execute(
    'SELECT u.id, u.email, ur.role FROM users u JOIN user_roles ur ON u.id = ur.user_id WHERE u.id = ? LIMIT 1',
    [userId]
  );
  return rows.length > 0 ? rows[0] : null;
}

// Authentication endpoints
// Protected routes middleware
app.use('/api/', verifyJWT);

// Student endpoints
app.get('/api/student/dashboard', async (req, res) => {
  try {
    const userId = req.user.userId;
    const userRole = req.user.role;
    
    if (userRole !== 'student') {
      return res.status(403).json({ error: 'Access denied. Student role required.' });
    }

    // Get student record
    const [studentRows] = await pool.execute(
      'SELECT id FROM students WHERE user_id = ?',
      [userId]
    );

    if (studentRows.length === 0) {
      return res.status(404).json({ error: 'Student record not found' });
    }

    const studentId = studentRows[0].id;

    // Get dashboard data
    const [attendanceRows] = await pool.execute(`
      SELECT COUNT(*) as total,
             SUM(CASE WHEN status = 'present' THEN 1 ELSE 0 END) as present
      FROM attendance 
      WHERE student_id = ?
    `, [studentId]);

    const [marksRows] = await pool.execute(`
      SELECT COUNT(*) as total_assessments,
             SUM(marks_obtained) as total_obtained,
             SUM(total_marks) as total_possible
      FROM marks 
      WHERE student_id = ?
    `, [studentId]);

    const [enrollmentRows] = await pool.execute(`
      SELECT COUNT(*) as enrolled_subjects
      FROM enrollments 
      WHERE student_id = ? AND status = 'enrolled'
    `, [studentId]);

    const attendance = attendanceRows[0];
    const marks = marksRows[0];
    const enrollments = enrollmentRows[0];

    const attendanceRate = attendance.total > 0 
      ? Math.round((attendance.present / attendance.total) * 100) 
      : 0;

    const marksPercentage = marks.total_possible > 0 
      ? Math.round((marks.total_obtained / marks.total_possible) * 100) 
      : 0;

    res.json({
      attendanceRate,
      totalClasses: attendance.total,
      presentClasses: attendance.present,
      marksPercentage,
      totalAssessments: marks.total_assessments,
      enrolledSubjects: enrollments.enrolled_subjects
    });
  } catch (error) {
    console.error('Student dashboard error:', error);
    res.status(500).json({ error: 'Failed to fetch dashboard data' });
  }
});

app.get('/api/student/marks', async (req, res) => {
  try {
    const userId = req.user.userId;
    const userRole = req.user.role;
    
    if (userRole !== 'student') {
      return res.status(403).json({ error: 'Access denied. Student role required.' });
    }

    const [studentRows] = await pool.execute(
      'SELECT id FROM students WHERE user_id = ?',
      [userId]
    );

    if (studentRows.length === 0) {
      return res.status(404).json({ error: 'Student record not found' });
    }

    const studentId = studentRows[0].id;

    const [marksRows] = await pool.execute(`
      SELECT 
        m.marks_obtained as obtainedMarks,
        m.total_marks as maxMarks,
        m.assessment_name as assessmentName,
        m.exam_type as examType,
        s.name as subjectName,
        s.code as subjectCode
      FROM marks m
      JOIN subjects s ON m.subject_id = s.id
      WHERE m.student_id = ?
      ORDER BY m.exam_date DESC
    `, [studentId]);

    res.json({ marks: marksRows || [] });
  } catch (error) {
    console.error('Student marks error:', error);
    res.status(500).json({ error: 'Failed to fetch marks data' });
  }
});

app.get('/api/student/attendance', async (req, res) => {
  try {
    const userId = req.user.userId;
    const userRole = req.user.role;
    
    if (userRole !== 'student') {
      return res.status(403).json({ error: 'Access denied. Student role required.' });
    }

    const [studentRows] = await pool.execute(
      'SELECT id FROM students WHERE user_id = ?',
      [userId]
    );

    if (studentRows.length === 0) {
      return res.status(404).json({ error: 'Student record not found' });
    }

    const studentId = studentRows[0].id;

    const [attendanceRows] = await pool.execute(`
      SELECT 
        a.attendance_date as date,
        a.status,
        s.name as subjectName,
        s.code as subjectCode
      FROM attendance a
      JOIN subjects s ON a.subject_id = s.id
      WHERE a.student_id = ?
      ORDER BY a.attendance_date DESC
    `, [studentId]);

    res.json({ attendanceHistory: attendanceRows || [] });
  } catch (error) {
    console.error('Student attendance error:', error);
    res.status(500).json({ error: 'Failed to fetch attendance data' });
  }
});

app.get('/api/student/announcements', async (req, res) => {
  try {
    const userRole = req.user.role;
    
    if (userRole !== 'student') {
      return res.status(403).json({ error: 'Access denied. Student role required.' });
    }

    const [announcementRows] = await pool.execute(`
      SELECT id, title, content, published_at
      FROM announcements
      WHERE target_audience IN ('students', 'all')
      ORDER BY published_at DESC
      LIMIT 10
    `);

    const announcements = (announcementRows || []).map((a) => ({
      id: a.id,
      title: a.title,
      content: a.content,
      createdAt: a.published_at
    }));

    res.json({ announcements });
  } catch (error) {
    console.error('Student announcements error:', error);
    res.status(500).json({ error: 'Failed to fetch announcements data' });
  }
});

// Teacher endpoints
app.get('/api/teacher/me', async (req, res) => {
  try {
    const userId = req.user.userId;
    const userRole = req.user.role;
    
    if (userRole !== 'teacher') {
      return res.status(403).json({ error: 'Access denied. Teacher role required.' });
    }

    // Get teacher info
    const [teacherRows] = await pool.execute(
      'SELECT id, employee_id FROM teachers WHERE user_id = ?',
      [userId]
    );

    if (teacherRows.length === 0) {
      return res.status(404).json({ error: 'Teacher record not found' });
    }

    const [profileRows] = await pool.execute(
      'SELECT name, email FROM profiles WHERE id = ?',
      [userId]
    );

    const teacher = teacherRows[0];
    const profile = profileRows[0];

    res.json({
      id: teacher.id,
      name: profile.name,
      email: profile.email,
      employeeId: teacher.employee_id
    });
  } catch (error) {
    console.error('Teacher me error:', error);
    res.status(500).json({ error: 'Failed to fetch teacher info' });
  }
});

app.get('/api/teacher/dashboard', async (req, res) => {
  try {
    const userId = req.user.userId;
    const userRole = req.user.role;
    
    if (userRole !== 'teacher') {
      return res.status(403).json({ error: 'Access denied. Teacher role required.' });
    }

    const [teacherRows] = await pool.execute(
      'SELECT id FROM teachers WHERE user_id = ?',
      [userId]
    );

    if (teacherRows.length === 0) {
      return res.status(404).json({ error: 'Teacher record not found' });
    }

    const teacherId = teacherRows[0].id;

    // Get dashboard stats
    const [studentCount] = await pool.execute(
      'SELECT COUNT(DISTINCT e.student_id) as count FROM enrollments e JOIN students s ON e.student_id = s.id JOIN subjects sub ON e.subject_id = sub.id WHERE sub.teacher_id = ?',
      [teacherId]
    );

    const [subjectCount] = await pool.execute(
      'SELECT COUNT(*) as count FROM subjects WHERE teacher_id = ?',
      [teacherId]
    );

    const [recentEnrollments] = await pool.execute(`
      SELECT 
        p.name as studentName,
        p.email as studentEmail,
        s.name as subjectName,
        s.code as subjectCode,
        e.enrollment_date
      FROM enrollments e
      JOIN students st ON e.student_id = st.id
      JOIN profiles p ON st.user_id = p.id
      JOIN subjects s ON e.subject_id = s.id
      WHERE s.teacher_id = ?
      ORDER BY e.enrollment_date DESC
      LIMIT 5
    `, [teacherId]);

    res.json({
      totalStudents: studentCount[0].count,
      totalSubjects: subjectCount[0].count,
      recentEnrollments: recentEnrollments || []
    });
  } catch (error) {
    console.error('Teacher dashboard error:', error);
    res.status(500).json({ error: 'Failed to fetch dashboard data' });
  }
});

app.get('/api/teacher/subjects', async (req, res) => {
  try {
    const userId = req.user.userId;
    const userRole = req.user.role;
    
    if (userRole !== 'teacher') {
      return res.status(403).json({ error: 'Access denied. Teacher role required.' });
    }

    const [teacherRows] = await pool.execute(
      'SELECT id FROM teachers WHERE user_id = ?',
      [userId]
    );

    if (teacherRows.length === 0) {
      return res.status(404).json({ error: 'Teacher record not found' });
    }

    const teacherId = teacherRows[0].id;

    const [subjectRows] = await pool.execute(`
      SELECT id, name, code, description
      FROM subjects 
      WHERE teacher_id = ?
      ORDER BY name
    `, [teacherId]);

    res.json({ subjects: subjectRows || [] });
  } catch (error) {
    console.error('Teacher subjects error:', error);
    res.status(500).json({ error: 'Failed to fetch subjects' });
  }
});

// Start server
async function startServer() {
  await initDB();
  
  // Setup authentication endpoints after DB is ready
  setupLoginEndpoint(app, pool);
  setupChangePasswordEndpoint(app, pool);
  setupCreateStudentEndpoint(app, pool);
  
  app.listen(PORT, () => {
    console.log(`🚀 Node.js API server running on http://localhost:${PORT}`);
    console.log(`📡 API endpoints available at http://localhost:${PORT}/api`);
    console.log('🔐 Authentication: Email/Password (no Clerk)');
  });
}

startServer().catch(console.error);
