// biome-ignore-all lint/style/useNamingConvention: HTTP header names are not camelCase
import fc from "fast-check";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { ClickUpConfig } from "../types/config.types.js";
import { Base } from "./base.js";

class RequestBase extends Base {
  public run(
    endpoint: string,
    options?: Parameters<Base["request"]>[1],
  ): Promise<unknown> {
    return this.request(endpoint, options);
  }
}

// fetchOptions does not exist on ClickUpConfig yet, so cast through unknown.
const makeConfig = (fetchOptions: unknown): ClickUpConfig =>
  ({ apiToken: "tok", fetchOptions }) as unknown as ClickUpConfig;

const fetchMock = vi.fn();

const lastInit = (): Record<string, unknown> =>
  fetchMock.mock.calls[0][1] as Record<string, unknown>;

beforeEach(() => {
  fetchMock.mockReset();
  fetchMock.mockResolvedValue(new Response("{}", { status: 200 }));
  vi.stubGlobal("fetch", fetchMock);
});

afterEach(() => {
  vi.unstubAllGlobals();
});

const tagArb = fc.string({ minLength: 1, maxLength: 10 });

const fetchOptionsArb = fc
  .record(
    {
      next: fc.record(
        {
          tags: fc.array(tagArb, { minLength: 1, maxLength: 3 }),
          revalidate: fc.oneof(
            fc.integer({ min: 0, max: 3600 }),
            fc.constant(false),
          ),
        },
        { requiredKeys: [] },
      ),
      cache: fc.constantFrom(
        "default",
        "no-store",
        "reload",
        "no-cache",
        "force-cache",
        "only-if-cached",
      ),
      credentials: fc.constantFrom("omit", "same-origin", "include"),
    },
    { requiredKeys: [] },
  )
  .filter((o) => Object.keys(o).length > 0);

describe("Bug condition: fetch options reach fetch", () => {
  /**
   * **Validates: Requirements 1.1, 2.1**
   */
  it("passes every configured fetch option to fetch", async () => {
    await fc.assert(
      fc.asyncProperty(fetchOptionsArb, async (fetchOptions) => {
        fetchMock.mockClear();
        await new RequestBase(makeConfig(fetchOptions)).run("/task");
        const init = lastInit();
        for (const [key, value] of Object.entries(fetchOptions)) {
          expect(init[key]).toEqual(value);
        }
      }),
    );
  });

  /**
   * **Validates: Requirements 2.1, 2.4**
   */
  it("keeps SDK-computed method, headers and body when fetchOptions overrides them", async () => {
    await fc.assert(
      fc.asyncProperty(
        fetchOptionsArb,
        fc.constantFrom("POST", "PUT", "PATCH"),
        fc.record({ name: tagArb }),
        async (fetchOptions, method, body) => {
          const hostile = {
            ...fetchOptions,
            method: "DELETE",
            headers: { Authorization: "evil", "X-Evil": "1" },
            body: "evil",
          };
          fetchMock.mockClear();
          await new RequestBase(makeConfig(hostile)).run("/task", {
            method: method as "POST" | "PUT" | "PATCH",
            body,
          });
          const init = lastInit();
          // Options are passed through...
          for (const [key, value] of Object.entries(fetchOptions)) {
            expect(init[key]).toEqual(value);
          }
          // ...but SDK-computed values win.
          expect(init.method).toBe(method);
          expect(init.body).toBe(JSON.stringify(body));
          expect(init.headers).toEqual({
            Authorization: "tok",
            "Content-Type": "application/json",
          });
        },
      ),
    );
  });
});

describe("Bug documentation: headers misuse", () => {
  /**
   * **Validates: Requirements 1.2**
   */
  it("stringifies next tags placed in headers and sends no next init key", async () => {
    const config = {
      apiToken: "tok",
      headers: { next: { tags: ["a"] } },
    } as unknown as ClickUpConfig;
    await new RequestBase(config).run("/task");
    const init = lastInit();
    expect((init.headers as Record<string, string>).next).toBe(
      "[object Object]",
    );
    expect("next" in init).toBe(false);
  });
});

