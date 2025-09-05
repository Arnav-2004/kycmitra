Server for simple RAG over KYC docs

Environment variables

- PORT: 8787 by default
- WATSONX_API_KEY: IBM Cloud IAM token (bearer)
- WATSONX_PROJECT_ID: watsonx.ai project id
- WATSONX_REGION: e.g., us-south, eu-de
- WATSONX_DISABLE: set to 1 to skip LLM call

Endpoints

- POST /api/ingest { documents: [{ text, meta?: { source?: string, page?: number } }] }
- POST /api/chat { query: string }

Docling/Data Prep Kit ingest
Create chunks via Python and POST to /api/ingest.
