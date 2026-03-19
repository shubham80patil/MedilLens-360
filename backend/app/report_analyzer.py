"""
Medical Report Analyzer for MediLens-360
Uses Google Gemini to extract text from medical reports and generate analysis summaries.
Supports PDF and image-based reports (text-based medical reports only).
"""

import google.generativeai as genai
from PIL import Image
import io
import os
import json
import sys
from dotenv import load_dotenv

load_dotenv()

GOOGLE_API_KEY = os.getenv("GOOGLE_API_KEY")
if GOOGLE_API_KEY:
    genai.configure(api_key=GOOGLE_API_KEY)
else:
    print("WARNING: GOOGLE_API_KEY not found. Report analysis will fail.", file=sys.stderr)


def extract_text_from_pdf(pdf_bytes: bytes) -> str:
    """Extract text from a PDF file using PyPDF2."""
    try:
        import PyPDF2
        reader = PyPDF2.PdfReader(io.BytesIO(pdf_bytes))
        text_parts = []
        for page in reader.pages:
            page_text = page.extract_text()
            if page_text:
                text_parts.append(page_text)
        return "\n".join(text_parts)
    except Exception as e:
        print(f"[Report Analyzer] PDF text extraction failed: {e}", file=sys.stderr)
        return ""


def extract_text_from_report_image(image_bytes: bytes) -> str:
    """Extract text from a medical report image using Gemini Vision."""
    if not GOOGLE_API_KEY:
        return ""

    try:
        image = Image.open(io.BytesIO(image_bytes))
        model = genai.GenerativeModel('gemini-flash-latest')

        prompt = """
        You are a medical document reader. Extract ALL text from this medical report image.
        This could be a blood test report, MRI report, CT scan report, or any other medical document.
        
        Extract the text exactly as written, preserving the structure (headers, values, units, reference ranges).
        Return ONLY the extracted text, no commentary.
        """

        response = model.generate_content([prompt, image])

        if response.usage_metadata:
            print(f"\n[Report OCR Token Usage] Input: {response.usage_metadata.prompt_token_count}, "
                  f"Output: {response.usage_metadata.candidates_token_count}, "
                  f"Total: {response.usage_metadata.total_token_count}", file=sys.stderr)

        return response.text.strip()

    except Exception as e:
        print(f"[Report Analyzer] Image text extraction failed: {e}", file=sys.stderr)
        return ""


def analyze_medical_report(extracted_text: str) -> dict:
    """
    Analyze extracted medical report text using Gemini.
    Returns report type classification and a structured summary focusing on abnormalities.
    """
    if not GOOGLE_API_KEY:
        return {
            "report_type": "Other",
            "summary": "⚠️ Google API Key is missing. Cannot analyze report.",
        }

    if not extracted_text or len(extracted_text.strip()) < 10:
        return {
            "report_type": "Other",
            "summary": "Could not extract sufficient text from the report for analysis.",
        }

    try:
        model = genai.GenerativeModel('gemini-flash-latest')

        prompt = f"""
        You are an expert medical report analyst. Analyze the following medical report text and provide:

        1. **Report Type**: Classify as one of: "Blood Test Report", "MRI Report", "CT Scan Report", or "Other Medical Report"
        2. **Summary**: A concise but comprehensive analysis focusing on:
           - Key findings
           - Any ABNORMAL values (highlight these clearly with ⚠️)
           - Red flags or concerning results
           - Normal findings can be mentioned briefly
           - Use bullet points for clarity

        Return ONLY a JSON object with this exact structure:
        {{
            "report_type": "Blood Test Report",
            "summary": "## Key Findings\\n\\n- ⚠️ **Hemoglobin**: 9.2 g/dL (LOW - Normal: 12-16 g/dL)\\n- ✅ **WBC**: 7,500 /μL (Normal)\\n\\n## Red Flags\\n- Low hemoglobin suggests possible anemia..."
        }}

        Do not include markdown formatting (like ```json). Just the raw JSON.
        Make the summary detailed but focused on what matters clinically.

        MEDICAL REPORT TEXT:
        {extracted_text}
        """

        response = model.generate_content(prompt)

        if response.usage_metadata:
            print(f"\n[Report Analysis Token Usage] Input: {response.usage_metadata.prompt_token_count}, "
                  f"Output: {response.usage_metadata.candidates_token_count}, "
                  f"Total: {response.usage_metadata.total_token_count}", file=sys.stderr)

        text_response = response.text.replace('```json', '').replace('```', '').strip()
        result = json.loads(text_response)

        return {
            "report_type": result.get("report_type", "Other Medical Report"),
            "summary": result.get("summary", "Analysis completed but no summary generated."),
        }

    except json.JSONDecodeError:
        # If Gemini didn't return valid JSON, use the raw text as summary
        return {
            "report_type": "Other Medical Report",
            "summary": response.text.strip() if 'response' in dir() else "Failed to parse analysis results.",
        }
    except Exception as e:
        print(f"[Report Analyzer] Analysis failed: {e}", file=sys.stderr)
        return {
            "report_type": "Other",
            "summary": f"Error analyzing report: {str(e)}",
        }
