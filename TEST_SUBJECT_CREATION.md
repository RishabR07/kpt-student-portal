# Test Subject Addition & Data Persistence

This guide shows how to test the new **Add Subject** feature to verify data is stored in Supabase.

## How to Use

### 1. **Login as a Teacher**

Go to the login page and use:
- **Email**: `teacher@kpt.edu`
- **Password**: `password123`

### 2. **Navigate to "My Subjects"**

After logging in:
- Click on **"Teacher"** role in the navigation
- Click **"Subjects"** from the sidebar menu

### 3. **Add a New Subject**

Click the green **"New Subject"** button to open the dialog.

Fill in the form:
- **Subject Code**: `CS102` (must be unique)
- **Subject Name**: `Web Development Basics`
- **Description**: `Learn HTML, CSS, and JavaScript`
- **Credits**: `4`
- **Semester**: `2`
- **Max Students**: `50` (default is 60)

Click **"Create Subject"** button.

### 4. **Verify Success**

You'll see:
1. ✅ Green success message: "Subject created successfully! Verifying in database..."
2. The dialog closes automatically
3. The new subject appears in the list below

### 5. **Verify Data in Supabase**

To confirm the subject was actually saved in Supabase:

#### Option A: Via Supabase Console
1. Go to **[Supabase Dashboard](https://supabase.com)**
2. Select your project
3. Go to **SQL Editor**
4. Run this query:

```sql
SELECT 
  s.id,
  s.code,
  s.name,
  s.credits,
  s.semester,
  p.name as teacher_name,
  p.email as teacher_email
FROM subjects s
LEFT JOIN teachers t ON s.teacher_id = t.id
LEFT JOIN profiles p ON t.user_id = p.id
ORDER BY s.created_at DESC
LIMIT 10;
```

You should see your newly created subject with the teacher's name and email.

#### Option B: Via Browser Console
1. Open **Developer Tools** (F12)
2. Go to **Console** tab
3. The data should be visible in the page state (no additional logging needed)

## Example Test Data

Try creating multiple subjects to test:

```
Subject 1:
- Code: CS101
- Name: Data Structures
- Credits: 3
- Semester: 1

Subject 2:
- Code: CS301
- Name: Database Management
- Credits: 4
- Semester: 3

Subject 3:
- Code: CS401
- Name: Advanced Web Development
- Credits: 4
- Semester: 4
```

## Features Explained

### What Happens When You Add a Subject:

1. **Automatic Teacher Assignment**
   - The system automatically links the subject to the logged-in teacher
   - No need to manually select a teacher

2. **Data Storage**
   - Subject info stored in `subjects` table
   - Teacher ID automatically retrieved from `teachers` table
   - Timestamps (`created_at`, `updated_at`) added automatically

3. **Validation**
   - Subject code must be unique
   - Credits must be 1-10
   - Code and name are required

4. **Real-time Updates**
   - The subject list refreshes automatically after creation
   - New subject appears in the grid immediately

### Delete a Subject

Click the **trash icon** on any subject card to delete it.
- You'll get a confirmation prompt
- The subject is removed from both the UI and Supabase

## Database Schema

The `subjects` table has these fields:

```sql
CREATE TABLE subjects (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    code TEXT UNIQUE NOT NULL,           -- e.g., "CS101"
    name TEXT NOT NULL,                  -- e.g., "Data Structures"
    description TEXT,                    -- Optional description
    credits INTEGER CHECK (credits > 0), -- 1-10 range recommended
    semester INTEGER,                    -- 1-8
    teacher_id UUID,                     -- Links to teachers table
    max_students INTEGER DEFAULT 60,     -- Capacity
    created_at TIMESTAMP,                -- Auto-set
    updated_at TIMESTAMP                 -- Auto-set
);
```

## What This Proves

✅ **Data Persistence Confirmed**: Any subject you create appears in:
1. The web interface (real-time list)
2. The Supabase database (SQL query)
3. Future page loads (data persists even after refresh)

This demonstrates that your application is correctly:
- Writing to Supabase
- Reading from Supabase
- Managing database relationships (teacher ↔ subject)
- Handling authentication and user context

## Troubleshooting

**"You are not registered as a teacher" error**
- You must login with a teacher account
- The system looks up the teacher record via your user ID
- Contact admin if your teacher record doesn't exist

**"Subject code already exists" error**
- Subject codes must be unique
- Try a different code (e.g., `CS102` instead of `CS101`)

**"Failed to add subject"**
- Check browser console for detailed error
- Ensure your internet connection is stable
- Verify `.env.local` has correct Supabase credentials

**Subject appears but then disappears**
- There may be a network issue
- Refresh the page to see the latest data
- Check Supabase console to verify the data exists
