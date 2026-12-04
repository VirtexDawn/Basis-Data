import "./config.js";
import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import mysql from "mysql2/promise";

const config = {
  host: process.env.DB_HOST || "host.docker.internal",
  port: Number(process.env.DB_PORT || 3306),
  user: process.env.DB_USER || "root",
  password: process.env.DB_PASSWORD || "",
  database: process.env.DB_NAME || "db_perpustakaan",
  waitForConnections: true,
  connectionLimit: 10,
  dateStrings: true,
};

export const pool = mysql.createPool(config);

export async function initializeDatabaseIfMissing() {
  let connection;
  try {
    connection = await mysql.createConnection(config);
    await connection.end();
    return;
  } catch (error) {
    if (error.code !== "ER_BAD_DB_ERROR") throw error;
  }

  if (!/^[A-Za-z0-9_]+$/.test(config.database)) {
    throw new Error("DB_NAME hanya boleh berisi huruf, angka, dan underscore.");
  }

  connection = await mysql.createConnection({
    host: config.host,
    port: config.port,
    user: config.user,
    password: config.password,
    charset: "utf8mb4",
  });
  try {
    const [lockRows] = await connection.query(
      "SELECT GET_LOCK('basis_data_schema_bootstrap', 30) AS acquired",
    );
    if (lockRows[0].acquired !== 1) {
      throw new Error("Tidak berhasil memperoleh lock untuk inisialisasi database.");
    }

    await connection.query(
      `CREATE DATABASE IF NOT EXISTS \`${config.database}\`
       CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`,
    );
    const directory = path.dirname(fileURLToPath(import.meta.url));
    const schemaPath = path.resolve(directory, "..", "..", "database", "db_perpustakaan.sql");
    const schema = await fs.readFile(schemaPath, "utf8");
    const statements = schema
      .split(/;\s*(?:\r?\n|$)/)
      .map((statement) => statement.trim())
      .filter(
        (statement) =>
          statement &&
          !/^CREATE\s+DATABASE\b/i.test(statement) &&
          !/^USE\b/i.test(statement),
      );

    await connection.query(`USE \`${config.database}\``);
    for (const statement of statements) {
      await connection.query(statement);
    }
    console.log(`Database ${config.database} belum ada; skema dan data awal berhasil dibuat.`);
  } finally {
    try {
      await connection.query("SELECT RELEASE_LOCK('basis_data_schema_bootstrap')");
    } finally {
      await connection.end();
    }
  }
}

export async function inTransaction(work) {
  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();
    const result = await work(connection);
    await connection.commit();
    return result;
  } catch (error) {
    try {
      await connection.rollback();
    } catch (rollbackError) {
      console.error("MariaDB rollback failed:", rollbackError);
    }
    throw error;
  } finally {
    connection.release();
  }
}

export function sendDatabaseError(response, error) {
  if (["ER_BAD_DB_ERROR", "ER_DBACCESS_DENIED_ERROR"].includes(error.code)) {
    return response.status(503).json({
      errors: [
        `Database "${config.database}" belum tersedia atau akun DB tidak memiliki izin membuatnya. Jalankan database/db_perpustakaan.sql melalui Adminer.`,
      ],
    });
  }
  if (error.code === "ER_DUP_ENTRY") {
    return response.status(409).json({ errors: ["ID buku sudah digunakan."] });
  }
  if (error.code === "ER_ROW_IS_REFERENCED_2") {
    return response.status(409).json({
      errors: ["Buku tidak dapat dihapus karena memiliki riwayat peminjaman."],
    });
  }
  if (error.code === "ER_NO_REFERENCED_ROW_2") {
    return response.status(422).json({ errors: ["Anggota atau buku tidak valid."] });
  }
  console.error("MariaDB request failed:", error);
  return response.status(500).json({
    errors: ["Tidak dapat mengakses MariaDB. Periksa koneksi dan konfigurasi .env."],
  });
}
