# @orvix-id/pi

[Pi](https://pi.dev) extension for the **Orvix Coding Plan**. Pi runs the agent; this extension connects it to
`https://api.orvix.id/coding/v1` and keeps every session on the prompt cache.

Pi is the lightest of the supported harnesses: in our measurements a Pi session sent about a third of the prompt
tokens of the same task in OpenCode, so your Coding quota lasts longest here.

Using OpenCode or Oh My Pi instead? See [@orvix-id/opencode](https://github.com/Orvix-id/opencode-plugin) and
[@orvix-id/omp](https://github.com/Orvix-id/omp-plugin).

One install registers two providers:

| Provider | Pays with | Endpoint | Key variable | Key scope |
| --- | --- | --- | --- | --- |
| **`orvix-coding/*`** | Coding Plan, AI Plan, campaigns | `https://api.orvix.id/coding/v1` | `ORVIX_CODING_API_KEY` | `coding:invoke` |
| **`orvix/*`** | Orvix Credits, Token Plans | `https://api.orvix.id/v1` | `ORVIX_API_KEY` | `ai:invoke` |

**Bought a Coding Plan or AI Plan? Pick models from `orvix-coding`.** The same model under `orvix` bills Orvix
Credits, and with an empty balance it fails with `insufficient Orvix Credits` even though your plan has quota
left. Model names end in `(Orvix Coding)` or `(Orvix)` so you can tell them apart. The extension never switches between the two on an error. A provider whose key variable is unset simply
lists no models.

## Setup

1. **Create a Coding key.** In [platform.orvix.id/api-keys](https://platform.orvix.id/api-keys), create a key and
   tick **Orvix Coding** (`coding:invoke`). The default AI Router scope (`ai:invoke`) is not enough; Coding
   endpoints answer `401 coding:invoke scope required`.
2. **Expose the key** to Pi:

   ```bash
   export ORVIX_CODING_API_KEY="orv-sk_live_..."
   ```

   For the `orvix` provider, create a key with **AI Router** (`ai:invoke`) and export it as `ORVIX_API_KEY`. One
   key with both scopes can go in both variables; `orvix-coding` also falls back to `ORVIX_API_KEY` when only that
   one is set. Put them in your shell profile or secret manager rather than
   typing them into commands you share.
3. **Install the extension**, then restart Pi or run `/reload`:

   ```bash
   pi install npm:@orvix-id/pi
   ```

   To try it once without installing: `pi -e npm:@orvix-id/pi`.
4. **Pick a model:** `pi --model orvix-coding/deepseek-v4-flash`, or `/model` inside Pi.

Full Coding Plan guide, including other clients: [docs.orvix.id/coding-plan](https://docs.orvix.id/coding-plan).

## Models

Each provider reads its list from its own `GET /models` when the key is available: `orvix-coding` gets the
Coding lineup your plan covers, `orvix` gets the `/v1` chat catalogue (image, video, audio and embedding models
are left out). Without network access the extension falls back to the lineup it shipped with. Model ids drop the
`orvix/` prefix: `orvix-coding/glm-5.2` and `orvix/glm-5.2` both call `orvix/glm-5.2` on their endpoint. Pi's thinking levels map to `reasoning_effort`; levels a
model does not support are clamped instead of sent.

## What the extension does

| Piece | Why |
| --- | --- |
| Providers `orvix-coding` and `orvix` on Pi's built-in `openai-completions` API | Message conversion, tools, and usage accounting stay Pi's own. |
| `session_id` added in `before_provider_request` (`orvix-coding`) | Orvix keeps a session on the same upstream route and prompt cache only when the request body carries `session_id`. Pi's session id is stable across `--continue`. |
| `orvix/` restored in `before_provider_request` (`orvix`) | On `/v1` the prefix selects Orvix Credits; without it the id would be read as a BYOK model. |
| `x-orvix-coding-client` header | Reports the client name and extension version. Used for diagnostics only. |

## Troubleshooting

| Symptom | Cause |
| --- | --- |
| `insufficient Orvix Credits` | You picked an `orvix/*` model. Plan quota is used only by `orvix-coding/*`. |
| `No models available` | The extension is not installed, or neither `ORVIX_CODING_API_KEY` nor `ORVIX_API_KEY` is set in Pi's environment. |
| `403 coding_not_entitled` | The account has no active Coding Plan (or AI Plan) that covers the request. |
| `401 coding:invoke scope required` | The key was created without the **Orvix Coding** scope. |
| `429 coding_concurrency_exceeded` | Too many Coding requests in flight at once. Pi retries; `retry_after` is a few seconds. |
| `429 coding_quota_exceeded` | A 5-hour, weekly, or monthly window is used up. `resets_at` says when. |

## Development

```bash
bun install
bun run check
bun run probe        # 3 real Pi turns against a local mock, reports prefix reuse per request
```

## License

MIT
