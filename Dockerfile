FROM node:22-bookworm-slim AS ui
WORKDIR /build
COPY frontend/package*.json ./
RUN npm ci
COPY frontend/ .
RUN npm run build

FROM python:3.12-slim
ENV PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1 PORT=8000
WORKDIR /app/backend
COPY backend/requirements.txt .
RUN python -m pip install --no-cache-dir -r requirements.txt
COPY backend/app ./app
COPY --from=ui /build/dist /app/frontend/dist
RUN useradd --system --create-home student && mkdir -p data && chown student:student data
USER student
EXPOSE 8000
CMD ["sh","-c","exec python -m uvicorn app.main:app --host 0.0.0.0 --port \"$PORT\""]

