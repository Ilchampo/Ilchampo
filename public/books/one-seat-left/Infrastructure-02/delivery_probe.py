"""Try the six B7 cases with SQLite and private files in a temporary directory.
Usage: python3 Infrastructure-02/delivery_probe.py
Python 3.9+. No network, external packages, real PDFs, customer data or email.
"""
from contextlib import closing
from pathlib import Path
from tempfile import TemporaryDirectory
import sqlite3

PUBLISH = """UPDATE ticket SET live = ?
             WHERE booking = 817 AND version = ?
             AND cancelled = 0 AND live IS NULL"""


def initialize(db):
    db.executescript("""
        CREATE TABLE ticket(booking INTEGER PRIMARY KEY, version INTEGER NOT NULL,
                            cancelled INTEGER NOT NULL, live INTEGER);
        CREATE TABLE outbox(event TEXT PRIMARY KEY, version INTEGER NOT NULL);
    """)
    with db:
        db.execute("INSERT INTO ticket VALUES(817, 1, 0, NULL)")
        db.execute("INSERT INTO outbox VALUES('E42', 1)")


def upload(directory, version):
    target = directory / f"817-v{version}.txt"
    # Each version has deterministic test bytes. This is not a real PDF.
    payload = f"Main Hall / booking 817 / B7 / version {version}".encode("ascii")
    try:
        with target.open("xb") as out:
            out.write(payload)
        return "created"
    except FileExistsError:
        if target.read_bytes() != payload:
            raise ValueError("A stored version has different bytes. Stop and reconcile.")
        return "reused"


def publish(db, version):
    with db:
        changed = db.execute(PUBLISH, (version, version)).rowcount
        if changed:
            return "published"
        current, void, live = db.execute(
            "SELECT version,cancelled,live FROM ticket WHERE booking=817").fetchone()
        if void or current != version:
            return "obsolete"
        if live == version:
            return "already ready"
        raise RuntimeError("Unexpected state. Investigate before acknowledging.")


def run(case, directory):
    path = directory / "ticket.sqlite"
    with closing(sqlite3.connect(path)) as db:
        initialize(db)
        actions = ["committed"]
        if case != 1:
            actions.append(upload(directory, 1))
        if case == 2:
            actions.append(publish(db, 1))
        if case == 4:
            db.close()  # Restart after upload and before recording completion.
            with closing(sqlite3.connect(path)) as retry:
                actions.extend([upload(directory, 1), publish(retry, 1), publish(retry, 1)])
                assert actions[-3:] == ["reused", "published", "already ready"]
        if case == 5:
            with db:
                db.execute("UPDATE ticket SET cancelled=1,live=NULL WHERE booking=817")
            actions.append(publish(db, 1))
            assert actions[-1] == "obsolete"
        if case == 6:
            with db:
                db.execute("UPDATE ticket SET version=2,live=NULL WHERE booking=817")
                db.execute("INSERT INTO outbox VALUES('E43', 2)")
            actions.extend([upload(directory, 2), publish(db, 2), publish(db, 1)])
            assert actions[-2:] == ["published", "obsolete"]
    with closing(sqlite3.connect(path)) as check:
        version, void, live = check.execute("SELECT version,cancelled,live FROM ticket").fetchone()
        assert live is None or (live == version and not void)
        assert check.execute("SELECT COUNT(*) FROM outbox").fetchone()[0] == version
        state = "Void" if void else "Ready" if live else "Pending"
        return (state, len(list(directory.glob("817-v*.txt"))), live or 0), actions


def main():
    book = [("Pending", 0, 0), ("Ready", 1, 1), ("Pending", 1, 0),
            ("Ready", 1, 1), ("Void", 1, 0), ("Ready", 2, 2)]
    print("Case   State     Files   Live    Actions")
    for i, expected in enumerate(book, 1):
        with TemporaryDirectory(prefix="b7-demo-") as folder:
            result, trace = run(i, Path(folder))
            print(f"{i:4}   {result[0]:9} {result[1]:3}    {result[2]:3}     " + ", ".join(trace))
            assert result == expected
    print("All cases match. Local files model complete, sequential uploads only.")


if __name__ == "__main__":
    main()

