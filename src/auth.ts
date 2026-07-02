// ============================================================
// Auth Module — login state & token management
// ============================================================

import * as fs from "node:fs";
import * as path from "node:path";
import { homedir } from "node:os";

export interface AuthState {
  token: string;
  baseUrl: string;
  account: string;
  projectCode: string;
  lastLogin: number; // timestamp ms
}

export interface Credentials {
  account: string;
  password: string;
  project_code: string;
}

const AUTH_FILE = path.join(homedir(), ".publish-hub-auth.json");
const CREDENTIALS_FILE = path.join(homedir(), ".publish-hub-credentials.json");

/** 讀取磁碟上的 token */
export function loadAuth(): AuthState | null {
  try {
    if (fs.existsSync(AUTH_FILE)) {
      const raw = fs.readFileSync(AUTH_FILE, "utf-8");
      const state: AuthState = JSON.parse(raw);
      return state;
    }
  } catch {
    // ignore corrupted file
  }
  return null;
}

/** 儲存 token 到磁碟 */
export function saveAuth(state: AuthState): void {
  fs.writeFileSync(AUTH_FILE, JSON.stringify(state, null, 2), "utf-8");
}

/** 清除 token */
export function clearAuth(): void {
  try {
    if (fs.existsSync(AUTH_FILE)) {
      fs.unlinkSync(AUTH_FILE);
    }
  } catch {
    // ignore
  }
}

/** 取得目前認證狀態 (若未登入則拋錯) */
export function getAuthOrThrow(): AuthState {
  const state = loadAuth();
  if (!state || !state.token) {
    throw new Error("Not logged in. Use publish_hub_login first.");
  }
  return state;
}

export function loadCredentials(): Credentials | null {
  try {
    if (fs.existsSync(CREDENTIALS_FILE)) {
      const raw = fs.readFileSync(CREDENTIALS_FILE, "utf-8");
      const creds: Credentials = JSON.parse(raw);
      if (creds.account && creds.password && creds.project_code) return creds;
    }
  } catch {
    // ignore corrupted file
  }
  return null;
}
