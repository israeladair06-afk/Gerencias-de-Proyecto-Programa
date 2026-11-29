/**
 * =====================================================================
 * PROYECTO: DIPLO-UTP
 * Configuración y Conexión de Base de Datos (PostgreSQL 18 / MySQL 8.0+)
 * =====================================================================
 */

import { spawn } from 'node:child_process';

export const DB_CONFIG = {
  postgres: {
    engine: 'PostgreSQL 18',
    host: process.env.PG_HOST || 'localhost',
    port: Number(process.env.PG_PORT || 5432),
    database: process.env.PG_DATABASE || 'diploutp',
    user: process.env.PG_USER || 'postgres',
    password: process.env.PG_PASSWORD || 'Israel0660',
    get connectionString() {
      return `postgresql://${this.user}:${encodeURIComponent(this.password)}@${this.host}:${this.port}/${this.database}`;
    },
    psqlPath: 'C:\\Program Files\\PostgreSQL\\18\\bin\\psql.exe',
  },
  mysql: {
    engine: 'MySQL 8.0+',
    host: process.env.MYSQL_HOST || '192.168.20.20',
    port: Number(process.env.MYSQL_PORT || 3306),
    database: process.env.MYSQL_DATABASE || 'diploutp',
    user: process.env.MYSQL_USER || 'root',
    password: process.env.MYSQL_PASSWORD || 'Israel0660',
    charset: 'utf8mb4',
  },
};

function runPsqlStdin(sql: string): Promise<string> {
  return new Promise((resolve, reject) => {
    const child = spawn(
      DB_CONFIG.postgres.psqlPath,
      [DB_CONFIG.postgres.connectionString, '-v', 'ON_ERROR_STOP=1', '-t', '-A'],
      {
        env: { ...process.env, PGCLIENTENCODING: 'UTF8' },
        windowsHide: true,
      }
    );
    let stdout = '';
    let stderr = '';
    child.stdout.setEncoding('utf8');
    child.stderr.setEncoding('utf8');
    child.stdout.on('data', (chunk) => { stdout += chunk; });
    child.stderr.on('data', (chunk) => { stderr += chunk; });
    child.on('error', (err) => reject(err));
    child.on('close', (code) => {
      if (code === 0) resolve(stdout.trim());
      else reject(new Error(stderr.trim() || `psql exited with code ${code}`));
    });
    child.stdin.write(sql, 'utf8');
    child.stdin.end();
  });
}

/**
 * Ejecuta una consulta SQL en PostgreSQL 18 y devuelve el resultado parseado.
 */
export async function queryPostgresJSON<T = any>(sqlQuery: string): Promise<T> {
  const wrappedQuery = `SELECT COALESCE(json_agg(row_to_json(t)), '[]'::json) FROM (${sqlQuery}) t;\n`;
  const trimmed = await runPsqlStdin(wrappedQuery);
  return trimmed ? JSON.parse(trimmed) : ([] as unknown as T);
}

/**
 * Ejecuta una sentencia DML (INSERT / UPDATE / DELETE) en PostgreSQL 18.
 */
export async function executePostgresCommand(sqlCommand: string): Promise<string> {
  return runPsqlStdin(`${sqlCommand}\n`);
}
