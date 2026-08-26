FROM python:3.12-slim

WORKDIR /app

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1

RUN apt-get update && apt-get install -y --no-install-recommends \
    build-essential \
    g++ \
    gcc \
    nodejs \
    npm \
    libpq-dev \
    curl \
    && rm -rf /var/lib/apt/lists/*

COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

# Create sandbox workspace directory
RUN mkdir -p /tmp/codearena_sandbox && chmod 777 /tmp/codearena_sandbox

COPY . .

CMD ["python", "-m", "src.main"]
