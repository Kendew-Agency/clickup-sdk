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
