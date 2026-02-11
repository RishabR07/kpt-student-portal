# Supabase Edge Functions

This directory contains serverless functions for the KPT Student Portal. These functions handle sensitive operations like bulk user creation, user deletion, and password resets.

## Functions

### 1. `bulk-create-users`
**Purpose**: Create multiple users with profiles and roles in bulk

**Request**:
```bash
curl -X POST https://your-project.supabase.co/functions/v1/bulk-create-users \
  -H "Authorization: Bearer YOUR_SERVICE_ROLE_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "users": [
      {
        "email": "student@example.com",
        "password": "password123",
        "name": "John Doe",
        "role": "student",
        "department": "Computer Science",
        "rollNumber": "CS2024001"
      }
    ]
  }'
```

**Response**:
```json
{
  "success": 1,
  "failed": 0,
  "errors": []
}
```

### 2. `delete-user`
**Purpose**: Delete a user and all associated data

**Request**:
```bash
curl -X DELETE https://your-project.supabase.co/functions/v1/delete-user \
  -H "Authorization: Bearer YOUR_SERVICE_ROLE_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "userId": "uuid-of-user-to-delete"
  }'
```

**Response**:
```json
{
  "success": true,
  "message": "User deleted successfully",
  "user": {
    "id": "uuid",
    "email": "user@example.com"
  }
}
```

### 3. `reset-user-password`
**Purpose**: Reset a user's password

**Request**:
```bash
curl -X POST https://your-project.supabase.co/functions/v1/reset-user-password \
  -H "Authorization: Bearer YOUR_SERVICE_ROLE_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "userId": "uuid-of-user",
    "newPassword": "newpassword123"
  }'
```

**Response**:
```json
{
  "success": true,
  "message": "Password reset successfully",
  "user": {
    "id": "uuid",
    "email": "user@example.com"
  }
}
```

### 4. `bulk-import-marks`
**Purpose**: Import grades/marks for students in a subject

**Request**:
```bash
curl -X POST https://your-project.supabase.co/functions/v1/bulk-import-marks \
  -H "Authorization: Bearer YOUR_SERVICE_ROLE_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "marks": [
      {
        "studentEmail": "student@example.com",
        "subjectCode": "CS101",
        "midtermMarks": 25,
        "assignmentMarks": 10,
        "finalMarks": 55,
        "totalMarks": 90,
        "grade": "A"
      }
    ]
  }'
```

**Response**:
```json
{
  "success": 1,
  "failed": 0,
  "errors": []
}
```

### 5. `bulk-import-students`
**Purpose**: Import/update student records in bulk

**Request**:
```bash
curl -X POST https://your-project.supabase.co/functions/v1/bulk-import-students \
  -H "Authorization: Bearer YOUR_SERVICE_ROLE_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "students": [
      {
        "email": "student@example.com",
        "name": "John Doe",
        "rollNumber": "CS2024001",
        "department": "Computer Science",
        "semester": 3,
        "enrollmentYear": 2024
      }
    ]
  }'
```

**Response**:
```json
{
  "success": 1,
  "failed": 0,
  "errors": []
}
```

## Deployment

### Prerequisites
- Install Supabase CLI: `npm install -g supabase`
- Login to Supabase: `supabase login`

### Deploy All Functions
```bash
supabase functions deploy
```

### Deploy Specific Function
```bash
supabase functions deploy bulk-create-users
```

### Test Locally
```bash
supabase functions serve
```

Then in another terminal:
```bash
curl -X POST http://localhost:54321/functions/v1/bulk-create-users \
  -H "Content-Type: application/json" \
  -d '{...}'
```

## Environment Variables

These edge functions require the following environment variables to be set in your Supabase project:

1. **SUPABASE_URL** - Your Supabase project URL
2. **SUPABASE_ANON_KEY** - Anonymous key (public)
3. **SUPABASE_SERVICE_ROLE_KEY** - Service role key (private - for admin operations)

### Set Environment Variables

Via Supabase Dashboard:
1. Go to **Project Settings** → **Functions**
2. Click **Environment Variables** → **New**
3. Add each variable

Or via CLI:
```bash
supabase secrets set SUPABASE_URL=https://your-project.supabase.co
supabase secrets set SUPABASE_ANON_KEY=your-anon-key
supabase secrets set SUPABASE_SERVICE_ROLE_KEY=your-service-role-key
```

## Authentication

These functions require authentication using your Supabase service role key. When calling from your frontend, make sure to:

1. Only call from your backend/server, never from public frontend
2. Use the service role key (not the anonymous key)
3. Implement proper authorization checks

Example from Node.js backend:
```typescript
const response = await fetch(
  `${supabaseUrl}/functions/v1/bulk-create-users`,
  {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${SUPABASE_SERVICE_ROLE_KEY}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ users: [...] })
  }
)
```

## Error Handling

All functions return detailed error information:

```json
{
  "success": 0,
  "failed": 2,
  "errors": [
    {
      "email": "invalid@email",
      "error": "Missing required fields"
    }
  ]
}
```

## Rate Limiting

These functions are subject to Supabase's rate limits:
- Free tier: Limited number of function invocations
- Pro tier: Higher limits with monitoring

## Security Considerations

⚠️ **Important**: These functions use the service role key which has admin privileges. Never expose this key in frontend code or version control.

- Always validate input data
- Use these functions only from trusted backend services
- Implement proper error logging
- Monitor function execution in Supabase dashboard