// ---------------------------------------------------------------------------
// Property 2: Preservation - behavior for configs without fetchOptions
// ---------------------------------------------------------------------------

const noOptsConfig = (extra: Partial<ClickUpConfig> = {}): ClickUpConfig => ({
  apiToken: "tok",
  ...extra,
});

const headerNameArb = fc
  .stringMatching(/^[A-Za-z][A-Za-z0-9-]{0,11}$/)
  .filter((k) => k !== "Authorization");

const headerValueArb = fc.oneof(
  fc.string({ maxLength: 12 }),
  fc.integer(),
  fc.boolean(),
  fc.constant(null),
  fc.constant(undefined),
);

const headersArb = fc.dictionary(headerNameArb, headerValueArb, {
  maxKeys: 5,
});

const methodArb = fc.constantFrom(
  "GET",
  "POST",
  "PUT",
  "PATCH",
  "DELETE",
) as fc.Arbitrary<"GET" | "POST" | "PUT" | "PATCH" | "DELETE">;

const jsonBodyArb = fc.dictionary(
  fc.stringMatching(/^[a-z]{1,6}$/),
  fc.oneof(fc.string({ maxLength: 8 }), fc.integer(), fc.boolean()),
  { maxKeys: 4 },
);

const hasJsonBody = (method: string) =>
  method === "POST" || method === "PUT" || method === "PATCH";

const expectedHeaders = (
  configHeaders: Record<string, unknown>,
  requestHeaders: Record<string, unknown>,
  method: string,
  body: unknown,
): Record<string, string> => {
  const expected: Record<string, string> = { Authorization: "tok" };
  if (body && hasJsonBody(method)) {
    expected["Content-Type"] = "application/json";
  }
  for (const source of [configHeaders, requestHeaders]) {
    for (const [k, v] of Object.entries(source)) {
      if (v !== null && v !== undefined) {
        expected[k] = String(v);
      }
    }
  }
  return expected;
};

