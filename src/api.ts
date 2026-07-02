// ============================================================
// PublishHub API Client — raw HTTP layer
// ============================================================

import { getAuthOrThrow } from "./auth.js";
import type {
  LoginResponse,
  Project,
  ProjectApiConfig,
  ProjectApiMap,
  Post,
  UserContent,
  Video,
  Options,
  R2UploadInfo,
  AddArticleRequest,
  ApiResponse,
  ProjectListResponse,
  PostListResponse,
  UserContentListResponse,
  VideoListResponse,
  OptionsResponse,
  R2UploadInfoResponse,
  ProjectConfigResponse,
} from "./types.js";

// PublishHub 會從一個 base URL 陣列中隨機選一個
const BASE_URLS = [
  "https://bpimts2.adsbts.top",
  "https://bpimts2.bdaovpn.top",
  "https://bpi1.adtluxwk.com",
  "https://bpi1.xljtgx.top",
];

/** 隨機選一個 base URL */
export function pickBaseUrl(): string {
  return BASE_URLS[Math.floor(Math.random() * BASE_URLS.length)];
}

// ---- 底層 HTTP ----

async function request(
  url: string,
  options: {
    method?: string;
    body?: Record<string, unknown>;
    token?: string;
  } = {},
): Promise<ApiResponse> {
  const { method = "POST", body, token } = options;

  const headers: Record<string, string> = {};
  if (token) {
    headers["authorization"] = `Bearer ${token}`;
  }
  if (body) {
    headers["content-type"] = "application/x-www-form-urlencoded; charset=UTF-8";
  }

  // Build form-encoded body
  let bodyStr: string | undefined;
  if (body) {
    const params = new URLSearchParams();
    for (const [k, v] of Object.entries(body)) {
      if (v !== undefined && v !== null) {
        params.append(k, String(v));
      }
    }
    bodyStr = params.toString();
  }

  const res = await fetch(url, {
    method,
    headers,
    body: bodyStr,
  });

  const json: ApiResponse = await res.json();
  return json;
}

/** 構造 API URL: `${baseUrl}/api.php/...` */
function apiUrl(baseUrl: string, path: string): string {
  // path 應該以 / 開頭，例如 /api/remote/loginByPassword
  return `${baseUrl}/api.php${path}`;
}

// ---- 公開 API 方法 ----

/** 登入 */
export async function login(
  account: string,
  password: string,
  projectCode: string,
  baseUrl?: string,
): Promise<{ token: string; data: LoginResponse["data"] }> {
  const url = baseUrl || pickBaseUrl();
  const finalUrl = apiUrl(url, "/api/remote/loginByPassword");
  const res = await request(finalUrl, {
    body: { account, password, project_code: projectCode },
  });

  if (res.code !== 0 && res.code !== 1) {
    throw new Error(`Login failed (${res.code}): ${res.msg}`);
  }

  const token = (res.data as Record<string, unknown>).token as string;
  if (!token) {
    throw new Error(`Login failed: no token returned — ${res.msg}`);
  }

  return { token, data: res.data as LoginResponse["data"] };
}

/** 取得使用者資訊 */
export async function getUserInfo(token: string, baseUrl: string): Promise<ApiResponse> {
  const url = apiUrl(baseUrl, "/api/remote/userinfo");
  return request(url, { token });
}

/** 取得專案列表 */
export async function getProjectList(token: string, baseUrl: string): Promise<Project[]> {
  const url = apiUrl(baseUrl, "/api/remote/project_list");
  const res = await request(url, { token });
  if (res.code !== 1) throw new Error(`Failed to list projects: ${res.msg}`);
  return (res as ProjectListResponse).data;
}

/** 取得專案 API 設定 */
export async function getProjectConfig(
  token: string,
  baseUrl: string,
): Promise<{ api: ProjectApiConfig; apiMap: ProjectApiMap }> {
  const url = apiUrl(baseUrl, "/api/remote/config");
  const res = await request(url, { token });
  if (res.code !== 1) throw new Error(`Failed to get config: ${res.msg}`);
  const api = (res as ProjectConfigResponse).data.api;

  // 建立 endpoint path → full URL 的映射
  const apiMap: ProjectApiMap = {};
  for (const [key, endpointPath] of Object.entries(api)) {
    // endpointPath 可能是完整 URL 或路徑
    if (endpointPath.startsWith("http")) {
      apiMap[key] = endpointPath;
    } else {
      apiMap[key] = `${baseUrl}${endpointPath}`;
    }
  }

  return { api, apiMap };
}

/** 從 project API config 取得特定 endpoint 的完整 URL */
function getEndpointUrl(apiMap: ProjectApiMap, key: string): string {
  const url = apiMap[key];
  if (!url) throw new Error(`API endpoint "${key}" not found in project config`);
  return url;
}

// ---- 文章 / 內容 ----

