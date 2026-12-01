import { expect, test } from "bun:test";
import { CODING_MODELS, KNOWN_MODELS } from "../src/constants.ts";
import orvix, { withSessionID } from "../src/index.ts";
import { fetchModelIDs, localID, thinkingLevelMap, toModelConfig } from "../src/models.ts";

test("withSessionID adds the session and respects an existing one", () => {
  expect(withSessionID({ model: "glm-5.2" }, "s1")).toEqual({ model: "glm-5.2", session_id: "s1" });
  expect(withSessionID({ session_id: "mine" }, "s1")).toBeUndefined();
  expect(withSessionID({ model: "x" }, undefined)).toBeUndefined();
  expect(withSessionID([1, 2], "s1")).toBeUndefined();
});

test("model config strips the prefix and maps thinking levels", () => {
  expect(localID("orvix/glm-5.2")).toBe("glm-5.2");
  const glm = toModelConfig("orvix/glm-5.2") as any;
  expect(glm.id).toBe("glm-5.2");
  expect(glm.reasoning).toBe(true);
  expect(glm.thinkingLevelMap.off).toBe("none");
  const ds = thinkingLevelMap(KNOWN_MODELS["deepseek-v4-pro"]!.efforts!);
  expect(ds.medium).toBeNull();
  expect(ds.high).toBe("high");
  const flash = toModelConfig("orvix/deepseek-v4-flash") as any;
  expect(flash.reasoning).toBe(false);
  expect(flash.thinkingLevelMap).toBeUndefined();
});

test("fetchModelIDs reads the OpenAI list shape", async () => {
  const fake = (async () => Response.json({ data: [{ id: "orvix/glm-5.2" }, { id: 3 }] })) as unknown as typeof fetch;
  expect(await fetchModelIDs("https://x/coding/v1", "k", undefined, fake)).toEqual(["orvix/glm-5.2"]);
});

test("fetchModelIDs drops non-chat models from the /v1 catalogue", async () => {
  const fake = (async () =>
    Response.json({ data: [{ id: "orvix/glm-5.2" }, { id: "orvix/flux-2-pro" }, { id: "text-embedding-3" }] })) as unknown as typeof fetch;
  expect(await fetchModelIDs("https://x/v1", "k", undefined, fake)).toEqual(["orvix/glm-5.2"]);
});

test("extension registers both providers and only touches its own requests", async () => {
  const providers: Record<string, any> = {};
  const handlers: Record<string, Function> = {};
  orvix({
    registerProvider: (name: string, config: any) => (providers[name] = config),
    on: (event: string, fn: Function) => (handlers[event] = fn),
  } as any);
  expect(Object.keys(providers)).toEqual(["orvix-coding", "orvix"]);
  expect(providers["orvix-coding"].baseUrl).toBe("https://api.orvix.id/coding/v1");
  expect(providers["orvix-coding"].apiKey).toBe("$ORVIX_CODING_API_KEY");
  expect(providers["orvix-coding"].models.length).toBe(Object.keys(CODING_MODELS).length);
  expect(providers.orvix.baseUrl).toBe("https://api.orvix.id/v1");
  expect(providers.orvix.apiKey).toBe("$ORVIX_API_KEY");
  expect(providers.orvix.models.length).toBe(Object.keys(KNOWN_MODELS).length);

  const hook = handlers.before_provider_request!;
  const ctx = (providerID: string) => ({ model: { provider: providerID }, sessionManager: { getSessionId: () => "s1" } });
  expect(hook({ payload: { a: 1 } }, ctx("orvix-coding"))).toEqual({ a: 1, session_id: "s1" });
  expect(hook({ payload: { model: "glm-5.2" } }, ctx("orvix"))).toEqual({ model: "orvix/glm-5.2" });
  expect(hook({ payload: { model: "my-byok-model" } }, ctx("orvix"))).toBeUndefined();
  expect(hook({ payload: { a: 1 } }, ctx("openai"))).toBeUndefined();
});

test("a live /v1 catalogue decides which ids get the orvix/ prefix", async () => {
  const providers: Record<string, any> = {};
  const handlers: Record<string, Function> = {};
  orvix({
    registerProvider: (name: string, config: any) => (providers[name] = config),
    on: (event: string, fn: Function) => (handlers[event] = fn),
  } as any);
  const real = globalThis.fetch;
  globalThis.fetch = (async () => Response.json({ data: [{ id: "orvix/new-model" }, { id: "glm-5.2" }] })) as any;
  try {
    const models = await providers.orvix.refreshModels({ allowNetwork: true, credential: { type: "api_key", key: "k" } });
    expect(models.map((m: any) => m.id)).toEqual(["new-model", "glm-5.2"]);
  } finally {
    globalThis.fetch = real;
  }
  const ctx = { model: { provider: "orvix" }, sessionManager: { getSessionId: () => "s1" } };
  expect(handlers.before_provider_request!({ payload: { model: "new-model" } }, ctx)).toEqual({ model: "orvix/new-model" });
  expect(handlers.before_provider_request!({ payload: { model: "glm-5.2" } }, ctx)).toBeUndefined();
});

test("names say which wallet pays, and Coding falls back to ORVIX_API_KEY", () => {
  expect(toModelConfig("orvix/glm-5.2").name).toBe("GLM 5.2 (Orvix Coding)");
  expect(toModelConfig("orvix/glm-5.2", "orvix").name).toBe("GLM 5.2 (Orvix)");
  expect(toModelConfig("orvix/qwen-3.9-max", "orvix").name).toBe("Qwen 3.9 Max (Orvix)");

  const saved = { coding: process.env.ORVIX_CODING_API_KEY, general: process.env.ORVIX_API_KEY };
  delete process.env.ORVIX_CODING_API_KEY;
  process.env.ORVIX_API_KEY = "k";
  try {
    const providers: Record<string, any> = {};
    orvix({ registerProvider: (name: string, config: any) => (providers[name] = config), on: () => {} } as any);
    expect(providers["orvix-coding"].apiKey).toBe("$ORVIX_API_KEY");
    expect(providers.orvix.apiKey).toBe("$ORVIX_API_KEY");
  } finally {
    if (saved.coding === undefined) delete process.env.ORVIX_CODING_API_KEY;
    else process.env.ORVIX_CODING_API_KEY = saved.coding;
    if (saved.general === undefined) delete process.env.ORVIX_API_KEY;
    else process.env.ORVIX_API_KEY = saved.general;
  }
});
