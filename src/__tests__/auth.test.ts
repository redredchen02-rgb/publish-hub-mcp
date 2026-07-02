// ============================================================
// Auth Module Tests
// ============================================================

import { describe, it, expect, beforeEach, afterEach } from "vitest";
import * as fs from "node:fs";
import * as path from "node:path";
import { homedir } from "node:os";
import { loadAuth, saveAuth, clearAuth, getAuthOrThrow, loadCredentials } from "../auth.js";
import type { AuthState } from "../auth.js";

const AUTH_FILE = path.join(homedir(), ".publish-hub-auth.json");
const CREDENTIALS_FILE = path.join(homedir(), ".publish-hub-credentials.json");

const mockState: AuthState = {
  token: "test-token-123",
  baseUrl: "https://test.example.com",
  account: "testuser",
  projectCode: "test-project",
  lastLogin: Date.now(),
};

describe("Auth Module", () => {
  beforeEach(() => {
    // clean up before each test
    try { fs.unlinkSync(AUTH_FILE); } catch { /* ok */ }
  });

  afterEach(() => {
    try { fs.unlinkSync(AUTH_FILE); } catch { /* ok */ }
  });

  it("should save and load auth state", () => {
    saveAuth(mockState);
    const loaded = loadAuth();
    expect(loaded).not.toBeNull();
    expect(loaded!.token).toBe("test-token-123");
    expect(loaded!.account).toBe("testuser");
    expect(loaded!.projectCode).toBe("test-project");
  });

  it("should return null when no auth file exists", () => {
    const loaded = loadAuth();
    expect(loaded).toBeNull();
  });

  it("should clear auth state", () => {
    saveAuth(mockState);
    clearAuth();
    const loaded = loadAuth();
    expect(loaded).toBeNull();
  });

  it("should return null for corrupted auth file", () => {
    fs.writeFileSync(AUTH_FILE, "{invalid json}", "utf-8");
    const loaded = loadAuth();
    expect(loaded).toBeNull();
  });

  it("getAuthOrThrow should throw when not logged in", () => {
    expect(() => getAuthOrThrow()).toThrow("Not logged in");
  });

  it("getAuthOrThrow should return state when logged in", () => {
    saveAuth(mockState);
    const state = getAuthOrThrow();
    expect(state.token).toBe("test-token-123");
  });

  it("loadCredentials should return null when no file exists", () => {
    try { fs.unlinkSync(CREDENTIALS_FILE); } catch { /* ok */ }
    const creds = loadCredentials();
    expect(creds).toBeNull();
  });

  it("loadCredentials should return credentials from file", () => {
    fs.writeFileSync(CREDENTIALS_FILE, JSON.stringify({
      account: "testuser",
      password: "testpass",
      project_code: "test-proj",
    }), "utf-8");
    const creds = loadCredentials();
    expect(creds).not.toBeNull();
    expect(creds!.account).toBe("testuser");
    expect(creds!.password).toBe("testpass");
    expect(creds!.project_code).toBe("test-proj");
    try { fs.unlinkSync(CREDENTIALS_FILE); } catch { /* ok */ }
  });

  it("loadCredentials should return null for corrupted file", () => {
    fs.writeFileSync(CREDENTIALS_FILE, "{invalid json}", "utf-8");
    const creds = loadCredentials();
    expect(creds).toBeNull();
    try { fs.unlinkSync(CREDENTIALS_FILE); } catch { /* ok */ }
  });
});
