import { testConnection, query } from '@/lib/mysql';

// Test MySQL connection and basic operations
export async function testMySQLConnection() {
  console.log('Testing MySQL connection...');
  
  try {
    // Test basic connection
    const isConnected = await testConnection();
    console.log('Connection test result:', isConnected);
    
    if (!isConnected) {
      return { success: false, message: 'Failed to connect to MySQL' };
    }
    
    // Test basic query
    const result = await query('SELECT COUNT(*) as count FROM subjects');
    console.log('Subjects count:', result);
    
    // Test inserting a sample subject
    const testSubject = {
      id: 'test-subject-123',
      code: 'TEST101',
      name: 'Test Subject',
      description: 'Test description',
      credits: 3,
      semester: 1,
      teacher_id: 'test-teacher-123',
      max_students: 60
    };
    
    await query(`
      INSERT INTO subjects (id, code, name, description, credits, semester, teacher_id, max_students)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `, [
      testSubject.id,
      testSubject.code,
      testSubject.name,
      testSubject.description,
      testSubject.credits,
      testSubject.semester,
      testSubject.teacher_id,
      testSubject.max_students
    ]);
    
    console.log('Test subject inserted');
    
    // Verify insertion
    const subjects = await query('SELECT * FROM subjects WHERE id = ?', [testSubject.id]);
    console.log('Inserted subject:', subjects);
    
    // Clean up
    await query('DELETE FROM subjects WHERE id = ?', [testSubject.id]);
    console.log('Test subject cleaned up');
    
    return { success: true, message: 'MySQL connection working perfectly!' };
    
  } catch (error) {
    console.error('MySQL test failed:', error);
    return { 
      success: false, 
      message: error instanceof Error ? error.message : 'Unknown error' 
    };
  }
}
