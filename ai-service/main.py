from pathlib import Path
from fastapi import FastAPI, File, UploadFile
from ultralytics import YOLO
from PIL import Image
import io

app = FastAPI()

MODEL_PATH = Path(__file__).parent / "best.pt"
model = YOLO(str(MODEL_PATH))

CONF = 0.28
IMG_SIZE = 640


@app.get("/")
def health():
    return {"status": "YOLO inference service running"}


@app.post("/predict")
async def predict(file: UploadFile = File(...)):
    image_bytes = await file.read()
    image = Image.open(io.BytesIO(image_bytes)).convert("RGB")

    results = model.predict(
        image,
        conf=CONF,
        imgsz=IMG_SIZE,
        verbose=False
    )

    res = results[0]
    img_w, img_h = res.orig_shape[1], res.orig_shape[0]

    detections = []
    total_area_ratio = 0.0

    for box in res.boxes:
        cls_id = int(box.cls[0])
        name = model.names[cls_id]
        confidence = float(box.conf[0])

        x1, y1, x2, y2 = box.xyxy[0].tolist()
        area_ratio = ((x2 - x1) * (y2 - y1)) / (img_w * img_h)
        total_area_ratio += area_ratio

        detections.append({
            "class": name,
            "confidence": round(confidence, 4),
            "box": [
                round(x1, 2),
                round(y1, 2),
                round(x2, 2),
                round(y2, 2)
            ],
            "area_ratio": round(area_ratio, 4)
        })

    total_area_ratio = min(total_area_ratio, 1.0)

    if not detections:
        severity = "None"
    elif total_area_ratio > 0.08:
        severity = "High"
    elif total_area_ratio > 0.02:
        severity = "Medium"
    else:
        severity = "Low"

    return {
        "detections": detections,
        "total_area_ratio": round(total_area_ratio, 4),
        "severity": severity,
        "image_width": img_w,
        "image_height": img_h
    }