/** 新增文章 */
export async function addArticle(
  token: string,
  apiMap: ProjectApiMap,
  article: AddArticleRequest,
): Promise<ApiResponse> {
  const url = getEndpointUrl(apiMap, "addArticle");
  return request(url, { token, body: article as unknown as Record<string, unknown> });
}

/** 發佈內容 */
export async function publishContents(
  token: string,
  apiMap: ProjectApiMap,
  data: Record<string, unknown>,
): Promise<ApiResponse> {
  const url = getEndpointUrl(apiMap, "publish_contents");
  return request(url, { token, body: data });
}

/** 列出貼文 */
export async function listPosts(token: string, apiMap: ProjectApiMap): Promise<Post[]> {
  const url = getEndpointUrl(apiMap, "list_post");
  const res = await request(url, { token });
  if (res.code !== 1) throw new Error(`Failed to list posts: ${res.msg}`);
  return (res as PostListResponse).data;
}

/** 刪除貼文 */
export async function deletePost(
  token: string,
  apiMap: ProjectApiMap,
  postId: number,
): Promise<ApiResponse> {
  const url = getEndpointUrl(apiMap, "del_post");
  return request(url, { token, body: { id: postId } });
}

/** 建立/更新貼文 */
export async function createUpdatePost(
  token: string,
  apiMap: ProjectApiMap,
  data: Record<string, unknown>,
): Promise<ApiResponse> {
  const url = getEndpointUrl(apiMap, "create_update_post");
  return request(url, { token, body: data });
}

/** 刪除內容 */
export async function deleteContents(
  token: string,
  apiMap: ProjectApiMap,
  ids: number[],
): Promise<ApiResponse> {
  const url = getEndpointUrl(apiMap, "del_contents");
  return request(url, { token, body: { id: ids } });
}

/** 隱藏內容 */
export async function hideContents(
  token: string,
  apiMap: ProjectApiMap,
  data: Record<string, unknown>,
): Promise<ApiResponse> {
  const url = getEndpointUrl(apiMap, "hidden_contents");
  return request(url, { token, body: data });
}

/** 列出使用者內容 */
export async function listUserContents(
  token: string,
  apiMap: ProjectApiMap,
): Promise<UserContent[]> {
  const url = getEndpointUrl(apiMap, "list_usercontents");
  const res = await request(url, { token });
  if (res.code !== 1) throw new Error(`Failed to list user contents: ${res.msg}`);
  return (res as UserContentListResponse).data;
}

// ---- 選項 ----

/** 取得選項 */
export async function getOptions(
  token: string,
  apiMap: ProjectApiMap,
): Promise<Options> {
  const url = getEndpointUrl(apiMap, "get_options");
  const res = await request(url, { token });
  if (res.code !== 1) throw new Error(`Failed to get options: ${res.msg}`);
  return (res as OptionsResponse).data;
}

/** 設定選項 */
export async function setOptions(
  token: string,
  apiMap: ProjectApiMap,
  options: Record<string, string>,
): Promise<ApiResponse> {
  const url = getEndpointUrl(apiMap, "set_options");
  return request(url, { token, body: options as unknown as Record<string, unknown> });
}

// ---- 媒體 ----

/** 取得 R2 上傳資訊 (presigned URL) */
export async function getR2UploadInfo(
  token: string,
  apiMap: ProjectApiMap,
  filename: string,
): Promise<R2UploadInfo> {
  const url = getEndpointUrl(apiMap, "r2upload_info");
  const res = await request(url, { token, body: { name: filename } });
  if (res.code !== 1) throw new Error(`Failed to get upload info: ${res.msg}`);
  return (res as R2UploadInfoResponse).data;
}

/** 上傳媒體檔案 (實際檔案上傳到 R2) */
export async function uploadMedia(
  uploadUrl: string,
  fileBuffer: ArrayBuffer,
  contentType: string,
): Promise<Response> {
  return fetch(uploadUrl, {
    method: "PUT",
    headers: { "content-type": contentType },
    body: fileBuffer,
  });
}

/** 建立影片 */
export async function createVideo(
  token: string,
  apiMap: ProjectApiMap,
  data: Record<string, unknown>,
): Promise<ApiResponse> {
  const url = getEndpointUrl(apiMap, "create_video");
  return request(url, { token, body: data });
}

/** 列出影片 */
export async function listVideos(token: string, apiMap: ProjectApiMap): Promise<Video[]> {
  const url = getEndpointUrl(apiMap, "list_video");
  const res = await request(url, { token });
  if (res.code !== 1) throw new Error(`Failed to list videos: ${res.msg}`);
  return (res as VideoListResponse).data;
}

// ---- 更新 ----

/** 建立更新 */
export async function createUpdate(
  token: string,
  apiMap: ProjectApiMap,
  data: Record<string, unknown>,
): Promise<ApiResponse> {
  const url = getEndpointUrl(apiMap, "create_update");
  return request(url, { token, body: data });
}
