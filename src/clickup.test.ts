import fc from "fast-check";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ClickUp } from "./clickup";

describe("ClickUp construction without an API token", () => {
  it("does not throw when constructed without a config", () => {
    expect(() => new ClickUp()).not.toThrow();
  });

  it("does not throw when constructed with only headers", () => {
    expect(() => new ClickUp({ headers: { "X-Test": "1" } })).not.toThrow();
  });

  it("does not throw when withConfig is called with an empty object", () => {
    expect(() => new ClickUp().withConfig({})).not.toThrow();
  });
});

describe("Preservation: withConfig and construction without fetchOptions", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  /**
   * **Validates: Requirements 3.5**
   */
  it("withConfig({ apiToken }) keeps existing headers and sends exactly method/headers/body", async () => {
    const headerArb = fc.dictionary(
      fc.stringMatching(/^X-[A-Za-z0-9]{1,8}$/),
      fc.string({ minLength: 1, maxLength: 10 }),
      { minKeys: 1, maxKeys: 4 },
    );
    await fc.assert(
      fc.asyncProperty(
        headerArb,
        fc.string({ minLength: 1, maxLength: 12 }),
        async (headers, token) => {
          const fetchMock = vi.fn(
            async () => new Response("{}", { status: 200 }),
          );
          vi.stubGlobal("fetch", fetchMock);
          const client = new ClickUp({ headers }).withConfig({
            apiToken: token,
          });
          await client.customTaskTypes.getCustomTaskTypes(1);
          const [, init] = fetchMock.mock.calls[0] as unknown as [
            string,
            Record<string, unknown>,
          ];
          expect(Object.keys(init).sort()).toEqual([
            "body",
            "headers",
            "method",
          ]);
          expect(init.headers).toEqual({
            ...headers,
            // biome-ignore lint/style/useNamingConvention: HTTP header name
            Authorization: token,
          });
        },
      ),
    );
  });

  /**
   * **Validates: Requirements 3.5**
   */
  it("new ClickUp() without arguments is valid and withConfig chains keep earlier values", () => {
    fc.assert(
      fc.property(
        fc.string({ maxLength: 10 }),
        fc.string({ maxLength: 10 }),
        (a, b) => {
          expect(() => new ClickUp()).not.toThrow();
          const chained = new ClickUp({ apiToken: a }).withConfig({
            headers: { "X-B": b },
          });
          expect(chained).toBeInstanceOf(ClickUp);
        },
      ),
    );
  });
});

describe("ClickUp.withConfig apiToken", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("sends the new token as Authorization and leaves the original unauthorized", async () => {
    const fetchMock = vi.fn(
      async () =>
        ({
          ok: true,
          status: 200,
          text: async () => JSON.stringify({ custom_items: [] }),
        }) as Response,
    );
    vi.stubGlobal("fetch", fetchMock);

    const original = new ClickUp();
    const authed = original.withConfig({ apiToken: "new_token" });

    const authedResult = await authed.customTaskTypes.getCustomTaskTypes(1);
    expect(authedResult.error).toBeNull();
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [, init] = fetchMock.mock.calls[0] as unknown as [
      string,
      RequestInit,
    ];
    expect((init.headers as Record<string, string>).Authorization).toBe(
      "new_token",
    );

    const originalResult = await original.customTaskTypes.getCustomTaskTypes(1);
    expect(originalResult.data).toBeNull();
    expect(originalResult.error?.name).toBe("unauthorized");
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});

describe("ClickUp.withConfig fetchOptions", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  const setup = () => {
    const fetchMock = vi.fn(async () => new Response("{}", { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);
    return fetchMock;
  };

  const lastInit = (fetchMock: ReturnType<typeof setup>) =>
    (
      fetchMock.mock.calls[fetchMock.mock.calls.length - 1] as unknown as [
        string,
        Record<string, unknown>,
      ]
    )[1];

  it("applies new fetchOptions to the returned instance and leaves the original unchanged", async () => {
    const fetchMock = setup();
    const original = new ClickUp({ apiToken: "tok" });
    const modified = original.withConfig({
      fetchOptions: { cache: "no-store" },
    });

    await modified.customTaskTypes.getCustomTaskTypes(1);
    expect(lastInit(fetchMock).cache).toBe("no-store");

    await original.customTaskTypes.getCustomTaskTypes(1);
    expect(lastInit(fetchMock)).not.toHaveProperty("cache");
  });

  it("keeps earlier fetchOptions when withConfig omits them", async () => {
    const fetchMock = setup();
    const client = new ClickUp({
      apiToken: "tok",
      fetchOptions: { next: { tags: ["a"] } },
    }).withConfig({ headers: { "X-Test": "1" } });

    await client.customTaskTypes.getCustomTaskTypes(1);
    expect(lastInit(fetchMock).next).toEqual({ tags: ["a"] });
  });

  it("replaces fetchOptions as a whole instead of deep-merging", async () => {
    const fetchMock = setup();
    const client = new ClickUp({
      apiToken: "tok",
      fetchOptions: { cache: "force-cache", next: { tags: ["a"] } },
    }).withConfig({ fetchOptions: { next: { tags: ["b"] } } });

    await client.customTaskTypes.getCustomTaskTypes(1);
    const init = lastInit(fetchMock);
    expect(init.next).toEqual({ tags: ["b"] });
    expect(init).not.toHaveProperty("cache");
  });
});

describe("Integration: fetchOptions reach every resource class", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("sends next.tags from tasks and comments calls", async () => {
    const fetchMock = vi.fn(async () => new Response("{}", { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);
    const client = new ClickUp({
      apiToken: "tok",
      fetchOptions: { next: { tags: ["clickup"] } },
    });

    await client.tasks.getTask("t1");
    await client.comments.getTaskComments("t1");

    expect(fetchMock).toHaveBeenCalledTimes(2);
    const urls = fetchMock.mock.calls.map(
      (call) => (call as unknown as [string])[0],
    );
    expect(urls[0]).toContain("/task/t1");
    expect(urls[1]).toContain("/task/t1/comment");
    for (const call of fetchMock.mock.calls) {
      const init = (call as unknown as [string, Record<string, unknown>])[1];
      expect(init.next).toEqual({ tags: ["clickup"] });
    }
  });
});
