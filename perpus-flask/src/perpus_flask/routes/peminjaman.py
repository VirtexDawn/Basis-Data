from __future__ import annotations

from datetime import date
import re

import pymysql
from flask import Blueprint, flash, redirect, render_template, request, url_for

from .. import database_message, require_csrf
from ..db import get_db

bp = Blueprint("peminjaman", __name__)


def valid_date(value: str) -> bool:
    try:
        return date.fromisoformat(value).isoformat() == value
    except ValueError:
        return False


@bp.get("/")
def index():
    status = request.args.get("status", "")
    if status not in {"dipinjam", "kembali"}:
        status = ""
    connection = get_db()
    sql = """
        SELECT p.id_pinjam, p.id_buku, a.nama, b.judul, p.tgl_pinjam,
               p.tgl_kembali, p.status,
               CASE WHEN p.status = 'dipinjam'
                    THEN GREATEST(DATEDIFF(CURDATE(), p.tgl_pinjam) - 7, 0)
                    ELSE 0 END AS hari_terlambat
        FROM peminjaman p
        INNER JOIN anggota a ON a.id_anggota = p.id_anggota
        INNER JOIN buku b ON b.id_buku = p.id_buku
    """
    params = ()
    if status:
        sql += " WHERE p.status = %s"
        params = (status,)
    sql += " ORDER BY p.tgl_pinjam DESC, p.id_pinjam DESC"
    with connection.cursor() as cursor:
        cursor.execute(sql, params)
        loans = cursor.fetchall()
        cursor.execute("SELECT id_anggota, nama FROM anggota ORDER BY id_anggota")
        members = cursor.fetchall()
        cursor.execute("SELECT id_buku, judul, stok FROM buku WHERE stok > 0 ORDER BY id_buku")
        books = cursor.fetchall()
    return render_template(
        "peminjaman/index.html",
        loans=loans,
        members=members,
        books=books,
        status=status,
        today=date.today().isoformat(),
    )


@bp.post("/tambah")
def tambah():
    require_csrf()
    member_id = request.form.get("id_anggota", "").strip().upper()
    book_id = request.form.get("id_buku", "").strip().upper()
    loan_date = request.form.get("tgl_pinjam", "").strip()
    if (
        not re.fullmatch(r"A\d{3}", member_id)
        or not re.fullmatch(r"B\d{3}", book_id)
        or not valid_date(loan_date)
    ):
        flash("Anggota, buku, dan tanggal pinjam wajib diisi dengan benar.", "danger")
        return redirect(url_for("peminjaman.index"), code=303)

    connection = get_db()
    try:
        connection.begin()
        with connection.cursor() as cursor:
            cursor.execute("SELECT stok FROM buku WHERE id_buku = %s FOR UPDATE", (book_id,))
            book = cursor.fetchone()
            if book is None or book["stok"] < 1:
                connection.rollback()
                flash("Stok buku habis atau buku tidak ditemukan.", "danger")
                return redirect(url_for("peminjaman.index"), code=303)
            cursor.execute(
                """
                INSERT INTO peminjaman (id_anggota, id_buku, tgl_pinjam, status)
                VALUES (%s, %s, %s, 'dipinjam')
                """,
                (member_id, book_id, loan_date),
            )
            cursor.execute("UPDATE buku SET stok = stok - 1 WHERE id_buku = %s", (book_id,))
        connection.commit()
        flash("Peminjaman berhasil dicatat.", "success")
    except pymysql.MySQLError as error:
        connection.rollback()
        flash(database_message(error), "danger")
    return redirect(url_for("peminjaman.index"), code=303)


@bp.post("/<int:id_pinjam>/kembalikan")
def kembalikan(id_pinjam: int):
    require_csrf()
    connection = get_db()
    try:
        connection.begin()
        with connection.cursor() as cursor:
            cursor.execute(
                "SELECT id_buku, status FROM peminjaman WHERE id_pinjam = %s FOR UPDATE",
                (id_pinjam,),
            )
            loan = cursor.fetchone()
            if loan is None or loan["status"] != "dipinjam":
                connection.rollback()
                flash("Transaksi tidak ditemukan atau sudah dikembalikan.", "danger")
                return redirect(url_for("peminjaman.index"), code=303)
            cursor.execute(
                "UPDATE peminjaman SET status = 'kembali', tgl_kembali = CURDATE() WHERE id_pinjam = %s",
                (id_pinjam,),
            )
            cursor.execute("UPDATE buku SET stok = stok + 1 WHERE id_buku = %s", (loan["id_buku"],))
        connection.commit()
        flash("Buku berhasil dikembalikan.", "success")
    except pymysql.MySQLError as error:
        connection.rollback()
        flash(database_message(error), "danger")
    return redirect(url_for("peminjaman.index"), code=303)


@bp.post("/<int:id_pinjam>/hapus")
def hapus(id_pinjam: int):
    require_csrf()
    connection = get_db()
    try:
        connection.begin()
        with connection.cursor() as cursor:
            cursor.execute(
                "SELECT id_buku, status FROM peminjaman WHERE id_pinjam = %s FOR UPDATE",
                (id_pinjam,),
            )
            loan = cursor.fetchone()
            if loan is None:
                connection.rollback()
                flash("Transaksi tidak ditemukan.", "danger")
                return redirect(url_for("peminjaman.index"), code=303)
            if loan["status"] == "dipinjam":
                cursor.execute("UPDATE buku SET stok = stok + 1 WHERE id_buku = %s", (loan["id_buku"],))
            cursor.execute("DELETE FROM peminjaman WHERE id_pinjam = %s", (id_pinjam,))
        connection.commit()
        flash("Transaksi berhasil dihapus.", "success")
    except pymysql.MySQLError as error:
        connection.rollback()
        flash(database_message(error), "danger")
    return redirect(url_for("peminjaman.index"), code=303)
