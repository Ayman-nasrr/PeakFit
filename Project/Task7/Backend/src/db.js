const sql = require('mssql');

const config = {
  server: process.env.DB_HOST || '127.0.0.1',
  port: Number(process.env.DB_PORT || 14330),
  database: process.env.DB_NAME || 'PeakFit_Sports',
  user: process.env.DB_USER || 'peakfit_app',
  password: process.env.DB_PASSWORD || '',
  connectionTimeout: Number(process.env.DB_CONNECTION_TIMEOUT || 15000),
  requestTimeout: Number(process.env.DB_REQUEST_TIMEOUT || 30000),
  pool: {
    max: Math.max(1, Number(process.env.DB_CONNECTION_LIMIT || 10)),
    min: 0,
    idleTimeoutMillis: 30000
  },
  options: {
    encrypt: process.env.DB_ENCRYPT === 'true',
    trustServerCertificate: process.env.DB_TRUST_SERVER_CERTIFICATE !== 'false',
    enableArithAbort: true
  }
};

let poolPromise;

async function getNativePool() {
  if (!poolPromise) {
    const nativePool = new sql.ConnectionPool(config);
    poolPromise = nativePool.connect().catch((error) => {
      poolPromise = null;
      throw error;
    });
  }
  return poolPromise;
}

function sumAffectedRows(result) {
  return (result.rowsAffected || []).reduce((total, count) => total + count, 0);
}

const { convertStatement } = require('./sqlserver-query');

async function run(statement, values = [], transaction = null) {
  const nativePool = transaction ? null : await getNativePool();
  const request = transaction ? new sql.Request(transaction) : nativePool.request();
  const converted = convertStatement(statement, values);
  converted.params.forEach((value, index) => {
    request.input(`p${index}`, value === undefined ? null : value);
  });

  try {
    const result = await request.query(converted.text);
    const affectedRows = sumAffectedRows(result);
    if (/^\s*INSERT\b/i.test(converted.text)) {
      const insertId = result.recordset?.[0]?.insertId ?? 0;
      return [{ insertId: Number(insertId), affectedRows }, result];
    }
    if (result.recordset) return [result.recordset, result];
    return [{ affectedRows }, result];
  } catch (error) {
    const number = error.number || error.originalError?.info?.number;
    if (number === 2601 || number === 2627) error.code = 'ER_DUP_ENTRY';
    if (number === 547) error.code = 'ER_ROW_IS_REFERENCED_2';
    throw error;
  }
}

const pool = {
  execute: (statement, values = []) => run(statement, values),
  query: (statement, values = []) => run(statement, values),
  getConnection: async () => {
    const nativePool = await getNativePool();
    const transaction = new sql.Transaction(nativePool);
    return {
      beginTransaction: () => transaction.begin(sql.ISOLATION_LEVEL.READ_COMMITTED),
      execute: (statement, values = []) => run(statement, values, transaction),
      query: (statement, values = []) => run(statement, values, transaction),
      commit: () => transaction.commit(),
      rollback: () => transaction.rollback(),
      release: () => {}
    };
  },
  end: async () => {
    if (poolPromise) {
      const nativePool = await poolPromise.catch(() => null);
      poolPromise = null;
      if (nativePool) await nativePool.close();
    }
  }
};

async function pingDatabase() {
  const [rows] = await pool.execute('SELECT 1 AS database_connected');
  return rows[0];
}

async function inTransaction(work) {
  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();
    const result = await work(connection);
    await connection.commit();
    return result;
  } catch (error) {
    await connection.rollback().catch(() => {});
    throw error;
  } finally {
    connection.release();
  }
}

module.exports = { pool, pingDatabase, inTransaction, convertStatement };
