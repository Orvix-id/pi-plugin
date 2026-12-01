import type { ExtensionAPI, ProviderModelConfig } from "@earendil-works/pi-coding-agent";
import {
  CLIENT_HEADER,
  CLIENT_NAME,
  CLIENT_VERSION_HEADER,
  GENERAL_PROVIDER_ID,
  MODEL_PREFIX,
  PLUGIN_VERSION,
  PROVIDER_ID,
  ROUTES,
  credentialEnv,
  credentialEnvNames,
  fallbackModelIDs,
} from "./constants.ts";
import { fallbackModels, fetchModelIDs, localID, toModelConfig } from "./models.ts";

/**
 * Adds `session_id` to a chat payload so `/coding/v1` keeps route affinity and
 * the prompt cache. The API reads it only from the body. A payload that
 * already carries one is left alone.
 */
export function withSessionID(payload: unknown, sessionID: string | undefined): unknown {
  if (!sessionID || !payload || typeof payload !== "object" || Array.isArray(payload)) return undefined;
  const record = payload as Record<string, unknown>;
  if (typeof record.session_id === "string" && record.session_id.trim()) return undefined;
  return { ...record, session_id: sessionID };
}

/**
 * Restores `orvix/` on a managed model sent to `/v1`, where the prefix selects
 * Orvix Credits. Ids the catalogue listed without it (BYOK) pass unchanged.
 */
export function withManagedPrefix(payload: unknown, managed: ReadonlySet<string>): unknown {
  if (!payload || typeof payload !== "object" || Array.isArray(payload)) return undefined;
  const record = payload as Record<string, unknown>;
  if (typeof record.model !== "string" || !managed.has(record.model)) return undefined;
  return { ...record, model: `${MODEL_PREFIX}${record.model}` };
}

export default function orvix(pi: ExtensionAPI) {
  const managed = new Set(fallbackModelIDs(GENERAL_PROVIDER_ID));

  for (const route of ROUTES) {
    const baseUrl = process.env[route.baseUrlEnv] || route.baseUrl;
    const fallback = fallbackModels(route.id);

    pi.registerProvider(route.id, {
      name: route.name,
      baseUrl,
      apiKey: `$${credentialEnv(route)}`,
      api: "openai-completions",
      headers: {
        [CLIENT_HEADER]: CLIENT_NAME,
        [CLIENT_VERSION_HEADER]: PLUGIN_VERSION,
      },
      models: fallback,
      async refreshModels(context): Promise<ProviderModelConfig[]> {
        if (!context.allowNetwork) return fallback;
        const key = context.credential?.type === "api_key" ? context.credential.key : undefined;
        const apiKey = key || credentialEnvNames(route).map((name) => process.env[name]).find(Boolean);
        if (!apiKey) return fallback;
        try {
          const ids = await fetchModelIDs(baseUrl, apiKey, context.signal);
          if (ids.length === 0) return fallback;
          if (route.id === GENERAL_PROVIDER_ID) {
            managed.clear();
            for (const id of ids) if (id.startsWith(MODEL_PREFIX)) managed.add(localID(id));
          }
          return ids.map((id) => toModelConfig(id, route.id));
        } catch {
          return fallback;
        }
      },
    });
  }

  pi.on("before_provider_request", (event, ctx) => {
    if (ctx.model?.provider === PROVIDER_ID) {
      return withSessionID(event.payload, ctx.sessionManager.getSessionId());
    }
    if (ctx.model?.provider === GENERAL_PROVIDER_ID) {
      return withManagedPrefix(event.payload, managed);
    }
  });
}
