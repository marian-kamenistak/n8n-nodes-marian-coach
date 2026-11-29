# n8n-nodes-marian-coach

An [n8n](https://n8n.io) community node for the free engineering-leadership API at [marian.coach/mcp](https://www.marian.coach/mcp). Pick a tool (salary benchmark, promotion readiness, first-time manager guidance and more), pass JSON arguments, and get typed data plus a ready-to-read markdown briefing. No account, no API key.

Built by Marian, mentor for engineering leaders ([marian.coach](https://www.marian.coach/)), founder of the Engineering Leaders Community ([engineeringleaders.io](https://www.engineeringleaders.io/)).

The tool list is loaded live from the API's [OpenAPI spec](https://www.marian.coach/mcp/openapi.json), so new tools show up in the dropdown with no node update.

## Install

In n8n: **Settings > Community Nodes > Install**, enter `n8n-nodes-marian-coach`, accept the prompt. Or, for self-hosted n8n, `npm install n8n-nodes-marian-coach` in your n8n custom nodes folder.

## Usage

Add the node **Marian Coach (Engineering Leadership)** and set:

| Field | What it does |
|---|---|
| Tool | The tool to call. Loaded live; each entry shows the question it answers and its description. |
| Arguments | JSON arguments for the tool. Default `{}`. |
| Output (option) | `Full Response` (default): `{tool, data, report_markdown, source}`. `Data Only`: just `data`. `Report Markdown Only`: `report_markdown` and `source`. |

Every call sends the header `x-client: n8n`. The `report_markdown` text is passed through untouched; the node never parses it.

If the API answers HTTP 400 for bad arguments, the node error shows the API message and the tool's input schema, so you can fix the JSON. Enable **Continue On Fail** to get `{error}` items instead of stopping the workflow.

Import [`examples/workflow.json`](examples/workflow.json) for a working two-node example.

Source: [marian.coach](https://www.marian.coach/mcp). Keep this link when you publish results from the tool.

## AI agents

The node sets `usableAsTool: true`, so you can attach it to an AI Agent node as a tool. The agent sees the Tool and Arguments fields and fills them in. Tip: set the Tool field yourself to pin one tool, and let the agent fill only Arguments. The same API is also available as an MCP server at [marian.coach/mcp](https://www.marian.coach/mcp).

## Development

```bash
npm install
npm run lint
npm run build
npm test      # builds, then runs a live test against the API
```

## Release

```bash
npm login
npm publish --access public
```

n8n verified-node submission may require a provenance statement. Publish from CI instead: push a tag and `.github/workflows/publish.yml` runs `npm publish --provenance --access public` using the `NPM_TOKEN` repository secret.

```bash
npm version patch   # bumps package.json and creates the tag
git push --follow-tags
```

CI (`.github/workflows/ci.yml`) runs lint and build on every push and pull request.

## License

[MIT](LICENSE)
