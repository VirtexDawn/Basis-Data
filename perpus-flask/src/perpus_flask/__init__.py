from __future__ import annotations

import logging
import os
import secrets

import pymysql
from flask import Flask, abort, render_template, session

from .db import close_db


def require_csrf() -> None:
    from flask import request

    submitted = request.form.get("csrf_token", "")
    expected = session.get("_csrf_token", "")
    if not submitted or not expected or not secrets.compare_digest(submitted, expected):
        abort(400)


def database_message(error: pymysql.MySQLError) -> str:
    code = error.args[0] if error.args else 0
    if code == 1062:
        return "ID buku sudah digunakan."
    if code == 1451:
        return "Data tidak dapat dihapus karena masih memiliki riwayat peminjaman."
    if code == 1452:
        return "Anggota atau buku yang dipilih tidak ditemukan."
    logging.getLogger(__name__).exception("MariaDB operation failed", exc_info=error)
    return "Tidak dapat menyimpan data. Periksa koneksi MariaDB dan konfigurasi .env."


def create_app() -> Flask:
    from .routes.buku import bp as buku_bp
    from .routes.peminjaman import bp as peminjaman_bp

    app = Flask(__name__)
    app.config["SECRET_KEY"] = os.environ.get("SECRET_KEY") or secrets.token_hex(32)
    app.config["MAX_CONTENT_LENGTH"] = 1 * 1024 * 1024

    app.register_blueprint(buku_bp, url_prefix="/buku")
    app.register_blueprint(peminjaman_bp, url_prefix="/peminjaman")
    app.teardown_appcontext(close_db)

    @app.get("/")
    def index():
        from flask import redirect, url_for

        return redirect(url_for("buku.index"))

    @app.context_processor
    def csrf_context():
        def csrf_token() -> str:
            token = session.get("_csrf_token")
            if token is None:
                token = secrets.token_urlsafe(32)
                session["_csrf_token"] = token
            return token

        return {"csrf_token": csrf_token}

    @app.errorhandler(pymysql.MySQLError)
    def database_failure(error):
        app.logger.exception("MariaDB operation failed", exc_info=error)
        code = error.args[0] if error.args else 0
        message = (
            f'Database "{os.environ.get("DB_NAME", "db_perpustakaan")}" belum tersedia '
            "atau user DB tidak memiliki izin membuatnya. Jalankan "
            "database/db_perpustakaan.sql melalui Adminer."
            if code in {1044, 1049}
            else "MariaDB tidak dapat memproses permintaan. Periksa koneksi dan konfigurasi .env."
        )
        return (
            render_template(
                "error.html",
                message=message,
            ),
            500,
        )

    @app.errorhandler(404)
    def not_found(_error):
        return render_template("error.html", message="Halaman tidak ditemukan."), 404

    @app.errorhandler(400)
    def bad_request(_error):
        return render_template("error.html", message="Permintaan tidak valid. Muat ulang halaman lalu coba lagi."), 400

    return app
