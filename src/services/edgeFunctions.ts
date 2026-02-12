import { supabase, SUPABASE_URL, getAccessToken } from "@/lib/supabase";

interface BulkCreateUsersPayload {
  users: Array<{
    email: string;
    password: string;
    name: string;
    role: 'admin' | 'teacher' | 'student';
    department?: string;
    rollNumber?: string;
    employeeId?: string;
  }>;
}

export async function callBulkCreateUsersFunction(payload: BulkCreateUsersPayload) {
  try {
    const response = await fetch(
      `${SUPABASE_URL}/functions/v1/bulk-create-users`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${await getAccessToken()}`,
        },
        body: JSON.stringify(payload),
      }
    );

    if (!response.ok) {
      const error = await response.text();
      throw new Error(`Function error: ${response.status} - ${error}`);
    }

    const result = await response.json();
    return { success: true, data: result };
  } catch (error) {
    console.error('Edge function error:', error);
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Failed to call function',
    };
  }
}

export async function callBulkImportStudentsFunction(students: Array<{
  email: string;
  name: string;
  rollNumber: string;
  department: string;
  semester: number;
  enrollmentYear?: number;
}>) {
  try {
    const response = await fetch(
      `${SUPABASE_URL}/functions/v1/bulk-import-students`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${await getAccessToken()}`,
        },
        body: JSON.stringify({ students }),
      }
    );

    const result = await response.json();
    return { success: result.failed === 0, data: result };
  } catch (error) {
    return { success: false, error };
  }
}

export async function callBulkImportMarksFunction(marks: Array<{
  studentEmail: string;
  subjectCode: string;
  midtermMarks?: number;
  assignmentMarks?: number;
  finalMarks?: number;
  totalMarks: number;
  grade: string;
}>) {
  try {
    const response = await fetch(
      `${SUPABASE_URL}/functions/v1/bulk-import-marks`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${await getAccessToken()}`,
        },
        body: JSON.stringify({ marks }),
      }
    );

    const result = await response.json();
    return { success: result.failed === 0, data: result };
  } catch (error) {
    return { success: false, error };
  }
}

export async function callDeleteUserFunction(userId: string) {
  try {
    const response = await fetch(
      `${SUPABASE_URL}/functions/v1/delete-user`,
      {
        method: 'DELETE',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${await getAccessToken()}`,
        },
        body: JSON.stringify({ userId }),
      }
    );

    const result = await response.json();
    return result;
  } catch (error) {
    return { success: false, error };
  }
}

export async function callResetPasswordFunction(userId: string, newPassword: string) {
  try {
    const response = await fetch(
      `${SUPABASE_URL}/functions/v1/reset-user-password`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${await getAccessToken()}`,
        },
        body: JSON.stringify({ userId, newPassword }),
      }
    );

    const result = await response.json();
    return result;
  } catch (error) {
    return { success: false, error };
  }
}
