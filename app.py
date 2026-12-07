
from flask import Flask, render_template, request, jsonify
import sqlite3
from pathlib import Path
from datetime import datetime

# ==========================================
# SAFESHE - FLASK APPLICATION
# ==========================================

app = Flask(__name__)

BASE_DIR = Path(__file__).resolve().parent
DATABASE = BASE_DIR / "database.db"


# ==========================================
# DATABASE CONNECTION
# ==========================================

def get_db_connection():
    connection = sqlite3.connect(DATABASE)
    connection.row_factory = sqlite3.Row
    return connection


# ==========================================
# CREATE DATABASE TABLES
# ==========================================

def init_db():

    connection = get_db_connection()

    connection.execute("""
        CREATE TABLE IF NOT EXISTS contacts (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            name TEXT NOT NULL,
            phone TEXT NOT NULL
        )
    """)

    connection.execute("""
        CREATE TABLE IF NOT EXISTS emergencies (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            latitude REAL,
            longitude REAL,
            accuracy REAL,
            status TEXT NOT NULL,
            created_at TEXT NOT NULL,
            ended_at TEXT
        )
    """)

    connection.commit()
    connection.close()

    print("SafeShe database initialized successfully!")


# ==========================================
# HOME PAGE
# ==========================================

@app.route("/")
def home():
    return render_template("index.html")


# ==========================================
# MANAGE CONTACTS PAGE
# ==========================================

@app.route("/contacts")
def contacts_page():
    return render_template("contacts.html")


# ==========================================
# EMERGENCY HISTORY PAGE
# ==========================================

@app.route("/history")
def history_page():
    return render_template("history.html")


# ==========================================
# GET ALL EMERGENCY CONTACTS
# ==========================================

@app.route("/api/contacts", methods=["GET"])
def get_contacts():

    connection = get_db_connection()

    contacts = connection.execute(
        "SELECT * FROM contacts ORDER BY id DESC"
    ).fetchall()

    connection.close()

    return jsonify([dict(contact) for contact in contacts])


# ==========================================
# ADD NEW EMERGENCY CONTACT
# ==========================================

@app.route("/api/contacts", methods=["POST"])
def add_contact():

    data = request.get_json(silent=True) or {}

    name = str(data.get("name", "")).strip()
    phone = str(data.get("phone", "")).strip()

    if not name or not phone:
        return jsonify({
            "error": "Please enter both name and phone number."
        }), 400

    if len(phone) > 20:
        return jsonify({
            "error": "Please enter a valid phone number."
        }), 400

    connection = get_db_connection()

    cursor = connection.execute(
        "INSERT INTO contacts (name, phone) VALUES (?, ?)",
        (name, phone)
    )

    connection.commit()

    contact_id = cursor.lastrowid

    connection.close()

    return jsonify({
        "message": "Contact saved successfully!",
        "id": contact_id,
        "name": name,
        "phone": phone
    }), 201


# ==========================================
# DELETE EMERGENCY CONTACT
# ==========================================

@app.route("/api/contacts/<int:contact_id>", methods=["DELETE"])
def delete_contact(contact_id):

    connection = get_db_connection()

    cursor = connection.execute(
        "DELETE FROM contacts WHERE id = ?",
        (contact_id,)
    )

    connection.commit()
    connection.close()

    if cursor.rowcount == 0:
        return jsonify({
            "error": "Contact not found."
        }), 404

    return jsonify({
        "message": "Contact deleted successfully!"
    })


# ==========================================
# ACTIVATE SOS
# SAVE EMERGENCY IMMEDIATELY
# ==========================================

@app.route("/api/emergency", methods=["POST"])
def create_emergency():

    created_at = datetime.now().astimezone().isoformat()

    connection = get_db_connection()

    cursor = connection.execute(
        """
        INSERT INTO emergencies
        (latitude, longitude, accuracy, status, created_at)
        VALUES (?, ?, ?, ?, ?)
        """,
        (None, None, None, "ACTIVE", created_at)
    )

    connection.commit()

    emergency_id = cursor.lastrowid

    connection.close()

    return jsonify({
        "message": "SOS activated successfully!",
        "emergency_id": emergency_id,
        "status": "ACTIVE"
    }), 201


# ==========================================
# UPDATE GPS LOCATION AFTER SOS
# ==========================================

@app.route(
    "/api/emergency/<int:emergency_id>/location",
    methods=["POST"]
)
def update_emergency_location(emergency_id):

    data = request.get_json(silent=True) or {}

    try:
        latitude = float(data["latitude"])
        longitude = float(data["longitude"])
        accuracy = float(data["accuracy"])

    except (KeyError, TypeError, ValueError):
        return jsonify({
            "error": "Invalid location data."
        }), 400

    if not (-90 <= latitude <= 90):
        return jsonify({"error": "Invalid latitude."}), 400

    if not (-180 <= longitude <= 180):
        return jsonify({"error": "Invalid longitude."}), 400

    if accuracy < 0:
        return jsonify({"error": "Invalid accuracy."}), 400

    connection = get_db_connection()

    cursor = connection.execute(
        """
        UPDATE emergencies
        SET latitude = ?, longitude = ?, accuracy = ?
        WHERE id = ? AND status = 'ACTIVE'
        """,
        (latitude, longitude, accuracy, emergency_id)
    )

    connection.commit()
    connection.close()

    if cursor.rowcount == 0:
        return jsonify({
            "error": "Active emergency not found."
        }), 404

    return jsonify({
        "message": "GPS location updated successfully!"
    })


# ==========================================
# END SOS EMERGENCY
# ==========================================

@app.route(
    "/api/emergency/<int:emergency_id>/end",
    methods=["POST"]
)
def end_emergency(emergency_id):

    ended_at = datetime.now().astimezone().isoformat()

    connection = get_db_connection()

    cursor = connection.execute(
        """
        UPDATE emergencies
        SET status = ?, ended_at = ?
        WHERE id = ? AND status = 'ACTIVE'
        """,
        ("ENDED", ended_at, emergency_id)
    )

    connection.commit()
    connection.close()

    if cursor.rowcount == 0:
        return jsonify({
            "error": "Active emergency not found."
        }), 404

    return jsonify({
        "message": "Emergency ended successfully!"
    })


# ==========================================
# GET EMERGENCY HISTORY
# ==========================================

@app.route("/api/history", methods=["GET"])
def get_history():

    connection = get_db_connection()

    emergencies = connection.execute(
        """
        SELECT *
        FROM emergencies
        ORDER BY id DESC
        """
    ).fetchall()

    connection.close()

    return jsonify([
        dict(emergency) for emergency in emergencies
    ])


# ==========================================
# RUN APPLICATION
# ==========================================

if __name__ == "__main__":

    init_db()

    print("SafeShe server is starting...")
    print("Open: http://127.0.0.1:5000")

    app.run(
        host="127.0.0.1",
        port=5000,
        debug=True
    )

if __name__ == "__main__":
    init_db()

    import os

    app.run(
        host="0.0.0.0",
        port=int(os.environ.get("PORT", 5000)),
        debug=False
    )
