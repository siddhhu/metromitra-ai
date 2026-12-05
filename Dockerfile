# Cloud Run entry point: one container serving the FastAPI API and the static UI.
# Mirrors backend/Dockerfile but sits at the repo root so `gcloud run deploy --source .`
# picks it up as the build recipe.
FROM python:3.12-slim

WORKDIR /app
ENV PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1 PORT=8080

COPY backend/requirements.txt ./backend/requirements.txt
RUN pip install --no-cache-dir -r backend/requirements.txt

COPY index.html ./
COPY assets ./assets
COPY data ./data
COPY backend ./backend

WORKDIR /app/backend
EXPOSE 8080

# Cloud Run injects $PORT (8080 by default).
CMD ["sh", "-c", "uvicorn app:app --host 0.0.0.0 --port ${PORT}"]
