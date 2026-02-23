import sys
import os

# Add backend to path
sys.path.append(os.path.abspath(os.path.join(os.path.dirname(__file__), '../backend')))

try:
    print("Attempting to import app.database...")
    from app.database import create_db_and_tables, engine
    print("Import successful.")

    print("Attempting to create tables...")
    create_db_and_tables()
    print("Tables created successfully.")
    
    print(f"Database path: {engine.url}")

except Exception as e:
    print(f"❌ Error: {e}")
    import traceback
    traceback.print_exc()
