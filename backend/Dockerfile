FROM python:3.12-slim

WORKDIR /app

# Install optional Tesseract OCR binary and basic system deps
RUN apt-get update && apt-get install -y --no-install-recommends \
    tesseract-ocr \
    tesseract-ocr-eng \
    libpq-dev \
    && rm -rf /var/lib/apt/lists/*

COPY backend/requirements.txt /app/backend/requirements.txt
COPY ai-models/requirements.txt /app/ai-models/requirements.txt
COPY ai-models/pyproject.toml /app/ai-models/pyproject.toml

RUN pip install --no-cache-dir -r /app/backend/requirements.txt \
    && pip install --no-cache-dir -r /app/ai-models/requirements.txt

COPY ai-models /app/ai-models
COPY database /app/database
COPY backend /app/backend

RUN pip install --no-cache-dir -e /app/ai-models

ENV PYTHONPATH=/app/backend:/app/ai-models:/app/database
WORKDIR /app/backend

EXPOSE 8000
# Hosting platforms (Render, Railway) pass the port in $PORT; default 8000 for local/Compose.
CMD ["sh", "-c", "uvicorn app.main:app --host 0.0.0.0 --port ${PORT:-8000} --proxy-headers --forwarded-allow-ips=*"]
