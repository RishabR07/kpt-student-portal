<?php
declare(strict_types=1);

namespace KptApi;

use PDO;

function route(): void {
  $method = $_SERVER['REQUEST_METHOD'] ?? 'GET';
  $uri = $_SERVER['REQUEST_URI'] ?? '/';
  $path = parse_url($uri, PHP_URL_PATH) ?: '/';

  // Hostinger often deploys under a subfolder; strip it by finding "/api/"
  $apiPos = strpos($path, '/api/');
  if ($apiPos === false) {
    if ($path === '/' || $path === '') {
      json(['ok' => true, 'service' => 'kpt-api'], 200);
    }
    json(['error' => 'Not found'], 404);
  }

  $path = substr($path, $apiPos);

  if ($method === 'GET' && $path === '/api/health') {
    json(['ok' => true], 200);
  }

  if ($method === 'POST' && $path === '/api/auth/login') {
    authLogin();
  }

  if ($method === 'POST' && $path === '/api/auth/signup') {
    authSignup();
  }

  if ($method === 'GET' && $path === '/api/auth/me') {
    $auth = requireAuth();
    json(['user' => $auth['user']], 200);
  }

  if ($method === 'POST' && $path === '/api/auth/change-password') {
    $auth = requireAuth();
    authChangePassword($auth['user']['id']);
  }

  if ($method === 'GET' && $path === '/api/student/dashboard') {
    $auth = requireAuth('student');
    studentDashboard($auth['user']['id']);
  }

  if ($method === 'GET' && $path === '/api/student/marks') {
    $auth = requireAuth('student');
    studentMarks($auth['user']['id']);
  }

  if ($method === 'GET' && $path === '/api/student/attendance') {
    $auth = requireAuth('student');
    studentAttendance($auth['user']['id']);
  }

  json(['error' => 'Not found'], 404);
}

