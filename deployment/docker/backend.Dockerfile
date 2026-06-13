# Stage 1: Build Next.js Static files
FROM node:18-alpine AS frontend-builder
WORKDIR /web-app
COPY web-app/package*.json ./
RUN npm ci
COPY web-app/ ./
RUN chmod -R +x node_modules/.bin
RUN npm run build

# Stage 2: Run Python Backend
FROM python:3.10-slim
ENV PYTHONUNBUFFERED=1 \
    PYTHONDONTWRITEBYTECODE=1 \
    PORT=7860

# Install Tesseract OCR
RUN apt-get update && apt-get install -y --no-install-recommends \
    tesseract-ocr \
    tesseract-ocr-eng \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /app

# Copy requirements and install
COPY backend/requirements.txt /app/
RUN pip install --no-cache-dir -r requirements.txt

# Copy shared utilities and backend source code
COPY shared /app/shared
COPY backend /app/backend

# Copy built frontend static files into the backend static folder
COPY --from=frontend-builder /web-app/out /app/backend/static

# Create SQLite cache database and give it write permissions
RUN touch /app/cache.db && chmod 777 /app/cache.db

EXPOSE 7860

CMD ["sh", "-c", "python -m uvicorn backend.main:app --host 0.0.0.0 --port $PORT"]
