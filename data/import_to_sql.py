"""Load the full Kaggle churn dataset into the SQLite database.

Creates a `customers` table in data/churnguard.db containing every row from
churn_train.csv and churn_test.csv (~505k customers), tagged with which
file it came from. Re-runnable: drops and rebuilds the table each time.

Usage:  python data/import_to_sql.py
"""
import os
import sqlite3

import pandas as pd

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
DB_PATH = os.path.join(BASE_DIR, "churnguard.db")


def main():
    frames = []
    for filename, split in [("churn_train.csv", "train"), ("churn_test.csv", "test")]:
        df = pd.read_csv(os.path.join(BASE_DIR, filename))
        df["SourceFile"] = split
        frames.append(df)
        print(f"Loaded {filename}: {len(df):,} rows")

    customers = pd.concat(frames, ignore_index=True)

    with sqlite3.connect(DB_PATH) as conn:
        customers.to_sql("customers", conn, if_exists="replace", index=False, chunksize=10_000)
        cur = conn.cursor()
        cur.execute("CREATE INDEX IF NOT EXISTS ix_customers_id ON customers (CustomerID)")
        cur.execute("CREATE INDEX IF NOT EXISTS ix_customers_churn ON customers (Churn)")
        cur.execute("CREATE INDEX IF NOT EXISTS ix_customers_contract ON customers (ContractLength)")
        total = cur.execute("SELECT COUNT(*) FROM customers").fetchone()[0]

    print(f"Imported {total:,} customers into {DB_PATH} (table: customers)")


if __name__ == "__main__":
    main()