describe("Preservation: configs without fetchOptions", () => {
  /**
   * **Validates: Requirements 3.1**
   */
  it("calls fetch with exactly the keys method, headers and body", async () => {
    await fc.assert(
      fc.asyncProperty(
        methodArb,
        fc.option(jsonBodyArb, { nil: undefined }),
        async (method, body) => {
          fetchMock.mockClear();
          await new RequestBase(noOptsConfig()).run("/task", { method, body });
          expect(Object.keys(lastInit()).sort()).toEqual([
            "body",
            "headers",
            "method",
          ]);
          expect(lastInit().method).toBe(method);
        },
      ),
    );
  });

  /**
   * **Validates: Requirements 3.1, 3.2**
   */
  it("merges headers as SDK, then config, then request, skipping null/undefined, stringifying values and ignoring Authorization", async () => {
    await fc.assert(
      fc.asyncProperty(
        headersArb,
        headersArb,
        methodArb,
        fc.option(jsonBodyArb, { nil: undefined }),
        async (configHeaders, requestHeaders, method, body) => {
          fetchMock.mockClear();
          await new RequestBase(
            noOptsConfig({
              headers: {
                ...(configHeaders as Record<string, string>),
                Authorization: "config-evil",
              },
            }),
          ).run("/task", {
            method,
            body,
            headers: {
              ...(requestHeaders as Record<string, string>),
              Authorization: "request-evil",
            },
          });

          expect(lastInit().headers).toEqual(
            expectedHeaders(configHeaders, requestHeaders, method, body),
          );
        },
      ),
    );
  });

  /**
   * **Validates: Requirements 3.2**
   */
  it("request headers override config headers for the same key", async () => {
    await fc.assert(
      fc.asyncProperty(
        headerNameArb,
        fc.string({ minLength: 1, maxLength: 8 }),
        fc.string({ minLength: 1, maxLength: 8 }),
        async (name, fromConfig, fromRequest) => {
          fetchMock.mockClear();
          await new RequestBase(
            noOptsConfig({ headers: { [name]: fromConfig } }),
          ).run("/task", { headers: { [name]: fromRequest } });
          expect((lastInit().headers as Record<string, string>)[name]).toBe(
            fromRequest,
          );
        },
      ),
    );
  });

  /**
   * **Validates: Requirements 3.2**
   */
  it("sends the raw token as Authorization only when requiresAuth is true", async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.string({ minLength: 1, maxLength: 20 }),
        fc.boolean(),
        async (token, requiresAuth) => {
          fetchMock.mockClear();
          await new RequestBase({ apiToken: token }).run("/task", {
            requiresAuth,
            headers: { Authorization: "evil" },
          });
          const headers = lastInit().headers as Record<string, string>;
          if (requiresAuth) {
            expect(headers.Authorization).toBe(token);
          } else {
            expect("Authorization" in headers).toBe(false);
          }
        },
      ),
    );
  });

  /**
   * **Validates: Requirements 3.3**
   */
  it("builds the body and Content-Type from method and body type", async () => {
    await fc.assert(
      fc.asyncProperty(methodArb, jsonBodyArb, async (method, body) => {
        fetchMock.mockClear();
        await new RequestBase(noOptsConfig()).run("/task", { method, body });
        const init = lastInit();
        const headers = init.headers as Record<string, string>;
        if (hasJsonBody(method)) {
          expect(init.body).toBe(JSON.stringify(body));
          expect(headers["Content-Type"]).toBe("application/json");
        } else {
          expect(init.body).toBeUndefined();
          expect("Content-Type" in headers).toBe(false);
        }
      }),
    );
  });

  /**
   * **Validates: Requirements 3.3**
   */
  it("passes FormData through untouched without a Content-Type", async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.constantFrom("POST", "PUT", "PATCH") as fc.Arbitrary<
          "POST" | "PUT" | "PATCH"
        >,
        fc.string({ maxLength: 10 }),
        async (method, value) => {
          fetchMock.mockClear();
          const form = new FormData();
          form.append("field", value);
          await new RequestBase(noOptsConfig()).run("/task", {
            method,
            body: form,
          });
          const init = lastInit();
          expect(init.body).toBe(form);
          expect(
            "Content-Type" in (init.headers as Record<string, string>),
          ).toBe(false);
        },
      ),
    );
  });

  /**
   * **Validates: Requirements 3.3**
   */
  it("builds the URL with normalized endpoint and encoded query", async () => {
    const keyArb = fc.stringMatching(/^[a-z]{1,6}$/);
    const primitiveArb = fc.oneof(
      fc.string({ maxLength: 8 }),
      fc.integer(),
      fc.boolean(),
    );
    await fc.assert(
      fc.asyncProperty(
        fc
          .stringMatching(/^[a-z0-9/]{1,10}$/)
          .map((s) => s.replace(/^\/+/, "")),
        fc.boolean(),
        fc.dictionary(
          keyArb.map((k) => `p${k}`),
          primitiveArb,
          { maxKeys: 4 },
        ),
        fc.dictionary(
          keyArb.map((k) => `a${k}`),
          fc.array(fc.string({ maxLength: 5 }), { maxLength: 3 }),
          { maxKeys: 2 },
        ),
        fc.dictionary(
          keyArb.map((k) => `n${k}`),
          fc.constantFrom(null, undefined),
          { maxKeys: 2 },
        ),
        async (path, leadingSlash, primitives, arrays, nullish) => {
          fetchMock.mockClear();
          const endpoint = leadingSlash ? `/${path}` : path;
          await new RequestBase(noOptsConfig()).run(endpoint, {
            query: { ...primitives, ...arrays, ...nullish },
          });
          const url = new URL(fetchMock.mock.calls[0][0] as string);
          expect(url.origin + url.pathname).toBe(
            `https://api.clickup.com/api/v2/${path}`,
          );
          for (const [k, v] of Object.entries(primitives)) {
            expect(url.searchParams.get(k)).toBe(String(v));
          }
          for (const [k, v] of Object.entries(arrays)) {
            expect(url.searchParams.getAll(`${k}[]`)).toEqual(v);
          }
          for (const k of Object.keys(nullish)) {
            expect(url.searchParams.has(k)).toBe(false);
          }
        },
      ),
    );
  });

  /**
   * **Validates: Requirements 3.3**
   */
  it("JSON-stringifies object query values and omits the query string when empty", async () => {
    await new RequestBase(noOptsConfig()).run("task", { query: {} });
    expect(fetchMock.mock.calls[0][0]).toBe(
      "https://api.clickup.com/api/v2/task",
    );

    await fc.assert(
      fc.asyncProperty(jsonBodyArb, async (obj) => {
        fetchMock.mockClear();
        await new RequestBase(noOptsConfig()).run("/task", {
          query: { filter: obj },
        });
        const url = new URL(fetchMock.mock.calls[0][0] as string);
        expect(url.searchParams.get("filter")).toBe(JSON.stringify(obj));
      }),
    );
  });

  /**
   * **Validates: Requirements 3.4**
   */
  it("returns unauthorized without calling fetch when the token is missing and auth is required", async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.constantFrom(undefined, ""),
        methodArb,
        async (apiToken, method) => {
          fetchMock.mockClear();
          const result = await new RequestBase({ apiToken }).run("/task", {
            method,
          });
          expect(result).toEqual({
            data: null,
            error: {
              message: "API token is required",
              statusCode: null,
              name: "unauthorized",
            },
          });
          expect(fetchMock).not.toHaveBeenCalled();
        },
      ),
    );
  });

  /**
   * **Validates: Requirements 3.4**
   */
  it("calls fetch without a token when requiresAuth is false", async () => {
    const result = await new RequestBase({}).run("/task", {
      requiresAuth: false,
    });
    expect(result).toEqual({ data: {}, error: null });
    expect("Authorization" in (lastInit().headers as object)).toBe(false);
  });

  /**
   * **Validates: Requirements 3.4**
   */
  it("maps 401 to unauthorized with the API message", async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.string({ minLength: 1, maxLength: 20 }),
        async (message) => {
          fetchMock.mockResolvedValueOnce(
            new Response(JSON.stringify({ err: message }), { status: 401 }),
          );
          const result = await new RequestBase(noOptsConfig()).run("/task");
          expect(result).toEqual({
            data: null,
            error: { message, statusCode: 401, name: "unauthorized" },
          });
        },
      ),
    );
  });

  /**
   * **Validates: Requirements 3.4**
   */
  it("maps other HTTP errors to unknow_error with status and message", async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.integer({ min: 400, max: 599 }).filter((s) => s !== 401),
        fc.option(fc.string({ minLength: 1, maxLength: 20 }), {
          nil: undefined,
        }),
        async (status, message) => {
          fetchMock.mockResolvedValueOnce(
            new Response(
              message === undefined ? "not json" : JSON.stringify({ message }),
              { status },
            ),
          );
          const result = await new RequestBase(noOptsConfig()).run("/task");
          expect(result).toEqual({
            data: null,
            error: {
              message: message ?? "Request failed",
              statusCode: status,
              name: "unknow_error",
            },
          });
        },
      ),
    );
  });

  /**
   * **Validates: Requirements 3.4**
   */
  it("returns network errors, invalid JSON and parsed success data", async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.string({ minLength: 1, maxLength: 20 }),
        async (message) => {
          fetchMock.mockRejectedValueOnce(new Error(message));
          const result = await new RequestBase(noOptsConfig()).run("/task");
          expect(result).toEqual({
            data: null,
            error: { message, statusCode: null, name: "unknow_error" },
          });
        },
      ),
    );

    fetchMock.mockResolvedValueOnce(new Response("{oops", { status: 200 }));
    expect(await new RequestBase(noOptsConfig()).run("/task")).toEqual({
      data: null,
      error: {
        message: "Invalid JSON response",
        statusCode: null,
        name: "unknow_error",
      },
    });

    await fc.assert(
      fc.asyncProperty(jsonBodyArb, async (data) => {
        fetchMock.mockResolvedValueOnce(
          new Response(JSON.stringify(data), { status: 200 }),
        );
        expect(await new RequestBase(noOptsConfig()).run("/task")).toEqual({
          data,
          error: null,
        });
      }),
    );
  });
});
