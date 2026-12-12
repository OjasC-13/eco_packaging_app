"""SQLite storage for B2B eco-packaging orders and leads."""

import os
import sqlite3
from datetime import datetime, timezone
from pathlib import Path
from typing import Dict, List, Optional


BASE_DIR = Path(__file__).resolve().parent
DATA_DIR = BASE_DIR / "data"
DB_PATH = DATA_DIR / "orders.db"

VALID_STATUSES = ("New Lead", "Quoted", "Advance Paid", "In Production", "Delivered")


def _connect() -> sqlite3.Connection:
    DATA_DIR.mkdir(parents=True, exist_ok=True)
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    return conn


def init_db() -> None:
    """Create the orders table if it does not already exist."""
    with _connect() as conn:
        conn.execute(
            """
            CREATE TABLE IF NOT EXISTS orders (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                order_code TEXT NOT NULL UNIQUE,
                created_at TEXT NOT NULL,
                customer_name TEXT NOT NULL,
                shop_name TEXT NOT NULL,
                business_type TEXT NOT NULL,
                city TEXT NOT NULL,
                phone TEXT NOT NULL,
                product_id TEXT NOT NULL,
                product_name TEXT NOT NULL,
                size TEXT NOT NULL,
                quantity INTEGER NOT NULL,
                custom_print INTEGER NOT NULL,
                print_colors INTEGER NOT NULL,
                kraft_color TEXT NOT NULL,
                ink_color TEXT NOT NULL,
                tagline TEXT NOT NULL,
                unit_price_inr REAL NOT NULL,
                subtotal_inr REAL NOT NULL,
                gst_amount_inr REAL NOT NULL,
                total_payable_inr REAL NOT NULL,
                advance_50_percent_inr REAL NOT NULL,
                estimated_founder_profit_inr REAL NOT NULL,
                status TEXT NOT NULL DEFAULT 'New Lead',
                notes TEXT DEFAULT ''
            )
            """
        )
        conn.commit()


def create_order(record: Dict) -> Dict:
    """Insert a new order/lead and return the stored row with generated order_code."""
    now_utc = datetime.now(timezone.utc)
    timestamp_iso = now_utc.strftime("%Y-%m-%d %H:%M UTC")
    with _connect() as conn:
        cur = conn.execute(
            """
            INSERT INTO orders (
                order_code, created_at, customer_name, shop_name, business_type,
                city, phone, product_id, product_name, size, quantity,
                custom_print, print_colors, kraft_color, ink_color, tagline,
                unit_price_inr, subtotal_inr, gst_amount_inr, total_payable_inr,
                advance_50_percent_inr, estimated_founder_profit_inr, status, notes
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                "TEMP",
                timestamp_iso,
                record["customer_name"],
                record["shop_name"],
                record["business_type"],
                record["city"],
                record["phone"],
                record["product_id"],
                record["product_name"],
                record["size"],
                record["quantity"],
                1 if record["custom_print"] else 0,
                record["print_colors"],
                record["kraft_color"],
                record["ink_color"],
                record["tagline"],
                record["unit_price_inr"],
                record["subtotal_inr"],
                record["gst_amount_inr"],
                record["total_payable_inr"],
                record["advance_50_percent_inr"],
                record["estimated_founder_profit_inr"],
                "New Lead",
                record.get("notes", ""),
            ),
        )
        row_id = cur.lastrowid
        order_code = f"MH-{now_utc.strftime('%y%m')}-{row_id:04d}"
        conn.execute("UPDATE orders SET order_code = ? WHERE id = ?", (order_code, row_id))
        conn.commit()

        row = conn.execute("SELECT * FROM orders WHERE id = ?", (row_id,)).fetchone()
        return dict(row)


def list_orders() -> List[Dict]:
    """Return all orders newest first."""
    with _connect() as conn:
        rows = conn.execute("SELECT * FROM orders ORDER BY id DESC").fetchall()
        return [dict(r) for r in rows]


def update_order_status(order_id: int, status: str) -> Optional[Dict]:
    """Update status of an existing order."""
    if status not in VALID_STATUSES:
        raise ValueError(f"Invalid status. Must be one of: {', '.join(VALID_STATUSES)}")
    with _connect() as conn:
        cur = conn.execute("UPDATE orders SET status = ? WHERE id = ?", (status, order_id))
        conn.commit()
        if cur.rowcount == 0:
            return None
        row = conn.execute("SELECT * FROM orders WHERE id = ?", (order_id,)).fetchone()
        return dict(row)
