import zipfile
import io
from app.services.screenshot_to_code import screenshot_to_code_service

def test_screenshot_to_code_generation():
    fake_png_bytes = b"\x89PNG\r\n\x1a\n\x00\x00\x00\rIHDR\x00\x00\x00\x01\x00\x00\x00\x01\x08\x06\x00\x00\x00\x1f\x15c4\x00\x00\x00\nIDATx\x9cc\x00\x01\x00\x00\x05\x00\x01\r\n-\xb4\x00\x00\x00\x00IEND\xaeB`\x82"
    result = screenshot_to_code_service._generate_structured_ui("dashboard.png")
    
    assert "detected_components" in result
    assert "Navbar" in result["detected_components"]
    assert "code" in result
    assert "ReconstructedInterface" in result["code"]
    assert "tailwind_classes" in result
    assert len(result["tailwind_classes"]) > 0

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
        
        extracted_code = archive.read("src/App.tsx").decode("utf-8")
        assert extracted_code == sample_component

