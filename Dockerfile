# Production container for the trackwise.ai FastAPI backend, hosted A2A agents, and Agent Skills (D231).
# Targets Python 3.14 to match CI (.github/workflows/ci.yml) and runs as a non-root user.
FROM python:3.14-slim

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PIP_NO_CACHE_DIR=1 \
    PIP_DISABLE_PIP_VERSION_CHECK=1

WORKDIR /app

COPY requirements.txt ./
RUN pip install --no-cache-dir -r requirements.txt

COPY backend ./backend
COPY agents ./agents
COPY skills ./skills

RUN useradd --create-home --shell /usr/sbin/nologin appuser \
    && chown -R appuser:appuser /app

USER appuser

EXPOSE 8000

CMD ["python", "backend/start.py"]
