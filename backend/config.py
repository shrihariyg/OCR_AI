import os
from pydantic_settings import BaseSettings, SettingsConfigDict
from typing import Optional

class Settings(BaseSettings):
    # Backend Authentication (For securing API requests)
    API_BEARER_TOKEN: str = "ocr-assistant-secret-token-12345"
    
    # AI Providers Keys
    OPENAI_API_KEY: Optional[str] = None
    GEMINI_API_KEY: Optional[str] = None
    ANTHROPIC_API_KEY: Optional[str] = None
    OPENROUTER_API_KEY: Optional[str] = None
    
    # Active Settings
    DEFAULT_PROVIDER: str = "gemini"  # openai, gemini, claude, ollama
    DEFAULT_MODEL: Optional[str] = None  # If None, the provider's default is resolved
    
    # Local Ollama URL
    OLLAMA_BASE_URL: str = "http://localhost:11434"
    
    # Semantic Cache Settings
    SIMILARITY_THRESHOLD: float = 0.85
    CACHE_DB_PATH: str = "cache.db"
    
    # OCR Options
    OCR_FALLBACK_LANG: str = "eng"
    
    # Network Port (Hugging Face Spaces sets PORT to 7860)
    PORT: int = 7860
    HOST: str = "0.0.0.0"
    
    model_config = SettingsConfigDict(
        env_file=(".env", "backend/.env"),
        env_file_encoding="utf-8",
        extra="ignore"
    )

settings = Settings()