function requireAuth(?string $requiredRole = null): array {
  // Try Clerk JWT first, then fall back to legacy HS256 JWT
  $clerkUserId = authenticateRequest();

  if ($clerkUserId) {
    // Clerk-authenticated: look up user in MySQL by clerk_user_id or id
    $pdo = db();
    $stmt = $pdo->prepare('SELECT p.id, p.name, p.email, p.department, ur.role
                           FROM profiles p
                           LEFT JOIN user_roles ur ON ur.user_id = p.id
                           WHERE p.id = ? LIMIT 1');
    $stmt->execute([$clerkUserId]);
    $row = $stmt->fetch();

    if (!$row) {
      // Auto-create profile stub for new Clerk users
      json(['error' => 'User profile not found. Ask admin to create your profile.'], 404);
    }

    $user = [
      'id' => (string) ($row['id'] ?? $clerkUserId),
      'email' => (string) ($row['email'] ?? ''),
      'name' => (string) ($row['name'] ?? ''),
      'role' => (string) ($row['role'] ?? 'student'),
      'department' => $row['department'] ?? null,
    ];

    if ($requiredRole && $user['role'] !== $requiredRole) json(['error' => 'Forbidden'], 403);
    return ['user' => $user, 'payload' => []];
  }

  // Legacy HS256 JWT fallback
  $cfg = config();
  if (empty($cfg['JWT_SECRET'])) json(['error' => 'Server misconfigured'], 500);

  $token = bearerToken();
  if (!$token) json(['error' => 'Unauthorized'], 401);

  $payload = jwtVerify($token, $cfg['JWT_SECRET']);
  if (!$payload) json(['error' => 'Unauthorized'], 401);

  $user = [
    'id' => (string) ($payload['sub'] ?? ''),
    'email' => (string) ($payload['email'] ?? ''),
    'name' => (string) ($payload['name'] ?? ''),
    'role' => (string) ($payload['role'] ?? 'student'),
    'department' => $payload['department'] ?? null,
  ];

  if (!$user['id']) json(['error' => 'Unauthorized'], 401);
  if ($requiredRole && $user['role'] !== $requiredRole) json(['error' => 'Forbidden'], 403);

  return ['user' => $user, 'payload' => $payload];
}

function authLogin(): void {
  $body = readJsonBody();
  $email = strtolower(trim((string) ($body['email'] ?? '')));
  $password = (string) ($body['password'] ?? '');
  if (!$email || !$password) json(['error' => 'Email and password required'], 400);

  $pdo = db();
  $stmt = $pdo->prepare('SELECT id, email, password_hash FROM users WHERE email = ? LIMIT 1');
  $stmt->execute([$email]);
  $row = $stmt->fetch();
  if (!$row || !password_verify($password, (string) $row['password_hash'])) {
    json(['error' => 'Invalid credentials'], 401);
  }

  $userId = (string) $row['id'];

  $profileStmt = $pdo->prepare('SELECT name, department, email FROM profiles WHERE id = ? LIMIT 1');
  $profileStmt->execute([$userId]);
  $profile = $profileStmt->fetch() ?: [];

  $roleStmt = $pdo->prepare('SELECT role FROM user_roles WHERE user_id = ? LIMIT 1');
  $roleStmt->execute([$userId]);
  $roleRow = $roleStmt->fetch() ?: [];

  $cfg = config();
  $user = [
    'id' => $userId,
    'name' => (string) ($profile['name'] ?? ''),
    'email' => (string) ($profile['email'] ?? $email),
    'role' => (string) ($roleRow['role'] ?? 'student'),
    'department' => $profile['department'] ?? null,
  ];

  $token = jwtSign([
    'sub' => $user['id'],
    'email' => $user['email'],
    'name' => $user['name'],
    'role' => $user['role'],
    'department' => $user['department'],
    'iat' => time(),
    'exp' => time() + 60 * 60 * 24 * 7, // 7 days
  ], $cfg['JWT_SECRET']);

  json(['token' => $token, 'user' => $user], 200);
}

function authSignup(): void {
  $body = readJsonBody();
  $email = strtolower(trim((string) ($body['email'] ?? '')));
  $password = (string) ($body['password'] ?? '');
  $name = trim((string) ($body['name'] ?? ''));
  $role = (string) ($body['role'] ?? 'student');
  $department = isset($body['department']) ? (string) $body['department'] : null;

  if (!$email || !$password || !$name) json(['error' => 'Name, email, and password required'], 400);
  if (!in_array($role, ['admin', 'teacher', 'student'], true)) json(['error' => 'Invalid role'], 400);
  if (strlen($password) < 6) json(['error' => 'Password too short'], 400);

  $pdo = db();
  $userId = uuidv4();
  $hash = password_hash($password, PASSWORD_BCRYPT);

  try {
    $pdo->beginTransaction();

    $u = $pdo->prepare('INSERT INTO users (id, email, password_hash) VALUES (?, ?, ?)');
    $u->execute([$userId, $email, $hash]);

    $p = $pdo->prepare('INSERT INTO profiles (id, name, email, department) VALUES (?, ?, ?, ?)');
    $p->execute([$userId, $name, $email, $department]);

    $r = $pdo->prepare('INSERT INTO user_roles (id, user_id, role) VALUES (?, ?, ?)');
    $r->execute([uuidv4(), $userId, $role]);

    // Minimal compatibility: create a student/teacher row so portal queries work.
    if ($role === 'student') {
      $roll = explode('@', $email)[0];
      $s = $pdo->prepare('INSERT INTO students (id, user_id, roll_number, status) VALUES (?, ?, ?, ?)');
      $s->execute([uuidv4(), $userId, $roll, 'active']);
    } elseif ($role === 'teacher') {
      $emp = explode('@', $email)[0];
      $t = $pdo->prepare('INSERT INTO teachers (id, user_id, employee_id, status) VALUES (?, ?, ?, ?)');
      $t->execute([uuidv4(), $userId, $emp, 'active']);
    }

    $pdo->commit();
  } catch (\Throwable $e) {
    $pdo->rollBack();
    json(['error' => 'Signup failed'], 400);
  }

  $cfg = config();
  $user = [
    'id' => $userId,
    'name' => $name,
    'email' => $email,
    'role' => $role,
    'department' => $department,
  ];

  $token = jwtSign([
    'sub' => $user['id'],
    'email' => $user['email'],
    'name' => $user['name'],
    'role' => $user['role'],
    'department' => $user['department'],
    'iat' => time(),
    'exp' => time() + 60 * 60 * 24 * 7,
  ], $cfg['JWT_SECRET']);

  json(['token' => $token, 'user' => $user], 200);
}

function authChangePassword(string $userId): void {
  $body = readJsonBody();
  $newPassword = (string) ($body['newPassword'] ?? '');
  if (!$newPassword || strlen($newPassword) < 6) json(['error' => 'Password must be at least 6 characters'], 400);

  $pdo = db();
  $hash = password_hash($newPassword, PASSWORD_BCRYPT);
  $stmt = $pdo->prepare('UPDATE users SET password_hash = ? WHERE id = ?');
  $stmt->execute([$hash, $userId]);

  json(['success' => true], 200);
}

function studentIdForUser(PDO $pdo, string $userId): ?string {
  $stmt = $pdo->prepare('SELECT id FROM students WHERE user_id = ? LIMIT 1');
  $stmt->execute([$userId]);
  $row = $stmt->fetch();
  return $row ? (string) $row['id'] : null;
}

function studentDashboard(string $userId): void {
  $pdo = db();
  $studentId = studentIdForUser($pdo, $userId);
  if (!$studentId) json(['error' => 'Student record not found'], 404);

  // Attendance rate
  $attStmt = $pdo->prepare('SELECT status FROM attendance WHERE student_id = ?');
  $attStmt->execute([$studentId]);
  $attRows = $attStmt->fetchAll();
  $attendanceRate = 0;
  if ($attRows && count($attRows) > 0) {
    $present = 0;
    foreach ($attRows as $r) if (($r['status'] ?? '') === 'present') $present++;
    $attendanceRate = (int) round(($present / count($attRows)) * 100);
  }

  // Marks averages and recent marks
  $marksStmt = $pdo->prepare(
    'SELECT m.id, m.exam_type, m.total_marks, m.marks_obtained, m.created_at, s.name AS subject_name
     FROM marks m
     JOIN subjects s ON s.id = m.subject_id
     WHERE m.student_id = ?
     ORDER BY m.created_at DESC
     LIMIT 10'
  );
  $marksStmt->execute([$studentId]);
  $marksRows = $marksStmt->fetchAll();

  $averageMarks = 0;
  $recentMarks = [];
  if ($marksRows && count($marksRows) > 0) {
    $sumPct = 0.0;
    $count = 0;
    foreach ($marksRows as $m) {
      $max = (float) ($m['total_marks'] ?? 0);
      $obt = (float) ($m['marks_obtained'] ?? 0);
      $pct = $max > 0 ? ($obt / $max) * 100 : 0;
      $sumPct += $pct;
      $count++;
    }
    $averageMarks = (int) round($sumPct / max(1, $count));

    foreach (array_slice($marksRows, 0, 4) as $m) {
      $max = (float) ($m['total_marks'] ?? 0);
      $obt = (float) ($m['marks_obtained'] ?? 0);
      $pct = $max > 0 ? ($obt / $max) * 100 : 0;
      $recentMarks[] = [
        'id' => (string) $m['id'],
        'subjectName' => (string) $m['subject_name'],
        'assessmentType' => (string) $m['exam_type'],
        'maxMarks' => (float) $m['total_marks'],
        'obtainedMarks' => (float) $m['marks_obtained'],
        'percentage' => (int) round($pct),
      ];
    }
  }

  // Subjects count
  $subStmt = $pdo->prepare("SELECT COUNT(*) AS c FROM enrollments WHERE student_id = ? AND status = 'enrolled'");
  $subStmt->execute([$studentId]);
  $subjectsCount = (int) (($subStmt->fetch()['c'] ?? 0));

  // Announcements
  $annStmt = $pdo->prepare(
    "SELECT id, title, content, published_at
     FROM announcements
     WHERE (target_role = 'student' OR target_role = 'all' OR target_role IS NULL)
       AND (expires_at IS NULL OR expires_at > NOW())
     ORDER BY published_at DESC
     LIMIT 5"
  );
  $annStmt->execute();
  $annRows = $annStmt->fetchAll();

  $latestAnnouncements = [];
  foreach (array_slice($annRows ?: [], 0, 3) as $a) {
    $latestAnnouncements[] = [
      'id' => (string) $a['id'],
      'title' => (string) $a['title'],
      'content' => (string) $a['content'],
      'createdAt' => (string) $a['published_at'],
    ];
  }

  json([
    'attendanceRate' => $attendanceRate,
    'averageMarks' => $averageMarks,
    'subjectsCount' => $subjectsCount,
    'announcementsCount' => (int) count($annRows ?: []),
    'recentMarks' => $recentMarks,
    'latestAnnouncements' => $latestAnnouncements,
  ], 200);
}

function studentMarks(string $userId): void {
  $pdo = db();
  $studentId = studentIdForUser($pdo, $userId);
  if (!$studentId) json(['error' => 'Student record not found'], 404);

  $stmt = $pdo->prepare(
    'SELECT m.id, s.name AS subjectName, m.exam_type AS assessmentType,
            m.total_marks AS maxMarks, m.marks_obtained AS obtainedMarks
     FROM marks m
     JOIN subjects s ON s.id = m.subject_id
     WHERE m.student_id = ?
     ORDER BY s.name ASC, m.exam_type ASC'
  );
  $stmt->execute([$studentId]);
  $rows = $stmt->fetchAll();

  $result = [];
  foreach ($rows ?: [] as $r) {
    $max = (float) ($r['maxMarks'] ?? 0);
    $obt = (float) ($r['obtainedMarks'] ?? 0);
    $pct = $max > 0 ? (int) round(($obt / $max) * 100) : 0;
    $result[] = [
      'id' => (string) $r['id'],
      'subjectName' => (string) $r['subjectName'],
      'assessmentType' => (string) $r['assessmentType'],
      'maxMarks' => $max,
      'obtainedMarks' => $obt,
      'percentage' => $pct,
    ];
  }

  json(['marks' => $result], 200);
}

function studentAttendance(string $userId): void {
  $pdo = db();
  $studentId = studentIdForUser($pdo, $userId);
  if (!$studentId) json(['error' => 'Student record not found'], 404);

  $stmt = $pdo->prepare(
    'SELECT a.id, a.attendance_date AS date, a.status,
            s.id AS subjectId, s.name AS subjectName, s.code AS subjectCode
     FROM attendance a
     JOIN subjects s ON s.id = a.subject_id
     WHERE a.student_id = ?
     ORDER BY a.attendance_date DESC'
  );
  $stmt->execute([$studentId]);
  $rows = $stmt->fetchAll();

  $attendanceHistory = [];
  $subjectStatsMap = [];
  foreach ($rows ?: [] as $r) {
    $attendanceHistory[] = [
      'id' => (string) $r['id'],
      'date' => (string) $r['date'],
      'subjectName' => (string) $r['subjectName'],
      'subjectCode' => (string) $r['subjectCode'],
      'status' => (string) $r['status'],
    ];

    $sid = (string) $r['subjectId'];
    if (!isset($subjectStatsMap[$sid])) {
      $subjectStatsMap[$sid] = [
        'id' => $sid,
        'name' => (string) $r['subjectName'],
        'code' => (string) $r['subjectCode'],
        'present' => 0,
        'total' => 0,
        'rate' => 0,
      ];
    }
    $subjectStatsMap[$sid]['total']++;
    if (($r['status'] ?? '') === 'present') $subjectStatsMap[$sid]['present']++;
    $t = (int) $subjectStatsMap[$sid]['total'];
    $p = (int) $subjectStatsMap[$sid]['present'];
    $subjectStatsMap[$sid]['rate'] = $t > 0 ? (int) round(($p / $t) * 100) : 0;
  }

  json([
    'attendanceHistory' => $attendanceHistory,
    'subjectStats' => array_values($subjectStatsMap),
  ], 200);
}

