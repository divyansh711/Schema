# SchemaLens

**Design. Generate. Analyze. Migrate.**

SchemaLens is a full-stack workspace for database schema design and SQL workflows. Build a schema visually, move between ER diagrams and SQL, and use AI-assisted tools to explore, explain, and improve database work.

![SchemaLens database platform illustration](frontend/public/database_schema_3d_hub.png)

## What you can do

### Design schemas visually

Create tables and columns, mark primary and foreign keys, and visualize relationships in an ER diagram. Use the diagram as a starting point for SQL generation or further schema changes.

### Work between diagrams and SQL

Generate SQL from a schema, edit it in the SQL Playground, and convert supported SQL back into a diagram. Quick Convert combines these steps into a shorter loop:

```text
ER diagram → SQL → edit → updated ER diagram
```

### Explore schema changes

Compare old and new schema definitions, review detected changes, and get migration suggestions such as adding a column. Review generated SQL before using it on a database.

### Use AI-assisted database tools

Depending on configuration, the app can help explain SQL, draft SQL from natural-language requests, analyze schemas, suggest query improvements, and turn text into diagrams. AI output is a starting point and should be checked before use.

![SchemaLens AI illustration](frontend/public/ai_cyber_skeleton.png)

## How it is built

| Part | Technology | Location |
| --- | --- | --- |
| Web app | Next.js, React, TypeScript | `frontend/` |
| Backend API | Python, FastAPI | `app.py`, `routes/` |
| Data layer | SQLAlchemy, PostgreSQL-compatible configuration | `models.py`, `database.py`, `database/` |
| AI integration | Mistral API | Backend and frontend API routes |

## Repository layout

```text
.
├── app.py                 # FastAPI application
├── main.py                # Backend entry point helper
├── models.py              # SQLAlchemy models
├── config.py              # Backend configuration
├── database.py            # Database setup
├── routes/                # Backend API routes
├── services/              # Backend services and prompt helpers
├── utils/                 # Shared backend utilities
├── database/              # Schema and migration scripts
├── frontend/
│   ├── app/               # Next.js pages and API routes
│   ├── components/        # Reusable UI and page components
│   ├── lib/               # Frontend helpers and state
│   └── public/            # Static images and assets
├── requirements.txt       # Python dependencies
└── .env.example           # Environment variable template
```

## Run locally

### Requirements

- Python 3.11 or newer
- Node.js 20 or newer and npm
- PostgreSQL for persistent data
- Mistral API key for AI features

### Configure environment

Copy `.env.example` to `.env` in the project root and set the values you need. For frontend configuration, create `frontend/.env.local`:

```env
MISTRAL_API_KEY=your_mistral_api_key
NEXT_PUBLIC_API_URL=http://localhost:8000
NEXT_PUBLIC_GOOGLE_CLIENT_ID=your_google_client_id
```

Keep secret values such as API keys and payment secrets on the server. Do not use a `NEXT_PUBLIC_` prefix for secrets. Never commit `.env` or `frontend/.env.local`.

### Start the backend

From the project root:

```bash
python -m venv .venv
# Windows PowerShell
.venv\Scripts\Activate.ps1
# macOS/Linux: source .venv/bin/activate
pip install -r requirements.txt
uvicorn app:app --reload --host 127.0.0.1 --port 8000
```

### Start the frontend

In a second terminal:

```bash
cd frontend
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). The API is available at [http://localhost:8000](http://localhost:8000).

## Configuration notes

The backend uses environment variables for database access, Mistral, Google sign-in, and email OTP. Frontend API routes also support payment configuration. See `.env.example` and the code for the exact values needed by your setup. Some features require external credentials and will be unavailable until configured.

Database initialization and migration scripts are in `database/`. Review a script and confirm its target database before running it, especially when that database contains important data.

## Development

- Frontend package scripts are defined in `frontend/package.json`.
- Backend dependencies are listed in `requirements.txt`.
- No automated test suite is included in this source package. The frontend production build was verified during preparation.
- Uploaded files and generated output directories are excluded from this source package.

## License

No license file is currently included. Add a `LICENSE` file to state the terms for using and redistributing this project.
