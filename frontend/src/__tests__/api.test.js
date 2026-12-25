import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocked = vi.hoisted(() => ({
  client: null,
  rawPost: vi.fn(),
  requestHandler: null,
  responseErrorHandler: null,
  retriedConfig: null,
}));

vi.mock("axios", () => ({
  default: {
    create: () => {
      const client = (config) => {
        mocked.retriedConfig = config;
        return Promise.resolve({ data: { ok: true } });
      };
      client.interceptors = {
        request: { use: (handler) => { mocked.requestHandler = handler; } },
        response: { use: (_success, failure) => { mocked.responseErrorHandler = failure; } },
      };
      mocked.client = client;
      return client;
    },
    post: mocked.rawPost,
  },
}));

import "../api";

beforeEach(() => {
  localStorage.clear();
  mocked.rawPost.mockReset();
  mocked.retriedConfig = null;
});
afterEach(() => vi.restoreAllMocks());

describe("API authentication handling", () => {
  it("does not send a stale access token with public job searches", () => {
    localStorage.setItem("access_token", "expired-access");
    const config = mocked.requestHandler({
      method: "get", url: "/jobs/?search=engineer", headers: { Authorization: "Bearer expired-access" },
    });
    expect(config.headers.Authorization).toBeUndefined();
  });

  it("keeps authentication for an employer's own jobs", () => {
    localStorage.setItem("access_token", "valid-access");
    const config = mocked.requestHandler({
      method: "get", url: "/jobs/?mine=true", headers: {},
    });
    expect(config.headers.Authorization).toBe("Bearer valid-access");
  });

  it("refreshes once and stores rotated refresh tokens", async () => {
    localStorage.setItem("access_token", "expired-access");
    localStorage.setItem("refresh_token", "old-refresh");
    mocked.rawPost.mockResolvedValueOnce({ data: { access: "new-access", refresh: "new-refresh" } });

    await mocked.responseErrorHandler({
      config: { url: "/accounts/me/", headers: {} },
      response: { status: 401 },
    });

    expect(mocked.rawPost).toHaveBeenCalledTimes(1);
    expect(mocked.retriedConfig.headers.Authorization).toBe("Bearer new-access");
    expect(localStorage.getItem("access_token")).toBe("new-access");
    expect(localStorage.getItem("refresh_token")).toBe("new-refresh");
  });

  it("clears invalid tokens without retrying the refresh endpoint recursively", async () => {
    localStorage.setItem("access_token", "expired-access");
    localStorage.setItem("refresh_token", "invalid-refresh");
    mocked.rawPost.mockRejectedValueOnce({ response: { status: 401 } });
    const error = {
      config: { url: "/accounts/me/", headers: {} },
      response: { status: 401 },
    };

    await expect(mocked.responseErrorHandler(error)).rejects.toBeTruthy();
    expect(mocked.rawPost).toHaveBeenCalledTimes(1);
    expect(localStorage.getItem("access_token")).toBeNull();
    expect(localStorage.getItem("refresh_token")).toBeNull();
  });
});
