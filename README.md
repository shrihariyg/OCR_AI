---
title: OCR AI
emoji: 👀
colorFrom: gray
colorTo: purple
sdk: docker
pinned: false
---

# Real-Time OCR AI Assistant (Android + Web)

[![CI Pipeline](https://github.com/your-username/real-time-ocr-assistant/actions/workflows/ci.yml/badge.svg)](https://github.com/your-username/real-time-ocr-assistant/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)

A production-ready, open-source AI assistant project that continuously monitors smartphone camera views, parses text using Google ML Kit OCR, classifies question categories, and queries an optimized cloud or local AI pipeline to return solutions in near real time.

Includes an **Android Client Application**, a **Next.js Web Dashboard**, and a **FastAPI Python Backend API** optimized for hosting on free tiers like **Hugging Face Spaces**.

---

## Key Features

- **Real-Time Camera Scanner**: Built with Android's **CameraX API**, processing frames locally on a background thread.
- **Smart Change & Stability Checks**: Utilizes an **Average Hash (aHash)** Hamming distance metric combined with text consistency checks to only query backend API endpoints when the camera locks steadily onto a question block.
- **Dynamic Bounding Box Overlay**: Renders green highlighted boxes over preview components displaying active text coordinates.
- **Zero-Latency Semantic Caching**: Uses local SQLite storage on the backend with a **TF-IDF + Cosine Similarity** check (`>= 0.85`) to instantly return cached answers under **15ms**, saving API credits and computing latency.
- **Category-Optimized AI Pipeline**: Classifies questions under 50ms into categories (MCQ, coding, mathematics, technical, general, and short-answers) and crafts customized LLM system instructions.
- **Hybrid AI Providers**: Supports Google Gemini, OpenAI GPT, Anthropic Claude, and local **Ollama** models (Qwen, Llama, Phi) with automatic cloud-to-local failover.
- **Next.js Dashboard**: Enables screenshot drag-and-drop file scanning, history logs, analytics charts, and model settings.

---

## Technology Stack

- **Android App**: Kotlin, Jetpack Compose (Material 3), MVVM, Coroutines, Room Database, Retrofit, Hilt DI, Google ML Kit Text Recognition, CameraX.
- **Backend API**: Python, FastAPI, Pydantic, Scikit-learn (TF-IDF vectorizer), SQLite, PyTesseract.
- **Web App**: Next.js, React, TypeScript, Tailwind CSS, Lucide icons.
- **DevOps**: Docker, Docker Compose, GitHub Actions.

---

## System Architecture

```mermaid
graph TD
    subgraph Android App [Camera Assistant Client]
        A[CameraX Preview & ImageAnalysis] -->|Analyze Image Frames| B[Change Detector / Stability Check]
        B -->|Frame Stable / Text Detected| C[Google ML Kit OCR]
        C -->|Extracted Question| D[Room Local Cache]
        C -->|API Request| E[Retrofit Client]
        F[Compose In-App Scanner UI & Bottom Sheet] -->|Display Live Camera Preview| A
        F -->|Display Answers & Status| D
    end

    subgraph Backend API [FastAPI Backend on Hugging Face]
        E -->|POST /ocr or /question| G[FastAPI Router]
        G --> H[Auth & Rate Limit Middlewares]
        G --> I[Question Analysis Engine]
        I -->|Classified Type| J[Prompt Optimizer & Context Builder]
        J --> K[AI Provider Layer]
        K -->|OpenAI / Gemini / Claude| L[Cloud LLMs]
        K -->|Qwen / Llama / Phi| M[Local LLMs / Ollama]
        J --> N[Semantic Cache & Similarity Search]
        N -->|Hits| G
    end

    subgraph Web App [Next.js Dashboard]
        O[Next.js Client] -->|Upload Screenshot| G
        O -->|View History & Metrics| G
    end
```

---

## Quick Start (Local Run)

The easiest way to run the backend and frontend together is using Docker Compose.

### Method 1: Using Docker Compose
1. Clone the repository and navigate to the project root:
   ```bash
   git clone https://github.com/your-username/real-time-ocr-assistant.git
   cd real-time-ocr-assistant
   ```
2. Configure your API keys in the environment. Set them in a local `.env` file or export them:
   ```bash
   export GEMINI_API_KEY="your-gemini-key"
   ```
3. Start the containers:
   ```bash
   docker compose -f deployment/docker-compose.yml up --build
   ```
4. Access the web dashboard at `http://localhost:3000` and the API documentation at `http://localhost:8000/docs`.

### Method 2: Manual Local Build

#### 1. Backend API (FastAPI)
```bash
cd backend
python -m venv venv
source venv/Scripts/activate  # On Windows: venv\Scripts\activate
pip install -r requirements.txt
# Run the server on port 8000
python main.py
```
*(Note: Ensure Tesseract OCR binaries are installed on your host OS for Tesseract fallback).*

#### 2. Web App (Next.js)
```bash
cd web-app
npm install
npm run dev
# Dashboard launches on http://localhost:3000
```

---

## Deploying Backend to Hugging Face Spaces (Free)

Hugging Face Spaces allows you to host Python Docker containers for free with 16GB RAM, which is ideal for running our backend OCR and vector similarity checks.

1. Create a new Space on [Hugging Face](https://huggingface.co/new-space).
2. Set the **SDK** type to **Docker**.
3. Clone your Space repository locally or push your files directly.
4. Copy the contents of the `backend/` folder and `shared/` folder to the Space repository.
5. Create a `Dockerfile` at the root of the Space using the configuration in [backend.Dockerfile](file:///g:/Python/OCR_AI/deployment/docker/backend.Dockerfile). (Note: Place the Dockerfile in the root of the Space).
6. Set your API keys (e.g. `GEMINI_API_KEY`, `API_BEARER_TOKEN`) as **Variables and Secrets** in the Space settings page.
7. Hugging Face will compile the Docker container and host the API. Copy the Space direct App URL and enter it as the Backend URL in the Android App or Web App Settings.

---

## Complete Project Documentation

- [User Manual](file:///g:/Python/OCR_AI/docs/USER_MANUAL.md): Non-technical guide for settings configuration and scanning operations.
- [Developer Guide](file:///g:/Python/OCR_AI/docs/DEVELOPER_GUIDE.md): Technical breakdown of coding standards, stability filters, and extending provider models.
- [API Reference](file:///g:/Python/OCR_AI/docs/API_REFERENCE.md): Catalog of request-response JSON schemas and curl methods.
- [Contributing Guidelines](file:///g:/Python/OCR_AI/docs/CONTRIBUTING.md): Branch models, formatting conventions, and git workflow.
- [MIT License](file:///g:/Python/OCR_AI/LICENSE): Open source terms and permissions.
