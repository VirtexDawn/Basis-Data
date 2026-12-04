from __future__ import annotations

import os
from pathlib import Path
import re

import pymysql
from flask import g
from pymysql.cursors import DictCursor


def _connection_options(include_database: bool = True) -> dict:
    options = {
        "host": os.environ.get("DB_HOST", "host.docker.internal"),
        "port": int(os.environ.get("DB_PORT", "3306")),
        "user": os.environ.get("DB_USER", "root"),
        "password": os.environ.get("DB_PASSWORD", ""),
        "charset": "utf8mb4",
        "cursorclass": DictCursor,
        "autocommit": False,
        "connect_timeout": 5,
    }
    if include_database:
        options["database"] = os.environ.get("DB_NAME", "db_perpustakaan")
    return options


def _initialize_missing_database() -> None:
    database = os.environ.get("DB_NAME", "db_perpustakaan")
    if not re.fullmatch(r"[A-Za-z0-9_]+", database):
        raise pymysql.OperationalError(
            1049, "DB_NAME hanya boleh berisi huruf, angka, dan underscore."
        )

    connection = pymysql.connect(**_connection_options(include_database=False))
    try:
        with connection.cursor() as cursor:
            cursor.execute("SELECT GET_LOCK('basis_data_schema_bootstrap', 30) AS acquired")
            if cursor.fetchone()["acquired"] != 1:
                raise pymysql.OperationalError(
                    1205, "Tidak berhasil memperoleh lock untuk inisialisasi database."
                )
            cursor.execute(
                f"CREATE DATABASE IF NOT EXISTS `{database}` "
                "CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci"
            )
            cursor.execute(f"USE `{database}`")

            schema_path = Path(__file__).resolve().parents[3] / "database" / "db_perpustakaan.sql"
            schema = schema_path.read_text(encoding="utf-8")
            for statement in schema.split(";"):
                statement = statement.strip()
                if (
                    not statement
                    or re.match(r"^CREATE\s+DATABASE\b", statement, re.IGNORECASE)
                    or re.match(r"^USE\b", statement, re.IGNORECASE)
                ):
                    continue
                cursor.execute(statement)
        connection.commit()
    except Exception as error:
        connection.rollback()
        raise pymysql.OperationalError(
            1049,
            f"Database '{database}' belum ada dan gagal dibuat otomatis. "
            "Jalankan database/db_perpustakaan.sql melalui Adminer; "
            "user DB perlu izin CREATE DATABASE.",
        ) from error
    finally:
        try:
            with connection.cursor() as cursor:
                cursor.execute("SELECT RELEASE_LOCK('basis_data_schema_bootstrap')")
        finally:
            connection.close()


def get_db():
    if "db" not in g:
        try:
            g.db = pymysql.connect(**_connection_options())
        except pymysql.OperationalError as error:
            if not error.args or error.args[0] != 1049:
                raise
            _initialize_missing_database()
            g.db = pymysql.connect(**_connection_options())
    return g.db


def close_db(_error=None) -> None:
    connection = g.pop("db", None)
    if connection is not None:
        connection.close()
