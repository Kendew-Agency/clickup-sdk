/**
 * Next.js specific fetch options.
 * Declared locally so no Next.js types are needed.
 */
export type NextFetchOptions = {
  /** Seconds before the cached response is revalidated, or `false` to cache indefinitely. */
  revalidate?: number | false;
  /** Cache tags used with `revalidateTag`. */
  tags?: string[];
};

/**
 * Options passed to the underlying `fetch` call.
 * `method`, `headers` and `body` are controlled by the SDK and cannot be set.
 */
export type FetchOptions = Omit<RequestInit, "method" | "headers" | "body"> & {
  next?: NextFetchOptions;
};

export type ClickUpConfig = {
  /**
   * The api token for your clickup account
   * @description You can generate a personal token or use OAuth.
   * The token is optional at construction time, so the SDK can be created
   * before a token is available (for example, during the OAuth flow).
   * Every API method except `authorization.getAccessToken` requires a token.
   * Calling such a method without one returns the error result
   * `{ message: "API token is required", statusCode: null, name: "unauthorized" }`
   * instead of sending a request.
   * @see https://developer.clickup.com/docs/authentication
   */
  apiToken?: string;
  /**
   * Additional HTTP headers to send with each request.
   * @description These are plain HTTP headers. To pass Next.js cache tags or
   * other fetch options, use `fetchOptions` instead. An `Authorization`
   * header set here is ignored; the SDK sets it from `apiToken`.
   */
  headers?: Record<string, unknown>;
  /**
   * Options passed to `fetch` on every request, such as `next`, `cache`
   * or `signal`.
   * @description `method`, `headers` and `body` are ignored because the SDK
   * controls them. A `signal` is shared by every request of the instance.
   * `withConfig` replaces this object as a whole, it does not merge it.
   * @example
   * const clickup = new ClickUp({
   *   apiToken: "pk_...",
   *   fetchOptions: { next: { tags: ["clickup"], revalidate: 60 } },
   * });
   */
  fetchOptions?: FetchOptions;
};
