# Testing Data Persistence in Supabase

This guide explains how to verify that data persists in your Supabase database.

## Quick Test (No Rate Limits)

The easiest way to test data persistence without hitting Supabase rate limits:

1. **Login to Admin Dashboard**
   - Navigate to `http://localhost:8081` (or your dev server URL)
   - Login with: `admin@kpt.edu` / `password123`

2. **Click "Test Persistence" Button**
   - Go to **Users Management** page
   - Click the green **"Test Persistence"** button in the top right
   - The system will automatically:
     - Create 3 test users in Supabase database:
       - `teststudent1@kpt.edu` (Student)
       - `testteacher1@kpt.edu` (Teacher)
       - `testadmin1@kpt.edu` (Admin)
     - Store their profiles, roles, and role-specific records
     - Verify they were saved in the database

3. **View Results**
   - A green alert box shows the results
   - ✅ Success: Shows "created" and "verified in database"
   - You now have proof that data persists in Supabase!

## What Gets Created

When you click "Test Persistence", the system creates:

### Profiles Table
- `id`: Auto-generated UUID
- `name`: Test user name
- `email`: Test user email
- `department`: Computer Science / Administration

### User Roles Table
- `user_id`: Links to profile
- `role`: student / teacher / admin

### Role-Specific Tables
For students:
```sql
- students table
  - roll_number: CS2024001
  - semester: 1
  - enrollment_year: 2024
  - status: active
```

For teachers:
```sql
- teachers table
  - employee_id: EMP001
  - status: active
```

## Verify in Supabase Console

You can also manually verify data in Supabase:

1. Go to [Supabase Dashboard](https://supabase.com)
2. Select your project
3. Go to **SQL Editor**
4. Run these queries:

```sql
-- View all test users
SELECT * FROM profiles WHERE email LIKE 'test%';

-- View their roles
SELECT p.email, ur.role FROM profiles p
JOIN user_roles ur ON p.id = ur.user_id
WHERE p.email LIKE 'test%';

-- View students
SELECT * FROM students WHERE user_id IN (
  SELECT user_id FROM user_roles WHERE role = 'student'
);
```

## Troubleshooting

**"No data appears"**
- Check browser console (F12) for errors
- Ensure `.env.local` has correct Supabase credentials
- Verify you're logged in as admin

**"Error creating test users"**
- Check that `profiles` table exists
- Verify RLS policies allow inserts (they should for this test)
- Check Supabase logs for more details

**"Test shows created but not verified"**
- There may be a delay in database sync
- Try clicking "Test Persistence" again after a few seconds

## Production Note

This test feature directly inserts into the database, bypassing authentication. For production:
- Remove or disable this test feature
- Use proper auth-based user creation
- Implement proper audit logging
