import { describe, expect, it, vi } from "vitest";
import { Authorization } from "./authorization.js";
import type { ClickUpConfig } from "../../types/config.types.js";

describe("Authorization - getAccessToken", () => {
  const config: ClickUpConfig = { apiToken: "test_token_123" };
  const authorization = new Authorization(config);

  it("should construct correct endpoint", async () => {
    let capturedUrl = "";
    globalThis.fetch = async (url: string | URL | Request) => {
      capturedUrl = url.toString();
      return {
        ok: true,
        status: 200,
        text: async () => JSON.stringify({ access_token: "token_abc" }),
      } as Response;
    };

    await authorization.getAccessToken({
      client_id: "client_123",
      client_secret: "secret_456",
      code: "code_789",
    });

    expect(capturedUrl).toBe("https://api.clickup.com/api/v2/oauth/token");
  });

  it("should use POST HTTP method", async () => {
    let capturedMethod = "";
    globalThis.fetch = async (
      _url: string | URL | Request,
      options?: RequestInit,
    ) => {
      capturedMethod = options?.method || "GET";
      return {
        ok: true,
        status: 200,
        text: async () => JSON.stringify({ access_token: "token_abc" }),
      } as Response;
    };

    await authorization.getAccessToken({
      client_id: "client_123",
      client_secret: "secret_456",
      code: "code_789",
    });

    expect(capturedMethod).toBe("POST");
  });

  it("should include request body with params", async () => {
    let capturedBody = "";
    globalThis.fetch = async (
      _url: string | URL | Request,
      options?: RequestInit,
    ) => {
      capturedBody = options?.body as string;
      return {
        ok: true,
        status: 200,
        text: async () => JSON.stringify({ access_token: "token_abc" }),
      } as Response;
    };

    const params = {
      client_id: "client_123",
      client_secret: "secret_456",
      code: "code_789",
    };

    await authorization.getAccessToken(params);

    const parsedBody = JSON.parse(capturedBody);
    expect(parsedBody).toEqual(params);
  });

  it("should handle successful response", async () => {
    const mockData = { access_token: "token_abc123" };
    globalThis.fetch = async () =>
      ({
        ok: true,
        status: 200,
        text: async () => JSON.stringify(mockData),
      }) as Response;

    const result = await authorization.getAccessToken({
      client_id: "client_123",
      client_secret: "secret_456",
      code: "code_789",
    });

    expect(result.data).toEqual(mockData);
    expect(result.error).toBeNull();
  });

  it("should send one POST without Authorization header when no token is configured", async () => {
    const calls: { url: string; options?: RequestInit }[] = [];
    globalThis.fetch = async (
      url: string | URL | Request,
      options?: RequestInit,
    ) => {
      calls.push({ url: url.toString(), options });
      return {
        ok: true,
        status: 200,
        text: async () => JSON.stringify({ access_token: "token_abc" }),
      } as Response;
    };

    const params = {
      client_id: "client_123",
      client_secret: "secret_456",
      code: "code_789",
    };
    const result = await new Authorization({}).getAccessToken(params);

    expect(calls).toHaveLength(1);
    expect(calls[0].url).toBe("https://api.clickup.com/api/v2/oauth/token");
    expect(calls[0].options?.method).toBe("POST");
    expect(JSON.parse(calls[0].options?.body as string)).toEqual(params);
    const headers = calls[0].options?.headers as Record<string, string>;
    expect(Object.keys(headers).map((key) => key.toLowerCase())).not.toContain(
      "authorization",
    );
    expect(result.data).toEqual({ access_token: "token_abc" });
    expect(result.error).toBeNull();
  });

  it("should handle error response", async () => {
    globalThis.fetch = async () =>
      ({
        ok: false,
        status: 401,
        statusText: "Unauthorized",
        json: async () => ({ message: "Invalid credentials" }),
      }) as Response;

    const result = await authorization.getAccessToken({
      client_id: "invalid_client",
      client_secret: "invalid_secret",
      code: "invalid_code",
    });

    expect(result.data).toBeNull();
    expect(result.error).not.toBeNull();
    expect(result.error?.statusCode).toBe(401);
  });
});

