# 📊 Bulk Import System Guide

## 🎯 Overview
This system allows bulk importing of users through CSV files in both Admin and Teacher dashboards.

## 📋 Features

### Admin Dashboard - User Management
- **Import Teachers**: Bulk import teachers with employee IDs
- **Import Students**: Bulk import students with roll numbers
- **Import Admins**: Bulk import admin users
- **Complete User Creation**: Creates Auth users, profiles, roles, and role-specific records

### Teacher Dashboard - Student Management  
- **Import Students Only**: Teachers can bulk import students for their classes
- **Student Records**: Creates student profiles with roll numbers and semester info
- **Class Management**: Perfect for managing class rosters

## 🚀 How to Use

### Step 1: Download Template
1. Go to User Management (Admin) or Student Management (Teacher)
2. Click **"Download Template"** to get the correct CSV format
3. Open the template in Excel or Google Sheets

### Step 2: Fill CSV Data

#### Admin Template (users_template.csv):
```csv
name,email,role,department,roll_number,employee_id,semester
John Student,john.student@kpt.edu,student,Computer Science,CS2024001,,1
Jane Teacher,jane.teacher@kpt.edu,teacher,Computer Science,,EMP001,
Admin User,admin@kpt.edu,admin,Administration,,,
```

#### Teacher Template (students_template.csv):
```csv
name,email,roll_number,department,semester
John Student,john.student@kpt.edu,CS2024001,Computer Science,1
Jane Student,jane.student@kpt.edu,CS2024002,Computer Science,1
```

### Step 3: Import CSV
1. Click **"Bulk Import"** button
2. Select your filled CSV file
3. Wait for import to complete
4. Review results and fix any errors

## ✅ What Gets Created

### For Each User:
1. **Supabase Auth Account** - With temporary password (8 chars + A1!)
2. **Profile Record** - Name, email, department
3. **Role Assignment** - admin/teacher/student
4. **Role-Specific Record**:
   - **Students**: roll_number, semester, enrollment_year, status
   - **Teachers**: employee_id, department, status
   - **Admins**: Just profile and role

## 🔧 Required Permissions

### Admin Dashboard:
- Must be logged in as **admin**
- Can import any user type (admin, teacher, student)

### Teacher Dashboard:
- Must be logged in as **teacher**
- Can only import **students**
- Cannot import other teachers or admins

## 📝 CSV Field Descriptions

### Common Fields:
- `name`: Full name of the user
- `email`: Email address (must be unique)
- `department`: Department name (optional, defaults to "General")

### Student Fields:
- `roll_number`: Unique roll number (required for students)
- `semester`: Current semester (optional, defaults to 1)

### Teacher Fields:
- `employee_id`: Employee ID (optional, auto-generated if not provided)

### Admin Fields:
- No special fields needed beyond common fields

## 🚨 Important Notes

1. **Emails Must Be Unique**: Each user needs a unique email
2. **Roll Numbers Must Be Unique**: For students
3. **Temporary Passwords**: Generated automatically (8 chars + A1!)
4. **Error Handling**: Shows detailed error messages for failed imports
5. **Auto-Refresh**: User list refreshes automatically after import

## 🎯 Use Cases

### Admin Use Cases:
- **New Semester**: Import all new students and teachers
- **Department Setup**: Import teachers for new departments
- **System Setup**: Initial bulk import of all users

### Teacher Use Cases:
- **Class Roster**: Import students for a new class
- **Transfer Students**: Add students who transferred in
- **Course Registration**: Import students for specific courses

## 🔍 Troubleshooting

### Common Errors:
1. **"Missing required fields"**: Check email, name, and role/roll_number
2. **"Auth creation failed"**: Email might already exist
3. **"Profile creation failed"**: Database permission issue
4. **"Role assignment failed"**: Invalid role specified

### Solutions:
1. **Check CSV Format**: Ensure headers match exactly
2. **Verify Emails**: Make sure emails are unique and valid
3. **Check Permissions**: Ensure you're logged in with correct role
4. **Review Error Messages**: Each error shows the specific row and issue

## 📞 Support

If you encounter issues:
1. Check the error messages in the import results
2. Verify your CSV format matches the template
3. Ensure you have the correct permissions
4. Contact system administrator for database issues
