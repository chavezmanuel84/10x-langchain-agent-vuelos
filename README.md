# 10Xbuilder Agents

Agent with LangChain and TypeScript (ESM) that uses tools for calculations, current time, and flight-budget estimation with real flight data.

## Requirements

- Node.js 20+
- npm 10+
- OpenRouter API key
- SerpAPI API key

## Installation

```bash
npm install
```

## Environment setup

This project loads configuration from `env.local` at the repository root.

```bash
OPENROUTER_API_KEY=your_openrouter_api_key
OPENROUTER_MODEL=openai/gpt-4o-mini
OPENROUTER_BASE_URL=https://openrouter.ai/api/v1
OPENROUTER_TEMPERATURE=0
OPENROUTER_HTTP_REFERER=https://your-app-domain.com
OPENROUTER_APP_TITLE=10Xbuilder Agents
SERPAPI_API_KEY=your_serpapi_api_key
DEFAULT_ORIGIN_IATA=BOG
```

Required flight-related variables:

- `SERPAPI_API_KEY`: required to query Google Flights / Google Travel Explore through SerpAPI.
- `DEFAULT_ORIGIN_IATA`: fallback origin airport IATA used when the user does not provide an origin.

## Run in development

```bash
npm run dev
```

With a custom question:

```bash
npm run dev -- "What is 25% of 240 and what time is it now?"
```

Flight budget example (Spanish):

```bash
npm run dev -- 'Calcula el costo de un viaje desde Bogota a New York, con un presupuesto de 4000 dolares, en Abril de 2026'
```

## Scripts

- `npm run dev`: runs the agent with `tsx`.
- `npm run build`: compiles to `dist/`.
- `npm run start`: runs the compiled build.
- `npm run test`: runs tests once.
- `npm run test:watch`: runs tests in watch mode.
- `npm run lint`: runs ESLint.
- `npm run typecheck`: validates types without emitting build output.

## Architecture overview

The project is organized in layers so each concern stays isolated and easy to evolve:

- **Interface layer**: `src/index.ts` provides a CLI entry point and sends user input to the agent runtime.
- **Application layer**: `src/agent/runAgent.ts` exposes a single execution function and supports dependency injection for testing.
- **Composition layer**: `src/agent/createAgent.ts` assembles model, prompt, and tools into an `AgentExecutor`.
- **Domain capabilities**: `src/agent/tools/*` defines reusable tools such as `calculator`, `current_time`, `resolve_location`, and `search_flights`.
- **Configuration layer**: `src/config/env.ts` loads and validates environment variables with `zod`.

For a deeper architectural breakdown, see `docs/architecture.md`.

## Project structure

- `src/index.ts`: CLI entry point.
- `src/config/env.ts`: environment loading and validation.
- `src/agent`: agent setup, prompt, tools, and runner.
- `tests`: Vitest test suite.
- `docs/architecture.md`: architecture documentation.

## Available tools

- `calculator`: evaluates simple math expressions.
- `current_time`: returns current time.
- `resolve_location`: resolves a user destination (city/country/airport code) into search parameters.
- `search_flights`: queries SerpAPI (`google_flights` or `google_travel_explore`) and returns a simplified top-3 result set.

## Add a new tool

1. Create a new file in `src/agent/tools`.
2. Export the tool using LangChain `tool(...)`.
3. Register it in `src/agent/createAgent.ts`.
4. Update `src/agent/prompt.ts` to describe when to use it.

## Notes

The `calculator` tool currently uses `Function(...)`. For production usage, replace it with a safe parser/evaluator.

## Troubleshooting

- **Budget amount disappears (e.g. `$4000`)**:
  - In `zsh`, `$...` expands as a shell variable inside double quotes.
  - Use single quotes:
    - `npm run dev -- '... presupuesto de $4000 ...'`
  - Or escape the dollar sign:
    - `npm run dev -- "... presupuesto de \$4000 ..."`
  - Or remove the dollar sign:
    - `npm run dev -- "... presupuesto de 4000 ..."`

- **Node engine warnings during install (`EBADENGINE`)**:
  - Use Node 20 LTS or 22 LTS (Node 21 can trigger warnings in some transitive dependencies).
