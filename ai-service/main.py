
from pathlib import Path
from contextlib import asynccontextmanager
import io

import torch
from fastapi import FastAPI, File, HTTPException, UploadFile
from PIL import Image, UnidentifiedImageError
from ultralytics import YOLO
from transformers import CLIPModel, CLIPProcessor


BASE_DIR = Path(__file__).parent
MODEL_PATH = BASE_DIR / "best.pt"

CONF = 0.28
IMG_SIZE = 640
MAX_IMAGE_SIZE = 10 * 1024 * 1024

CLIP_MODEL_NAME = "openai/clip-vit-base-patch32"

device = "cuda" if torch.cuda.is_available() else "cpu"

yolo_model = YOLO(str(MODEL_PATH))
clip_model = None
clip_processor = None


@asynccontextmanager
async def lifespan(app: FastAPI):
    global clip_model, clip_processor

    clip_processor = CLIPProcessor.from_pretrained(CLIP_MODEL_NAME)
    clip_model = CLIPModel.from_pretrained(CLIP_MODEL_NAME)
    clip_model.to(device)
    clip_model.eval()

    yield


app = FastAPI(lifespan=lifespan)


def load_image(image_bytes: bytes) -> Image.Image:
    if not image_bytes:
        raise HTTPException(status_code=400, detail="Empty image.")

    if len(image_bytes) > MAX_IMAGE_SIZE:
        raise HTTPException(status_code=413, detail="Image exceeds 10 MB.")

    try:
        return Image.open(io.BytesIO(image_bytes)).convert("RGB")
    except (UnidentifiedImageError, OSError):
        raise HTTPException(status_code=400, detail="Invalid image file.")


@app.get("/")
def health():
    return {
        "status": "YOLO and CLIP inference service running",
        "device": device,
        "clip_model": CLIP_MODEL_NAME,
    }


@app.post("/predict")
async def predict(file: UploadFile = File(...)):
    image_bytes = await file.read()
    image = load_image(image_bytes)

    results = yolo_model.predict(
        image,
        conf=CONF,
        imgsz=IMG_SIZE,
        verbose=False,
    )

    res = results[0]
    img_w, img_h = res.orig_shape[1], res.orig_shape[0]

    detections = []
    total_area_ratio = 0.0

    for box in res.boxes:
        cls_id = int(box.cls[0])
        name = yolo_model.names[cls_id]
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
                round(y2, 2),
            ],
            "area_ratio": round(area_ratio, 4),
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
        "image_height": img_h,
    }


@app.post("/embed")
async def embed(file: UploadFile = File(...)):
    if clip_model is None or clip_processor is None:
        raise HTTPException(
            status_code=503,
            detail="Image embedding model is not ready.",
        )

    image_bytes = await file.read()
    image = load_image(image_bytes)

    inputs = clip_processor(
        images=image,
        return_tensors="pt",
    )

    inputs = {
        key: value.to(device)
        for key, value in inputs.items()
    }

    with torch.inference_mode():
        features = clip_model.get_image_features(**inputs)

        # Normalize embeddings so cosine similarity is a dot product.
        features = features / features.norm(
            p=2,
            dim=-1,
            keepdim=True,
        )

    embedding = features[0].cpu().tolist()

    return {
        "model": CLIP_MODEL_NAME,
        "dimensions": len(embedding),
        "embedding": embedding,
    }
