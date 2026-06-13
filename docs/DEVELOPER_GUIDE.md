# Developer Guide - Real-Time OCR AI Assistant

This guide explains the technical architecture, class structures, database designs, and extension points of the system.

---

## 1. Android Application Architecture

The Android app follows **MVVM (Model-View-ViewModel)** with **Clean Architecture** patterns.

```
com.assistant.ocr/
├── MainActivity.kt               # Entry Activity & Runtime Permissions
├── OcrApplication.kt             # Application class bootstrapping Hilt
├── data/
│   ├── QuestionCache.kt         # Room Entity representation
│   ├── QuestionDao.kt           # Room DAO CRUD definitions
│   ├── AppDatabase.kt           # Room Database builder
│   ├── OcrAssistantApi.kt       # Retrofit REST interface
│   └── OcrRepository.kt         # Repository coordinating Room & Retrofit
├── di/
│   └── DatabaseModule.kt        # Hilt DI bindings for Database
├── utils/
│   ├── ImageHash.kt             # Average Hashing stability metrics
│   └── CameraAnalyzer.kt        # CameraX ImageAnalysis.Analyzer using ML Kit
└── ui/
    ├── CameraPreviewView.kt     # Compose layout holding CameraX PreviewView
    ├── MainScreen.kt            # Compose layout for primary screen controls
    └── MainViewModel.kt         # MVVM ViewModel holding UiState Flow
```

### Frame Analysis & Stability Pipeline
1. **CameraX Analyzer**: Continuous frame callbacks are triggered via `CameraAnalyzer.analyze`.
2. **Throttling**: The analyzer throttles frames to 1 frame every 700ms to preserve battery and CPU.
3. **Average Hash (aHash)**: Each frame is converted to an 8x8 bitmap and hashed. The Hamming distance is computed against the last frame hash.
4. **Text Consistency**: ML Kit OCR processes the frame. The resulting text is compared to the previous frame.
5. **Stability Locking**: If the Hamming distance is low (`<= 5`) and the text length/content is consistent for 2 cycles, the camera is locked as "Stable", and the text is dispatched to the ViewModel.

---

## 2. Backend Architecture

The backend is built with **FastAPI**, organizing routes, configuration, database management, and AI abstractions.

```
backend/
├── main.py                # FastAPI app setup, CORS, and rate limiting
├── config.py              # Pydantic Settings env loader
└── api/
    └── router.py          # REST endpoints mapping (/ocr, /question, /answer)
shared/
├── ai/
│   ├── providers.py       # Wrapper classes for OpenAI, Gemini, Claude, Ollama
│   └── pipeline.py        # QuestionClassifier, templates, prompt compressor
└── cache/
    └── semantic_cache.py  # SQLite cache with TF-IDF cosine similarity checking
```

### Semantic Caching Algorithm
The caching database resides in a local SQLite file (`cache.db`).
When a new question is queried:
1. **Exact Match Check**: Computed MD5 hash of lowercase trimmed text is searched in the database index.
2. **TF-IDF Vectorization**: If missed, all cached questions are loaded. The query and cached items form a text corpus.
3. **Cosine Similarity**: Scikit-Learn computes cosine similarities between vectors.
4. **Threshold Interception**: If the highest score is `>= 0.85`, the cached answer is immediately returned, bypassing any external API calls.

---

## 3. Extending the AI Pipeline

To register a new AI provider (e.g. Cohere, DeepSeek, or custom internal model):

### Step 1: Add a Provider Class
In [providers.py](file:///g:/Python/OCR_AI/shared/ai/providers.py), create a new class inheriting from `AIProvider`:

```python
class DeepSeekProvider(AIProvider):
    def __init__(self, api_key: str, model: str = "deepseek-chat"):
        self.api_key = api_key
        self.model = model
        # Initialize your SDK client here

    def generate_response(self, prompt: str, system_instruction: Optional[str] = None) -> str:
        # Construct message payload and execute request
        # Return response string
        return "DeepSeek solution"
```

### Step 2: Register in Config
Add new configuration parameters in [config.py](file:///g:/Python/OCR_AI/backend/config.py):

```python
DEEPSEEK_API_KEY: Optional[str] = None
```

### Step 3: Register in the Pipeline
Instantiate the new provider inside `_initialize_providers` in [pipeline.py](file:///g:/Python/OCR_AI/shared/ai/pipeline.py):

```python
if settings.DEEPSEEK_API_KEY:
    self.providers["deepseek"] = DeepSeekProvider(
        api_key=settings.DEEPSEEK_API_KEY,
        model=settings.DEFAULT_MODEL or "deepseek-chat"
    )
```
Now, users can select `"deepseek"` as their active AI engine!
