from fastapi import FastAPI, File, UploadFile, HTTPException
from PIL import Image
from io import BytesIO
from threading import Lock
import numpy as np

app = FastAPI(title="NEXSI OCR")
reader = None
reader_lock = Lock()

@app.get("/health")
def health():
    return {"status": "ready"}

@app.post("/api/ocr")
def extract(file: UploadFile = File(...)):
    global reader
    raw = file.file.read(12 * 1024 * 1024 + 1)
    if len(raw) > 12 * 1024 * 1024:
        raise HTTPException(413, "Image exceeds 12 MB")
    try:
        image = Image.open(BytesIO(raw)).convert("RGB")
        image.thumbnail((3000, 3000))
    except Exception as exc:
        raise HTTPException(400, "Invalid image") from exc
    with reader_lock:
        if reader is None:
            import easyocr
            reader = easyocr.Reader(["en"], gpu=False)
        results = reader.readtext(np.asarray(image), detail=1, paragraph=False)
    lines = [{"text": text, "confidence": float(confidence),
              "box": [[int(x), int(y)] for x, y in box]}
             for box, text, confidence in results]
    return {"lines": lines}
