import time
from fastapi import APIRouter, UploadFile, File, Form, Depends, HTTPException, Security
from fastapi.security.api_key import APIKeyHeader
from pydantic import BaseModel
from typing import Optional, List, Dict, Any
from PIL import Image
import io
import pytesseract
import sys
import os

# Auto-configure Tesseract path on Windows standard installations
if sys.platform.startswith("win32"):
    standard_paths = [
        r"C:\Program Files\Tesseract-OCR\tesseract.exe",
        r"C:\Program Files (x86)\Tesseract-OCR\tesseract.exe",
        os.path.expanduser(r"~\AppData\Local\Programs\Tesseract-OCR\tesseract.exe")
    ]
    for p in standard_paths:
        if os.path.exists(p):
            pytesseract.pytesseract.tesseract_cmd = p
            break

from backend.config import settings
from shared.ai.pipeline import pipeline, QuestionClassifier
from shared.cache.semantic_cache import semantic_cache

router = APIRouter()

# API Key Header check
API_KEY_NAME = "Authorization"
api_key_header = APIKeyHeader(name=API_KEY_NAME, auto_error=False)

async def verify_api_key(api_key: str = Depends(api_key_header)):
    if not settings.API_BEARER_TOKEN:
        return "" # Security disabled if token is empty
    
    # Allow Bearer token format
    expected_token = settings.API_BEARER_TOKEN
    if api_key:
        if api_key.startswith("Bearer "):
            token = api_key.replace("Bearer ", "")
        else:
            token = api_key
        if token == expected_token:
            return token
            
    raise HTTPException(
        status_code=401,
        detail="Unauthorized: Invalid API key or Bearer token."
    )

# Request / Response Schemas
class QuestionRequest(BaseModel):
    question: str
    provider: Optional[str] = None
    options: Optional[str] = None
    context: Optional[str] = None
    answer_length: Optional[str] = None

class QuestionClassificationResponse(BaseModel):
    question: str
    category: str

class AnswerResponse(BaseModel):
    question: str
    answer: str
    category: str
    provider: str
    cached: bool
    latency_ms: float

class HistoryItem(BaseModel):
    id: int
    question: str
    answer: str
    category: str
    provider: str
    created_at: str

@router.get("/health")
def health_check():
    return {
        "status": "healthy",
        "timestamp": time.time(),
        "providers_available": list(pipeline.providers.keys()),
        "active_default_provider": settings.DEFAULT_PROVIDER
    }

@router.post("/ocr")
async def perform_ocr(
    file: UploadFile = File(...),
    lang: Optional[str] = Form(None),
    authorized: str = Depends(verify_api_key)
):
    """
    Accepts an image file and processes it via pytesseract OCR.
    """
    try:
        contents = await file.read()
        image = Image.open(io.BytesIO(contents))
    except Exception as e:
        raise HTTPException(status_code=400, detail=f"Invalid image file: {str(e)}")

    ocr_lang = lang or settings.OCR_FALLBACK_LANG
    start_time = time.time()
    
    try:
        # Preprocess the image to enhance low-contrast / shadowed photo OCR
        from PIL import ImageEnhance, ImageOps
        # Convert to grayscale
        processed_image = ImageOps.grayscale(image)
        # Boost contrast to separate text from background shadows
        processed_image = ImageEnhance.Contrast(processed_image).enhance(2.5)
        # Sharpen edges
        processed_image = ImageEnhance.Sharpness(processed_image).enhance(1.8)

        # Run Tesseract OCR on preprocessed image
        ocr_text = pytesseract.image_to_string(processed_image, lang=ocr_lang)
        
        # Calculate a basic confidence or success scoring if available
        # Tesseract details can provide confidence values
        data = pytesseract.image_to_data(processed_image, lang=ocr_lang, output_type=pytesseract.Output.DICT)
        confidences = [int(c) for c in data['conf'] if c != -1]
        avg_confidence = sum(confidences) / len(confidences) if confidences else 0.0
        
        latency = (time.time() - start_time) * 1000
        
        return {
            "text": ocr_text.strip(),
            "confidence": round(avg_confidence, 2),
            "latency_ms": round(latency, 2)
        }
    except Exception as e:
        raise HTTPException(
            status_code=500,
            detail=f"OCR execution failed: {str(e)}. Make sure Tesseract is installed on the host system."
        )

@router.post("/question", response_model=QuestionClassificationResponse)
def classify_question(
    request: QuestionRequest,
    authorized: str = Depends(verify_api_key)
):
    """
    Identifies the question category without querying any external LLM models.
    """
    start_time = time.time()
    category = QuestionClassifier.classify(request.question)
    latency_ms = (time.time() - start_time) * 1000
    
    return QuestionClassificationResponse(
        question=request.question,
        category=category
    )

@router.post("/answer", response_model=AnswerResponse)
def get_answer(
    request: QuestionRequest,
    authorized: str = Depends(verify_api_key)
):
    """
    Solves the question. Checks semantic cache first, and executes LLM pipeline if missed.
    """
    start_time = time.time()
    
    # Append the length to the cache key to avoid cache collisions between short/long versions of the same question
    cache_length = request.answer_length or "long"
    cache_key = f"[{cache_length}] {request.question}"
    
    # 1. Semantic Cache Lookup
    cached_result = semantic_cache.get_semantic_match(cache_key)
    
    if cached_result:
        latency = (time.time() - start_time) * 1000
        answer, category, provider = cached_result
        return AnswerResponse(
            question=request.question,
            answer=answer,
            category=category,
            provider=provider,
            cached=True,
            latency_ms=round(latency, 2)
        )
        
    # 2. Cache Miss - Execute AI Pipeline
    res = pipeline.run(
        question_text=request.question,
        provider_override=request.provider,
        options=request.options,
        context=request.context,
        answer_length=request.answer_length
    )
    
    # 3. Store in cache
    semantic_cache.put(
        question=cache_key,
        answer=res["answer"],
        category=res["category"],
        provider=res["provider"]
    )
    
    latency = (time.time() - start_time) * 1000
    
    return AnswerResponse(
        question=request.question,
        answer=res["answer"],
        category=res["category"],
        provider=res["provider"],
        cached=False,
        latency_ms=round(latency, 2)
    )

@router.get("/history", response_model=List[HistoryItem])
def get_history(
    limit: int = 50,
    authorized: str = Depends(verify_api_key)
):
    """
    Returns lists of previously processed queries.
    """
    items = semantic_cache.get_history(limit=limit)
    for item in items:
        # Strip cache partition prefix from the displayed history question
        if item["question"].startswith("[short] "):
            item["question"] = item["question"].replace("[short] ", "", 1)
        elif item["question"].startswith("[long] "):
            item["question"] = item["question"].replace("[long] ", "", 1)
    return items

@router.delete("/history")
def clear_history(authorized: str = Depends(verify_api_key)):
    """
    Clears all saved items in the semantic cache.
    """
    semantic_cache.clear()
    return {"message": "History cleared successfully"}
