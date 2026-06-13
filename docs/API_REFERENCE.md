# API Reference - Real-Time OCR AI Assistant

This reference documents the REST API endpoints provided by the FastAPI backend server.

---

## Authentication

All API requests (except `/` and `/health`) must include the `Authorization` header with the Bearer token configured in the backend environment.

```http
Authorization: Bearer <your-secret-token>
```

---

## Endpoints

### 1. Health Status
Check backend service health and list loaded AI providers.

- **URL**: `/health`
- **Method**: `GET`
- **Auth Required**: No
- **Response**: `200 OK`

#### Example Response
```json
{
  "status": "healthy",
  "timestamp": 1781254392.51,
  "providers_available": ["gemini", "openai", "claude", "ollama"],
  "active_default_provider": "gemini"
}
```

---

### 2. Perform OCR
Upload an image and run backend PyTesseract extraction as fallback.

- **URL**: `/ocr`
- **Method**: `POST`
- **Auth Required**: Yes
- **Content-Type**: `multipart/form-data`

#### Request Parameters
- `file`: Image binary (JPEG or PNG)
- `lang`: *(Optional)* Language string code (default: `"eng"`)

#### Example Response (`200 OK`)
```json
{
  "text": "What is the sum of angles in a triangle?\nA. 90\nB. 180\nC. 360",
  "confidence": 92.45,
  "latency_ms": 185.2
}
```

#### Example Curl
```bash
curl -X POST "http://localhost:8000/ocr" \
  -H "Authorization: Bearer ocr-assistant-secret-token-12345" \
  -F "file=@screenshot.png"
```

---

### 3. Classify Question
Runs the heuristic classification engine to identify the question category.

- **URL**: `/question`
- **Method**: `POST`
- **Auth Required**: Yes
- **Content-Type**: `application/json`

#### Request Body
```json
{
  "question": "def fib(n):\n    if n <= 1: return n\n    return fib(n-1) + fib(n-2)"
}
```

#### Example Response (`200 OK`)
```json
{
  "question": "def fib(n):\n    if n <= 1: return n\n    return fib(n-1) + fib(n-2)",
  "category": "CODING"
}
```

---

### 4. Solve Question (Answer)
Solves a question. Automatically queries the semantic similarity cache and invokes the category-optimized AI LLM pipeline on a cache miss.

- **URL**: `/answer`
- **Method**: `POST`
- **Auth Required**: Yes
- **Content-Type**: `application/json`

#### Request Body
```json
{
  "question": "What is the speed of light in a vacuum?",
  "provider": "gemini",
  "options": null,
  "context": "Physics Quiz Chapter 2"
}
```

#### Example Response (`200 OK`)
```json
{
  "question": "What is the speed of light in a vacuum?",
  "answer": "The speed of light in a vacuum is exactly 299,792,458 meters per second (approximately 300,000 km/s or 186,000 miles per second).",
  "category": "SHORT_ANSWER",
  "provider": "gemini",
  "cached": false,
  "latency_ms": 1120.5
}
```

---

### 5. Fetch History Logs
Retrieve previously solved questions and answers cached in the local database.

- **URL**: `/history`
- **Method**: `GET`
- **Auth Required**: Yes

#### Query Parameters
- `limit`: *(Optional)* Number of items to fetch (default: `50`)

#### Example Response (`200 OK`)
```json
[
  {
    "id": 1,
    "question": "What is the speed of light in a vacuum?",
    "answer": "The speed of light in a vacuum is exactly 299,792,458 meters per second...",
    "category": "SHORT_ANSWER",
    "provider": "gemini",
    "created_at": "2026-06-13 02:51:40"
  }
]
```

---

### 6. Clear History Cache
Deletes all records stored in the semantic SQLite cache.

- **URL**: `/history`
- **Method**: `DELETE`
- **Auth Required**: Yes

#### Example Response (`200 OK`)
```json
{
  "message": "History cleared successfully"
}
```