describe("Authorization - getAuthorizedUser", () => {
  const config: ClickUpConfig = { apiToken: "test_token_123" };
  const authorization = new Authorization(config);

  it("should construct correct endpoint", async () => {
    let capturedUrl = "";
    globalThis.fetch = async (url: string | URL | Request) => {
      capturedUrl = url.toString();
      return {
        ok: true,
        status: 200,
        text: async () =>
          JSON.stringify({
            user: {
              id: 123,
              username: "testuser",
              email: "test@example.com",
              color: "#ff0000",
              profilePicture: null,
              initials: "TU",
              week_start_day: 0,
              global_font_support: true,
              timezone: "America/New_York",
            },
          }),
      } as Response;
    };

    await authorization.getAuthorizedUser();

    expect(capturedUrl).toBe("https://api.clickup.com/api/v2/user");
  });

  it("should use GET HTTP method", async () => {
    let capturedMethod = "";
    globalThis.fetch = async (
      _url: string | URL | Request,
      options?: RequestInit,
    ) => {
      capturedMethod = options?.method || "GET";
      return {
        ok: true,
        status: 200,
        text: async () =>
          JSON.stringify({
            user: {
              id: 123,
              username: "testuser",
              email: "test@example.com",
              color: "#ff0000",
              profilePicture: null,
              initials: "TU",
              week_start_day: 0,
              global_font_support: true,
              timezone: "America/New_York",
            },
          }),
      } as Response;
    };

    await authorization.getAuthorizedUser();

    expect(capturedMethod).toBe("GET");
  });

  it("should handle successful response", async () => {
    const mockData = {
      user: {
        id: 123,
        username: "testuser",
        email: "test@example.com",
        color: "#ff0000",
        profilePicture: null,
        initials: "TU",
        week_start_day: 0,
        global_font_support: true,
        timezone: "America/New_York",
      },
    };
    globalThis.fetch = async () =>
      ({
        ok: true,
        status: 200,
        text: async () => JSON.stringify(mockData),
      }) as Response;

    const result = await authorization.getAuthorizedUser();

    expect(result.data).toEqual(mockData);
    expect(result.error).toBeNull();
  });

  it("should handle error response", async () => {
    globalThis.fetch = async () =>
      ({
        ok: false,
        status: 403,
        statusText: "Forbidden",
        json: async () => ({ message: "Invalid token" }),
      }) as Response;

    const result = await authorization.getAuthorizedUser();

    expect(result.data).toBeNull();
    expect(result.error).not.toBeNull();
    expect(result.error?.statusCode).toBe(403);
  });
});

describe("Authorization - getAuthorizedWorkspaces", () => {
  const config: ClickUpConfig = { apiToken: "test_token_123" };
  const authorization = new Authorization(config);

  it("should construct correct endpoint", async () => {
    let capturedUrl = "";
    globalThis.fetch = async (url: string | URL | Request) => {
      capturedUrl = url.toString();
      return {
        ok: true,
        status: 200,
        text: async () => JSON.stringify({ teams: [] }),
      } as Response;
    };

    await authorization.getAuthorizedWorkspaces();

    expect(capturedUrl).toBe("https://api.clickup.com/api/v2/team");
  });

  it("should use GET HTTP method", async () => {
    let capturedMethod = "";
    globalThis.fetch = async (
      _url: string | URL | Request,
      options?: RequestInit,
    ) => {
      capturedMethod = options?.method || "GET";
      return {
        ok: true,
        status: 200,
        text: async () => JSON.stringify({ teams: [] }),
      } as Response;
    };

    await authorization.getAuthorizedWorkspaces();

    expect(capturedMethod).toBe("GET");
  });

  it("should handle successful response", async () => {
    const mockData = {
      teams: [
        {
          id: "team_123",
          name: "My Workspace",
          color: "#32a852",
          avatar: "https://example.com/avatar.png",
          members: [],
        },
      ],
    };
    globalThis.fetch = async () =>
      ({
        ok: true,
        status: 200,
        text: async () => JSON.stringify(mockData),
      }) as Response;

    const result = await authorization.getAuthorizedWorkspaces();

    expect(result.data).toEqual(mockData);
    expect(result.error).toBeNull();
  });

  it("should handle error response", async () => {
    globalThis.fetch = async () =>
      ({
        ok: false,
        status: 401,
        statusText: "Unauthorized",
        json: async () => ({ message: "Invalid token" }),
      }) as Response;

    const result = await authorization.getAuthorizedWorkspaces();

    expect(result.data).toBeNull();
    expect(result.error).not.toBeNull();
    expect(result.error?.statusCode).toBe(401);
  });
});

describe("Authorization - missing API token", () => {
  it("should return the unauthorized result without calling fetch", async () => {
    const fetchMock = vi.fn();
    globalThis.fetch = fetchMock as unknown as typeof fetch;
    const client = new Authorization({});

    const result = await client.getAuthorizedUser();

    expect(result).toEqual({
      data: null,
      error: {
        message: "API token is required",
        statusCode: null,
        name: "unauthorized",
      },
    });
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
