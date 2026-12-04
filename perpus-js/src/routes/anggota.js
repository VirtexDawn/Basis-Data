import { Router } from "express";
import { pool, sendDatabaseError } from "../db.js";

const router = Router();

router.get("/", async (_request, response) => {
  try {
    const [rows] = await pool.execute(
      "SELECT id_anggota, nama FROM anggota ORDER BY id_anggota",
    );
    response.json(rows);
  } catch (error) {
    sendDatabaseError(response, error);
  }
});

export default router;
