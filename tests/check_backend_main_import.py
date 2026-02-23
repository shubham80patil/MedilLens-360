import sys
import os

# Add backend to path
sys.path.append(os.path.abspath(os.path.join(os.path.dirname(__file__), '../backend')))

try:
    print("Attempting to import app.main...")
    from app.main import app
    print("Import successful.")
    print("App created:", app)

except Exception as e:
    print(f"❌ Error: {e}")
    import traceback
    traceback.print_exc()
