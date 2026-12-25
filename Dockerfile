FROM node:24-bookworm-slim AS dashboard
WORKDIR /ui
COPY frontend/ .
RUN npm install && npm run build

FROM python:3.12-slim-bookworm
ENV PYTHONDONTWRITEBYTECODE=1 OPENBLAS_NUM_THREADS=1 OMP_NUM_THREADS=2 DBT_SEND_ANONYMOUS_USAGE_STATS=false
WORKDIR /app
COPY requirements.txt .
RUN apt-get update && apt-get install -y --no-install-recommends libgomp1 && rm -rf /var/lib/apt/lists/* \
    && pip install --no-compile --no-cache-dir -r requirements.txt \
    && useradd -m analyst && mkdir -p data powerbi/export && chown -R analyst:analyst /app
COPY --chown=analyst:analyst . .
COPY --from=dashboard /ui/dist frontend/dist
USER analyst
EXPOSE 3000
CMD ["python","-m","uvicorn","backend.main:app","--host","0.0.0.0","--port","3000"]
