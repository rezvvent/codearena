<div align="center">

# CodeArena

### A production-minded competitive programming platform with a real judge pipeline

[![Next.js](https://img.shields.io/badge/Next.js_15-000000?style=for-the-badge&logo=nextdotjs&logoColor=white)](https://nextjs.org/)
[![FastAPI](https://img.shields.io/badge/FastAPI-05998B?style=for-the-badge&logo=fastapi&logoColor=white)](https://fastapi.tiangolo.com/)
[![PostgreSQL](https://img.shields.io/badge/PostgreSQL_16-4169E1?style=for-the-badge&logo=postgresql&logoColor=white)](https://www.postgresql.org/)
[![Redis](https://img.shields.io/badge/Redis_7-DC382D?style=for-the-badge&logo=redis&logoColor=white)](https://redis.io/)
[![Docker](https://img.shields.io/badge/Docker_Compose-2496ED?style=for-the-badge&logo=docker&logoColor=white)](https://docs.docker.com/compose/)

CodeArena combines problem authoring, a browser-based coding workspace, isolated execution,
live judging, persistent sessions, user-created challenges, and an administrative suite in one
Docker-first monorepo.

[Features](#features) · [Architecture](#architecture) · [Quick start](#quick-start) · [Testing](#testing) · [API](#api-and-services)

</div>

![CodeArena dashboard](docs/images/dashboard.jpg)

## What makes CodeArena different?

CodeArena is more than a CRUD demo with a code editor attached. A submission travels through a
dedicated Redis-backed worker, runs under explicit resource limits, produces per-test results,
and streams progress back to the interface. The platform also gives problem authors the tools
needed to create complete challenges with Markdown, LaTeX, visible examples, and hidden tests.

| Capability | What it provides |
| --- | --- |
| **Real judge pipeline** | Queued compilation and execution in a dedicated worker process |
| **Isolated execution** | CPU, memory, process, timeout, and output-size restrictions |
| **Live feedback** | Submission states from queued to compiling, running, and final verdict |
| **Rich problem workspace** | Monaco editor, language presets, Markdown, and KaTeX |
| **User-created problems** | Any authenticated user can publish challenges with sample and hidden tests |
| **Persistent sessions** | Short-lived JWT access cookies with rotating refresh sessions |
| **Authoring suite** | Draft autosave, live preview, test import, editing, and publishing controls |
| **Admin operations** | Platform statistics, user management, submission inspection, and re-runs |

## Product tour

### Browse and filter the problem set

Search by code or title, filter by difficulty, sort the catalog, and see solved or attempted
status at a glance.

![CodeArena problem catalog](docs/images/problem-set.jpg)

### Solve in a focused workspace

The problem statement, limits, examples, and code editor stay together. CodeArena supports
GNU C++17, GNU C++20, Python 3, and Node.js submissions.

![CodeArena problem workspace](docs/images/problem-workspace.jpg)

## Features

### For competitors

- Registration and login with persistent, rotating sessions
- Searchable and sortable challenge catalog
- Solved and attempted status tracking
- Monaco-powered editor with language-specific starter code
- Debounced solution draft autosave
- Live judging progress and detailed verdict pages
- Public profiles, submission history, and performance statistics

### For problem authors

- Publish custom programming challenges from the regular user interface
- Write statements, input/output specifications, and notes in Markdown
- Render mathematical notation with KaTeX
- Add visible sample cases and protected hidden cases
- Import test cases from JSON or structured text blocks
- Preview the complete challenge before publishing
- Keep unfinished form data safely autosaved in the browser

### For administrators

- Create, edit, publish, unpublish, and delete problems
- Maintain full hidden test suites
- Persist server-side authoring drafts
- Inspect platform metrics and registered users
- Review submissions and trigger judge re-runs

## Architecture

```mermaid
flowchart LR
    Browser["Next.js 15<br/>React 19"] -->|REST + cookies| API["FastAPI<br/>SQLAlchemy async"]
    Browser <-->|live submission events| API
    API <--> PostgreSQL[("PostgreSQL 16")]
    API -->|enqueue submission| Redis[("Redis 7")]
    Redis -->|blocking queue| Judge["Judge worker<br/>sandbox + checker"]
    Judge -->|verdicts + test results| PostgreSQL
    Judge -->|status events| Redis
```

### Submission lifecycle

```text
QUEUED → COMPILING → RUNNING → FINISHED
                                  ├── ACCEPTED
                                  ├── WRONG_ANSWER
                                  ├── TIME_LIMIT_EXCEEDED
                                  ├── MEMORY_LIMIT_EXCEEDED
                                  ├── RUNTIME_ERROR
                                  ├── COMPILATION_ERROR
                                  └── INTERNAL_ERROR
```

## Technology stack

| Layer | Technologies |
| --- | --- |
| Web | Next.js 15, React 19, TypeScript, Tailwind CSS, Monaco Editor |
| API | FastAPI, Pydantic v2, SQLAlchemy Async, Alembic |
| Data | PostgreSQL 16, Redis 7 |
| Auth | JWT access tokens, rotating opaque refresh tokens, HttpOnly cookies |
| Judge | Python worker, OS resource limits, language-specific compilers/runtimes |
| Rendering | React Markdown, KaTeX |
| Operations | Docker, Docker Compose, health checks |
| Testing | Pytest, pytest-asyncio, HTTPX, in-memory SQLite fixtures |

## Quick start

### Prerequisites

- Docker 24+
- Docker Compose v2

### Run the complete platform

```bash
git clone https://github.com/rezvvent/codearena.git
cd codearena
cp .env.example .env
docker compose up --build
```

Open [http://localhost:3000](http://localhost:3000) when the services are healthy.

The stack starts:

| Service | Address | Purpose |
| --- | --- | --- |
| Web | [localhost:3000](http://localhost:3000) | User interface |
| API | [localhost:8000](http://localhost:8000) | FastAPI application |
| API docs | [localhost:8000/api/docs](http://localhost:8000/api/docs) | Interactive OpenAPI reference |
| PostgreSQL | `localhost:5432` | Persistent application data |
| Redis | `localhost:6379` | Submission queue and live events |
| Judge worker | Internal service | Compilation, execution, and checking |

### Local administrator

The default development seed is:

```text
username: admin
password: admin123456
```

> [!IMPORTANT]
> Replace `JWT_SECRET`, `ADMIN_PASSWORD`, and database credentials before any public deployment.
> The defaults are intended only for local development.

### Helpful commands

```bash
make up       # build and start the stack
make logs     # follow service logs
make test     # run API and judge tests
make down     # stop containers
make clean    # stop containers and remove local volumes
```

## Configuration

Copy `.env.example` to `.env` and adjust the values for your environment.

| Variable | Description |
| --- | --- |
| `POSTGRES_USER`, `POSTGRES_PASSWORD`, `POSTGRES_DB` | Database credentials |
| `POSTGRES_PORT` | Host PostgreSQL port |
| `REDIS_PORT` | Host Redis port |
| `JWT_SECRET` | Access-token signing secret |
| `ACCESS_TOKEN_EXPIRE_MINUTES` | Access-token lifetime |
| `REFRESH_TOKEN_EXPIRE_DAYS` | Refresh-session lifetime |
| `ADMIN_USERNAME`, `ADMIN_EMAIL`, `ADMIN_PASSWORD` | Initial administrator seed |
| `API_BACKEND_URL` | Internal URL used by the Next.js API proxy |

The real `.env` file is ignored by Git.

## Judge behavior

Each submission is handled outside the API process:

1. The API validates the request, stores the source, and pushes a job to Redis.
2. The worker selects the compiler or interpreter for the requested language.
3. Source runs in a temporary sandbox with CPU, memory, process, timeout, and output limits.
4. The checker normalizes line endings and trailing whitespace before comparison.
5. Per-test results and the final verdict are saved to PostgreSQL.
6. Status events are published so the frontend can update without polling.

| Language | Identifier | Runtime |
| --- | --- | --- |
| GNU C++20 | `cpp20` | `g++ -O2 -std=c++20 -pipe -DONLINE_JUDGE` |
| GNU C++17 | `cpp17` | `g++ -O2 -std=c++17 -pipe -DONLINE_JUDGE` |
| Python 3 | `python3` | `python3 -u` |
| Node.js | `javascript` | `node --max-old-space-size=256` |

## Security model

- Passwords are stored as bcrypt hashes.
- Access and refresh credentials are set as HttpOnly cookies.
- Refresh tokens are stored only as SHA-256 hashes and rotate on refresh.
- Role checks protect administrative endpoints.
- Hidden test inputs and expected outputs are excluded from public problem responses.
- User code never executes inside the API process.
- Source size and test data limits are enforced before execution.

## Testing

```bash
# API tests
PYTHONPATH=apps/api .venv/bin/pytest apps/api/tests -v

# Judge and sandbox tests
PYTHONPATH=apps/judge .venv/bin/pytest apps/judge/tests -v
```

The suite covers registration, session rotation, role authorization, problem visibility,
user-created problems, hidden test protection, drafts, submission creation, checkers, and
sandbox failure modes.

## API and services

The REST API is mounted below `/api`. Core groups include:

- `/api/auth` — registration, login, refresh, logout, current user
- `/api/problems` — catalog, detail, user-created problems, drafts, submissions
- `/api/submissions` — history, filters, and detailed results
- `/api/users` — public profiles
- `/api/dashboard` — personalized statistics and recommendations
- `/api/admin` — authoring, test cases, users, metrics, and re-runs

Interactive schemas are available at `/api/docs` while the API is running.

## Repository layout

```text
.
├── apps
│   ├── api                 # FastAPI routes, services, models, schemas, tests
│   ├── judge               # queue worker, compilers, sandbox, checker, tests
│   └── web                 # Next.js application and reusable UI components
├── docs
│   └── images              # project screenshots used in this README
├── docker-compose.yml      # local multi-service environment
├── Makefile                # common development commands
└── .env.example            # safe configuration template
```

---

<div align="center">

Built by [@rezvvent](https://github.com/rezvvent)

</div>
