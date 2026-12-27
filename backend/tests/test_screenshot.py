import zipfile
import io
from app.services.screenshot_to_code import screenshot_to_code_service

def test_screenshot_student_profile_card():
    # 1. Test student profile card explicitly or by keyword
    result = screenshot_to_code_service._generate_structured_ui("student_id.png", screen_type="student")
    assert "StudentProfileCard" in result["component_name"]
    assert "Ramya" in result["code"]
    assert "Register No" in result["code"]
    assert "101" in result["code"]
    assert "85.5%" in result["code"]
    assert "Fee Paid" in result["code"]
    assert "bg-[#a2d2e2]" in result["html_code"]

def test_screenshot_transport_prediction():
    result = screenshot_to_code_service._generate_structured_ui("transit_mockup.png", screen_type="transport")
    assert "AIPublicTransportDemandPrediction" in result["component_name"]
    assert "AI Public Transport Demand Prediction" in result["code"]
    assert "Hourly Passenger Demand" in result["code"]

def test_screenshot_custom_prompt():
    result = screenshot_to_code_service._generate_structured_ui("app.png", prompt="Food Delivery Mobile App")
    assert "Food Delivery Mobile App" in result["code"]
    assert "Food Delivery Mobile App" in result["html_code"]

def test_screenshot_auto_detection_no_inputs():
    # 1. Test auto detection with compact PNG image bytes (321x285 like student profile card)
    png_header = b'\x89PNG\r\n\x1a\n\x00\x00\x00\rIHDR' + (321).to_bytes(4, 'big') + (285).to_bytes(4, 'big') + b'\x08\x06\x00\x00\x00'
    res_student = screenshot_to_code_service._generate_structured_ui("Screenshot.png", image_bytes=png_header)
    assert res_student["component_name"] == "StudentProfileCard"
    assert "Ramya" in res_student["code"]

    # 2. Test auto detection with widescreen PNG image bytes (1024x576 like transport demand)
    png_widescreen = b'\x89PNG\r\n\x1a\n\x00\x00\x00\rIHDR' + (1024).to_bytes(4, 'big') + (576).to_bytes(4, 'big') + b'\x08\x06\x00\x00\x00'
    res_transport = screenshot_to_code_service._generate_structured_ui("Screenshot.png", image_bytes=png_widescreen)
    assert res_transport["component_name"] == "AIPublicTransportDemandPrediction"
    assert "AI Public Transport Demand Prediction" in res_transport["code"]

def test_export_project_zip():
    sample_component = "export default function App() { return <div>Hello CodeGuardian</div>; }"
    zip_bytes = screenshot_to_code_service.export_project_zip(sample_component, "App")
    
    assert len(zip_bytes) > 0
    with zipfile.ZipFile(io.BytesIO(zip_bytes), "r") as archive:
        names = archive.namelist()
        assert "package.json" in names
        assert "src/App.tsx" in names
        assert "index.html" in names
        assert "src/main.tsx" in names

