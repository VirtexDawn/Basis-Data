from __future__ import annotations

import re

import pymysql
from flask import Blueprint, flash, redirect, render_template, request, url_for

from .. import database_message, require_csrf
from ..db import get_db

bp = Blueprint("buku", __name__)


def book_input(source) -> dict[str, str]:
    return {
        "id_buku": source.get("id_buku", "").strip().upper(),
        "judul": source.get("judul", "").strip(),
        "pengarang": source.get("pengarang", "").strip(),
        "penerbit": source.get("penerbit", "").strip(),
        "tahun_terbit": source.get("tahun_terbit", "").strip(),
        "stok": source.get("stok", "0").strip(),
    }


def validate_book(book: dict[str, str], editing: bool = False) -> list[str]:
    errors = []
    if not editing and not re.fullmatch(r"B\d{3}", book["id_buku"]):
        errors.append("ID buku harus berformat Bxxx, contoh B008.")
    if not book["judul"] or len(book["judul"]) > 100:
        errors.append("Judul wajib diisi dan maksimal 100 karakter.")
    if not book["pengarang"] or len(book["pengarang"]) > 50:
        errors.append("Pengarang wajib diisi dan maksimal 50 karakter.")
    if len(book["penerbit"]) > 50:
        errors.append("Penerbit maksimal 50 karakter.")
    if book["tahun_terbit"] and not re.fullmatch(r"\d{1,4}", book["tahun_terbit"]):
        errors.append("Tahun terbit harus berupa angka.")
    if not re.fullmatch(r"\d+", book["stok"]):
        errors.append("Stok harus berupa bilangan bulat minimal 0.")
    return errors


@bp.get("/")
def index():
    query = request.args.get("q", "").strip()
    connection = get_db()
    with connection.cursor() as cursor:
        cursor.execute(
            """
            SELECT id_buku, judul, pengarang, penerbit, tahun_terbit, stok
            FROM buku
            WHERE judul LIKE %s OR pengarang LIKE %s
            ORDER BY id_buku
            """,
            (f"%{query}%", f"%{query}%"),
        )
        books = cursor.fetchall()
    return render_template("buku/index.html", books=books, query=query)


@bp.route("/tambah", methods=["GET", "POST"])
def tambah():
    book = book_input({})
    errors = []
    if request.method == "POST":
        require_csrf()
        book = book_input(request.form)
        errors = validate_book(book)
        if not errors:
            connection = get_db()
            try:
                with connection.cursor() as cursor:
                    cursor.execute(
                        """
                        INSERT INTO buku
                            (id_buku, judul, pengarang, penerbit, tahun_terbit, stok)
                        VALUES (%s, %s, %s, %s, %s, %s)
                        """,
                        (
                            book["id_buku"],
                            book["judul"],
                            book["pengarang"],
                            book["penerbit"] or None,
                            int(book["tahun_terbit"]) if book["tahun_terbit"] else None,
                            int(book["stok"]),
                        ),
                    )
                connection.commit()
                flash("Buku berhasil ditambahkan.", "success")
                return redirect(url_for("buku.index"), code=303)
            except pymysql.MySQLError as error:
                connection.rollback()
                errors.append(database_message(error))
    return render_template("buku/form.html", book=book, errors=errors, editing=False)


@bp.route("/<id_buku>/edit", methods=["GET", "POST"])
def edit(id_buku: str):
    connection = get_db()
    with connection.cursor() as cursor:
        cursor.execute("SELECT * FROM buku WHERE id_buku = %s", (id_buku.upper(),))
        existing = cursor.fetchone()
    if existing is None:
        flash("Buku tidak ditemukan.", "danger")
        return redirect(url_for("buku.index"), code=303)

    errors = []
    book = {key: "" if value is None else str(value) for key, value in existing.items()}
    if request.method == "POST":
        require_csrf()
        submitted = book_input(request.form)
        submitted["id_buku"] = id_buku.upper()
        errors = validate_book(submitted, editing=True)
        if not errors:
            try:
                with connection.cursor() as cursor:
                    cursor.execute(
                        """
                        UPDATE buku
                        SET judul = %s, pengarang = %s, penerbit = %s,
                            tahun_terbit = %s, stok = %s
                        WHERE id_buku = %s
                        """,
                        (
                            submitted["judul"],
                            submitted["pengarang"],
                            submitted["penerbit"] or None,
                            int(submitted["tahun_terbit"]) if submitted["tahun_terbit"] else None,
                            int(submitted["stok"]),
                            id_buku.upper(),
                        ),
                    )
                connection.commit()
                flash("Data buku berhasil diperbarui.", "success")
                return redirect(url_for("buku.index"), code=303)
            except pymysql.MySQLError as error:
                connection.rollback()
                errors.append(database_message(error))
        book.update(submitted)
    return render_template("buku/form.html", book=book, errors=errors, editing=True)


@bp.post("/<id_buku>/hapus")
def hapus(id_buku: str):
    require_csrf()
    connection = get_db()
    try:
        with connection.cursor() as cursor:
            cursor.execute("DELETE FROM buku WHERE id_buku = %s", (id_buku.upper(),))
            deleted = cursor.rowcount
        connection.commit()
        flash("Buku berhasil dihapus." if deleted else "Buku tidak ditemukan.", "success" if deleted else "danger")
    except pymysql.MySQLError as error:
        connection.rollback()
        flash(database_message(error), "danger")
    return redirect(url_for("buku.index"), code=303)
