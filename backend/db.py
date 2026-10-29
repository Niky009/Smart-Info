import os
import sqlite3

# Path to SQLite database file in the same directory as this file
DB_PATH = os.path.join(os.path.dirname(__file__), "smartinfo.db")


def get_db():
    """Connect to SQLite and return connection with dictionary-like row access."""
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    return conn


def create_database():
    """Create students and documents tables if they do not exist."""
    conn = get_db()
    cursor = conn.cursor()

    # Table 1: Students
    cursor.execute("""
    CREATE TABLE IF NOT EXISTS students (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL,
        enrollment_no TEXT UNIQUE NOT NULL,
        email TEXT UNIQUE NOT NULL,
        password TEXT NOT NULL,
        branch TEXT NOT NULL,
        semester INTEGER NOT NULL
    )
    """)

    # Table 2: Documents with extracted fields for guidance & comparison
    cursor.execute("""
    CREATE TABLE IF NOT EXISTS documents (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        title TEXT NOT NULL,
        category TEXT DEFAULT 'General',
        file_name TEXT NOT NULL,
        uploaded_by INTEGER,
        upload_date TEXT,
        full_text TEXT,
        deadline TEXT,
        eligible_branch TEXT,
        eligible_semester TEXT,
        action TEXT,
        FOREIGN KEY (uploaded_by) REFERENCES students(id)
    )
    """)

    # Ensure columns exist even if database was created by an older version
    existing_cols = [col[1] for col in cursor.execute("PRAGMA table_info(documents)").fetchall()]
    new_cols = [
        ("deadline", "TEXT"),
        ("eligible_branch", "TEXT"),
        ("eligible_semester", "TEXT"),
        ("action", "TEXT")
    ]
    for col_name, col_type in new_cols:
        if col_name not in existing_cols:
            cursor.execute(f"ALTER TABLE documents ADD COLUMN {col_name} {col_type}")

    conn.commit()
    conn.close()


if __name__ == "__main__":
    create_database()
    print("Database tables created successfully at:", DB_PATH)