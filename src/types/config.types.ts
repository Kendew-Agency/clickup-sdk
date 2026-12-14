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
   * Additional headers to pass with each request
   * @description Useful for adding tags with Next.js for example
   */
  headers?: Record<string, unknown>;
};
