import sys
import os

# Add backend directory to path
sys.path.append(os.path.abspath(os.path.join(os.path.dirname(__file__), '../backend')))

from app.risk_analysis import analyze_risks

def test_risk_analysis():
    print("Testing Risk Analysis Logic...")

    # Case 1: Safe Medicine
    print("\nCase 1: Safe Medicine")
    meds_safe = [{"name": "Vitamin C"}]
    profile_safe = {"allergies": [], "conditions": []}
    result_safe = analyze_risks(meds_safe, profile_safe)
    print(f"Safety Summary: {result_safe.get('safety_summary')}")
    assert "SAFE TO USE" in result_safe.get('safety_summary', ""), "Failed: Should be safe"

    # Case 2: Allergy Alert
    print("\nCase 2: Allergy Alert")
    meds_allergy = [{"name": "Ibuprofen"}]
    profile_allergy = {"allergies": ["Ibuprofen"], "conditions": []}
    result_allergy = analyze_risks(meds_allergy, profile_allergy)
    print(f"Safety Summary: {result_allergy.get('safety_summary')}")
    assert "CAUTION" in result_allergy.get('safety_summary', ""), "Failed: Should be caution"
    assert len([a for a in result_allergy['alerts'] if a['type'] == 'allergy']) > 0, "Failed: Should have allergy alert"

    # Case 3: Condition Warning
    print("\nCase 3: Condition Warning")
    meds_condition = [{"name": "Ibuprofen"}]
    profile_condition = {"allergies": [], "conditions": ["Hypertension"]}
    result_condition = analyze_risks(meds_condition, profile_condition)
    print(f"Safety Summary: {result_condition.get('safety_summary')}")
    assert "CAUTION" in result_condition.get('safety_summary', ""), "Failed: Should be caution"
    assert len([a for a in result_condition['alerts'] if a['type'] == 'condition_interaction']) > 0, "Failed: Should have condition alert"

    print("\n✅ All tests passed!")

if __name__ == "__main__":
    test_risk_analysis()
