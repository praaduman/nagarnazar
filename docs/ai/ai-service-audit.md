# AI Service Audit

## 1. Overview

`ai-service/` contains a separate FastAPI application with YOLO object detection and CLIP image embeddings. It does not connect directly to Supabase; Next.js persists the results.

## 2. Model/runtime configuration

| Setting | Value in source |
|---|---|
| YOLO weights | `ai-service/best.pt` |
| YOLO confidence | `0.28` |
| YOLO image size | `640` |
| CLIP model | `openai/clip-vit-base-patch32` |
| Embedding size | 512 |
| Device | CUDA if available, else CPU |
| Max image bytes | 10 MiB |
| Inference concurrency | One shared `asyncio.Lock` |

The supplied source archive does not contain `best.pt`; it must be provided separately on the AI host. Transformers may download/cache CLIP weights during startup.

## 3. Endpoints

### `GET /`

Unauthenticated health response includes service status, YOLO readiness, CLIP readiness, device and model name.

### `POST /predict`

Requires `x-api-key`. Expects multipart `file`. Verifies the key with `hmac.compare_digest`, reads at most 10 MiB + 1 byte, rejects empty/oversized/invalid images, converts image to RGB, then runs YOLO under the inference lock.

Returns detections with class, confidence, bounding box and area ratio, plus total area ratio, severity and image dimensions. Severity rules: no detections = `None`; area > 8% = `High`; area > 2% = `Medium`; otherwise `Low`.

### `POST /embed`

Requires `x-api-key`, accepts multipart `file`, validates/decodes image, processes it with CLIP, obtains image features, L2-normalizes the vector and returns model name, dimension count and embedding array.

## 4. Next.js integration

`lib/ai.ts` forwards a file to FastAPI `/predict`. `lib/server/image-embedding.ts` fetches an image from a supplied string, forwards it to `/embed`, and validates exactly 512 finite numeric values.

Server environment variables: `AI_SERVICE_URL`, `AI_SERVICE_API_KEY`. The shared key must not be exposed with a `NEXT_PUBLIC_` prefix.

## 5. Current usage

The report form calls YOLO analysis only for `pothole` reports with an image. Duplicate checking uses CLIP embeddings for the incoming image and may generate embeddings for candidate report photos. The database stores YOLO output in `reports.ai_analysis` and CLIP vector in `reports.image_embedding`.

## 6. Operational boundaries and gaps

FastAPI must be hosted separately from Next.js. The model file must exist at `ai-service/best.pt`; CLIP may download at startup. CPU inference may be slower. The inference lock serializes model inference in one process. `requirements.txt` pins FastAPI, Uvicorn, Ultralytics, multipart, Pillow and Transformers; PyTorch is imported by `main.py` and must be installed appropriately for the host.

The Next.js `/api/ai/analyze` route has no explicit application-user authentication check. The embedding helper fetches a caller-provided URL without host/scheme/IP restrictions. Report creation accepts client-supplied AI analysis and embeddings. Embedding generation refetches the photo string instead of using the exact validated upload bytes.
