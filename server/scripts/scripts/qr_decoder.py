import cv2
from pyzbar.pyzbar import decode
from PIL import Image
import numpy as np
import sys
import os

def decode_qr_from_image(image):
    """
    Detects and decodes QR code(s) from an OpenCV image object.
    
    Args:
        image (numpy.ndarray): OpenCV image object
        
    Returns:
        list: List of decoded QR code details
    """
    results = []
    
    # --- Method 1: pyzbar ---
    # Convert OpenCV BGR to PIL RGB
    image_rgb = cv2.cvtColor(image, cv2.COLOR_BGR2RGB)
    pil_image = Image.fromarray(image_rgb)
    decoded_objects = decode(pil_image)
    
    if decoded_objects:
        for obj in decoded_objects:
            qr_data = {
                "method"  : "pyzbar",
                "type"    : obj.type,
                "data"    : obj.data.decode("utf-8"),
                "rect"    : {
                    "left"  : obj.rect.left,
                    "top"   : obj.rect.top,
                    "width" : obj.rect.width,
                    "height": obj.rect.height
                },
                "polygon" : [(p.x, p.y) for p in obj.polygon]
            }
            results.append(qr_data)
    
    # --- Method 2: OpenCV QRCodeDetector (fallback) ---
    if not results:
        gray = cv2.cvtColor(image, cv2.COLOR_BGR2GRAY)
        
        # Try standard detector
        qr_detector = cv2.QRCodeDetector()
        # Use detectAndDecodeMulti for robustness even if we expect one
        retval, decoded_info, points, straight_qrcode = qr_detector.detectAndDecodeMulti(gray)
        
        if retval:
            for i, data in enumerate(decoded_info):
                if data:
                    results.append({
                        "method"  : "OpenCV QRCodeDetector",
                        "type"    : "QR_CODE",
                        "data"    : data,
                        "bbox"    : points[i].tolist() if points is not None else None
                    })
    
    # --- Method 3: Enhanced preprocessing + retry ---
    if not results:
        preprocessed = preprocess_enhanced(image)
        
        qr_detector = cv2.QRCodeDetector()
        retval, decoded_info, points, straight_qrcode = qr_detector.detectAndDecodeMulti(preprocessed)
        
        if retval:
            for i, data in enumerate(decoded_info):
                if data:
                    results.append({
                        "method"  : "OpenCV + Preprocessing",
                        "type"    : "QR_CODE",
                        "data"    : data,
                        "bbox"    : points[i].tolist() if points is not None else None
                    })
    
    return results


def preprocess_enhanced(image):
    """
    Applies preprocessing to improve QR code detection on certificates.
    """
    gray = cv2.cvtColor(image, cv2.COLOR_BGR2GRAY)
    
    # Upscale for better detection
    scale = 2
    gray = cv2.resize(gray, None, fx=scale, fy=scale, interpolation=cv2.INTER_CUBIC)
    
    # Denoise
    gray = cv2.fastNlMeansDenoising(gray, h=10)
    
    # Adaptive threshold to handle uneven lighting on certificates
    gray = cv2.adaptiveThreshold(
        gray, 255,
        cv2.ADAPTIVE_THRESH_GAUSSIAN_C,
        cv2.THRESH_BINARY, 11, 2
    )
    
    return gray


def highlight_qr_on_image(image, results):
    """
    Draws bounding boxes around detected QR codes on an image object.
    """
    output_img = image.copy()
    for qr in results:
        if "polygon" in qr:
            pts = np.array(qr["polygon"], dtype=np.int32)
            cv2.polylines(output_img, [pts], isClosed=True, color=(0, 255, 0), thickness=3)
        elif "rect" in qr:
            r = qr["rect"]
            cv2.rectangle(output_img,
                          (r["left"], r["top"]),
                          (r["left"] + r["width"], r["top"] + r["height"]),
                          (0, 255, 0), 3)
        elif "bbox" in qr and qr["bbox"] is not None:
             pts = np.array(qr["bbox"], dtype=np.int32)
             cv2.polylines(output_img, [pts], isClosed=True, color=(0, 255, 0), thickness=3)
    
    return output_img

# Maintain CLI functionality for standalone testing
if __name__ == "__main__":
    if len(sys.argv) < 2:
        print("Usage: python qr_decoder.py <image_path>")
        sys.exit(1)
        
    image_path = sys.argv[1]
    image = cv2.imread(image_path)
    
    if image is None:
        print(f"Error: Could not load image from {image_path}")
        sys.exit(1)
        
    print(f"📄 Processing: {image_path}")
    results = decode_qr_from_image(image)
    
    if not results:
        print("❌ No QR code detected.")
    else:
        print(f"✅ Found {len(results)} QR code(s):")
        for i, qr in enumerate(results, 1):
            print(f"  #{i} [{qr['method']}] Data: {qr['data']}")
        
        # Save highlighted image if testing
        highlighted = highlight_qr_on_image(image, results)
        output_path = "debug_qr_detect.png"
        cv2.imwrite(output_path, highlighted)
        print(f"Look at {output_path} for visualization.")
