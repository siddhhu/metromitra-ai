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

# Cloud Run sets $PORT; default keeps `docker run -p 8080:8080` working.
CMD ["sh", "-c", "uvicorn app:app --host 0.0.0.0 --port ${PORT}"]
