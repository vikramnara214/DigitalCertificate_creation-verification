import cv2
import numpy as np
import sys
import os
from PIL import Image

# Gracefully handle pyzbar dependency
PYZBAR_AVAILABLE = False
try:
    from pyzbar.pyzbar import decode
    PYZBAR_AVAILABLE = True
except ImportError:
    print("Warning: pyzbar not found. Falling back to OpenCV only.")
except Exception as e:
    print(f"Warning: pyzbar initialization failed: {e}. Falling back to OpenCV only.")

def preprocess_enhanced(image):
    """
    Applies faster preprocessing for QR detection.
    """
    if len(image.shape) == 3:
        gray = cv2.cvtColor(image, cv2.COLOR_BGR2GRAY)
    else:
        gray = image
    
    # Increase contrast
    gray = cv2.convertScaleAbs(gray, alpha=1.5, beta=0)
    
    # Fast noise reduction
    gray = cv2.medianBlur(gray, 3)
    
    # Adaptive threshold is extremely robust for QR
    gray = cv2.adaptiveThreshold(
        gray, 255,
        cv2.ADAPTIVE_THRESH_GAUSSIAN_C,
        cv2.THRESH_BINARY, 11, 2
    )
    
    return gray

def decode_qr_from_image(image):
    """
    Detects and decodes QR code(s) from an OpenCV image object.
    Tries multiple scales and preprocessing steps for robustness.
    """
    results = []
    
    # --- Method 1: pyzbar (if available) ---
    if PYZBAR_AVAILABLE:
        try:
            image_rgb = cv2.cvtColor(image, cv2.COLOR_BGR2RGB)
            pil_image = Image.fromarray(image_rgb)
            decoded_objects = decode(pil_image)
            
            if decoded_objects:
                for obj in decoded_objects:
                    results.append({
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
                    })
        except Exception as e:
            pass
    
    if results: return results

    # --- Method 2: OpenCV QRCodeDetector with Multi-scale fallback ---
    qr_detector = cv2.QRCodeDetector()
    
    # Scales to try: 1.0 (original), 0.75 (scaled down), 1.5 (scaled up)
    for scale in [1.0, 0.7, 1.4]:
        if scale == 1.0:
            resized = image
        else:
            resized = cv2.resize(image, None, fx=scale, fy=scale, interpolation=cv2.INTER_LINEAR)
            
        for step in ["raw", "gray", "preprocessed"]:
            if step == "raw":
                target = resized
            elif step == "gray":
                target = cv2.cvtColor(resized, cv2.COLOR_BGR2GRAY)
            else:
                target = preprocess_enhanced(resized)

            # Try Multi-detector first
            retval, decoded_info, points, straight_qrcode = qr_detector.detectAndDecodeMulti(target)
            if retval:
                for i, data in enumerate(decoded_info):
                    if data:
                        results.append({
                            "method"  : f"OpenCV Multi (Scale {scale}, {step})",
                            "type"    : "QR_CODE",
                            "data"    : data
                        })
                if results: return results
            
            # Fallback to single detector
            data, points, _ = qr_detector.detectAndDecode(target)
            if data:
                results.append({
                    "method" : f"OpenCV Single (Scale {scale}, {step})",
                    "type"   : "QR_CODE",
                    "data"   : data
                })
                if results: return results

    return results


def highlight_qr_on_image(image, results):
    """
    Draws bounding boxes around detected QR codes on an image object.
    """
    output_img = image.copy()
    for qr in results:
        if "polygon" in qr and qr["polygon"]:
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
