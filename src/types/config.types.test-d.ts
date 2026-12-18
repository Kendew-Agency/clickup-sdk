import { describe, expectTypeOf, it } from "vitest";
import type { ClickUpConfig, FetchOptions } from "./config.types";

// Compile-time tests. They are checked by `pnpm typecheck` (tsc --noEmit)
// and have no runtime assertions.
describe("FetchOptions", () => {
  it("rejects method, headers and body", () => {
    // @ts-expect-error method is controlled by the SDK
    const withMethod: FetchOptions = { method: "POST" };
    // @ts-expect-error headers are controlled by the SDK
    const withHeaders: FetchOptions = { headers: {} };
    // @ts-expect-error body is controlled by the SDK
    const withBody: FetchOptions = { body: "x" };
    // @ts-expect-error the same applies on the config field
    const config: ClickUpConfig = { fetchOptions: { method: "POST" } };
    void [withMethod, withHeaders, withBody, config];
  });

  it("accepts next tags and revalidate, including false", () => {
    const tags: FetchOptions = { next: { tags: ["a"], revalidate: 60 } };
    const never: FetchOptions = { next: { revalidate: false } };
    const mixed: ClickUpConfig = {
      apiToken: "tok",
      fetchOptions: {
        cache: "force-cache",
        credentials: "include",
        signal: new AbortController().signal,
        next: { tags: ["a"], revalidate: false },
      },
    };
    expectTypeOf(tags.next?.revalidate).toEqualTypeOf<
      number | false | undefined
    >();
    void [never, mixed];
  });
});
