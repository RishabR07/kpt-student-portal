import mysql from 'mysql2/promise';

// MySQL Connection Configuration
const dbConfig = {
  host: process.env.MYSQL_HOST || 'localhost',
  user: process.env.MYSQL_USER || 'root',
  password: process.env.MYSQL_PASSWORD || '',
  database: process.env.MYSQL_DATABASE || 'kpt_student_portal',
  charset: 'utf8mb4',
  timezone: 'Z'
};

// Create connection pool
const pool = mysql.createPool(dbConfig);

export interface MySQLConnection {
  query: (sql: string, params?: any[]) => Promise<any>;
  execute: (sql: string, params?: any[]) => Promise<any>;
  beginTransaction: () => Promise<void>;
  commit: () => Promise<void>;
  rollback: () => Promise<void>;
  release: () => void;
}

// Helper to get connection from pool
export async function getConnection(): Promise<MySQLConnection> {
  const connection = await pool.getConnection();
  
  return {
    query: async (sql: string, params?: any[]) => {
      const [rows] = await connection.query(sql, params);
      return rows;
    },
    execute: async (sql: string, params?: any[]) => {
      const [rows] = await connection.execute(sql, params);
      return rows;
    },
    beginTransaction: async () => {
      await connection.beginTransaction();
    },
    commit: async () => {
      await connection.commit();
    },
    rollback: async () => {
      await connection.rollback();
    },
    release: () => {
      connection.release();
    }
  };
}

// Helper for simple queries without transaction
export async function query(sql: string, params?: any[]): Promise<any> {
  const connection = await getConnection();
  try {
    return await connection.query(sql, params);
  } finally {
    connection.release();
  }
}

// Helper for execute (prepared statements)
export async function execute(sql: string, params?: any[]): Promise<any> {
  const connection = await getConnection();
  try {
    return await connection.execute(sql, params);
  } finally {
    connection.release();
  }
}

// Test connection
export async function testConnection(): Promise<boolean> {
  try {
    const result = await query('SELECT 1 as test');
    return result && result.length > 0;
  } catch (error) {
    console.error('MySQL connection test failed:', error);
    return false;
  }
}

export default pool;
