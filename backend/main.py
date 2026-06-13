import uvicorn
import time
from fastapi import FastAPI, Request, status
from fastapi.responses import JSONResponse
from fastapi.middleware.cors import CORSMiddleware
from collections import defaultdict

from backend.config import settings
from backend.api.router import router

app = FastAPI(
    title="Real-Time OCR AI Assistant API",
    description="Backend pipeline API for OCR processing, question classification, and semantic cached AI answering.",
    version="1.0.0"
)

# CORS configuration
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],  # Adjust for production deployments
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Lightweight Token-Bucket Rate Limiter (Memory-based)
# Limits requests per IP address
rate_limit_records = defaultdict(list)
RATE_LIMIT_MAX_REQUESTS = 60  # max requests
RATE_LIMIT_WINDOW_SECONDS = 60  # per minute

@app.middleware("http")
async def rate_limiting_middleware(request: Request, call_next):
    # Bypass health checks
    if request.url.path == "/health" or request.url.path == "/":
        return await call_next(request)
        
    client_ip = request.client.host if request.client else "unknown-ip"
    current_time = time.time()
    
    # Filter out requests older than the window
    rate_limit_records[client_ip] = [
        t for t in rate_limit_records[client_ip]
        if current_time - t < RATE_LIMIT_WINDOW_SECONDS
    ]
    
    if len(rate_limit_records[client_ip]) >= RATE_LIMIT_MAX_REQUESTS:
        return JSONResponse(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            content={"detail": "Too many requests. Please slow down and try again later."}
        )
        
    rate_limit_records[client_ip].append(current_time)
    return await call_next(request)

# Standard logging and request profiling middleware
@app.middleware("http")
async def add_process_time_header(request: Request, call_next):
    start_time = time.time()
    response = await call_next(request)
    process_time = time.time() - start_time
    response.headers["X-Process-Time"] = f"{process_time:.4f}s"
    return response

from fastapi.staticfiles import StaticFiles
import os

# Register API routers
app.include_router(router)

# Mount compiled static frontend HTML files if present
static_dir = os.path.join(os.path.dirname(os.path.abspath(__file__)), "static")
if os.path.exists(static_dir):
    app.mount("/", StaticFiles(directory=static_dir, html=True), name="static")
else:
    @app.get("/")
    def read_root():
        return {
            "message": "Welcome to the Real-Time OCR AI Assistant API (Static Frontend not built yet)",
            "documentation": "/docs",
            "health": "/health"
        }

# Error handler for unhandled backend exceptions
@app.exception_handler(Exception)
async def generic_exception_handler(request: Request, exc: Exception):
    return JSONResponse(
        status_code=500,
        content={"detail": f"An unexpected error occurred in the backend: {str(exc)}"}
    )

if __name__ == "__main__":
    # Fetch PORT from environment variable (Hugging Face Spaces specifies PORT)
    port = int(settings.PORT)
    uvicorn.run(
        "backend.main:app",
        host=settings.HOST,
        port=port,
        reload=True
    )
