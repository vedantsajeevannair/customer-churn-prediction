# Stage 1: Build React Frontend
FROM node:20-slim AS frontend-builder
WORKDIR /app/frontend
COPY app/frontend/package*.json ./
RUN npm ci
COPY app/frontend/ ./
RUN npm run build

# Stage 2: Run Python Backend
FROM python:3.13-slim
WORKDIR /app

# Install python dependencies
COPY app/backend/requirements.txt ./app/backend/
RUN pip install --no-cache-dir -r app/backend/requirements.txt

# Copy all source files
COPY . .

# Copy build files from frontend-builder stage
COPY --from=frontend-builder /app/frontend/dist ./app/frontend/dist

EXPOSE 8000

CMD ["sh", "-c", "uvicorn app.backend.main:app --host 0.0.0.0 --port ${PORT:-8000}"]
