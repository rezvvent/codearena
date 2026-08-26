.PHONY: help up down build logs test migrate seed clean

help:
	@echo "CodeArena Competitive Programming Platform"
	@echo "Available commands:"
	@echo "  make up        - Start all services (PostgreSQL, Redis, API, Judge Worker, Web)"
	@echo "  make down      - Stop all running containers"
	@echo "  make build     - Rebuild all Docker images"
	@echo "  make logs      - Stream logs from all services"
	@echo "  make test      - Run automated backend and judge unit tests"
	@echo "  make clean     - Stop containers and remove volumes"

up:
	docker compose up --build -d

down:
	docker compose down

build:
	docker compose build

logs:
	docker compose logs -f

test:
	PYTHONPATH=apps/api .venv/bin/pytest apps/api/tests -v
	PYTHONPATH=apps/judge .venv/bin/pytest apps/judge/tests -v

clean:
	docker compose down -v
