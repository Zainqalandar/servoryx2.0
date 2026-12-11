# Servoryx local API

This starter API connects to a local MongoDB container. It does not need a MongoDB Atlas or other hosted URL.

## Start the API

From this directory:

```bash
npm run dev
```

The API listens on `http://localhost:3000`.

Open interactive API documentation in a browser at `http://localhost:3000/api-docs`. The OpenAPI JSON document is available at `http://localhost:3000/api-docs.json`.

## Endpoints

- `GET /api/test` — confirms the API is running.
- `/api-docs` — interactive Swagger UI for the API.

To open a MongoDB shell from Ubuntu, run `mongosh mongodb://127.0.0.1:27017/servoryx_local`. If you want the shell inside the container, run `docker exec -it servoryx-local-mongo mongosh servoryx_local`. A MongoDB VS Code extension can connect to `mongodb://127.0.0.1:27017/servoryx_local`.

The database port is bound to localhost for local development.
