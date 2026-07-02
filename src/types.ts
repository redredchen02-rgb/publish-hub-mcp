// ============================================================
// PublishHub API Types
// ============================================================

/** 登入請求 */
export interface LoginRequest {
  account: string;
  password: string;
  project_code: string;
}

/** 登入回應 */
export interface LoginResponse {
  code: number;
  msg: string;
  data: {
    token: string;
    userInfo: UserInfo;
    [key: string]: unknown;
  };
}

/** 使用者資訊 */
export interface UserInfo {
  id: number;
  account: string;
  nickname: string;
  avatar: string;
  [key: string]: unknown;
}

/** 專案資訊 */
export interface Project {
  id: number;
  name: string;
  code: string;
  description?: string;
  [key: string]: unknown;
}

/** 專案列表回應 */
export interface ProjectListResponse {
  code: number;
  msg: string;
  data: Project[];
}

/** 專案 API 設定 (從 /api/remote/config 回傳) */
export interface ProjectApiConfig {
  addArticle: string;
  publish_contents: string;
  list_post: string;
  del_post: string;
  create_update_post: string;
  del_contents: string;
  hidden_contents: string;
  list_usercontents: string;
  get_options: string;
  set_options: string;
  r2upload_info: string;
  upload_mv: string;
  create_video: string;
  list_video: string;
  create_update: string;
  editUserInfor: string;
  [key: string]: string;
}

/** 專案設定回應 */
export interface ProjectConfigResponse {
  code: number;
  msg: string;
  data: {
    api: ProjectApiConfig;
    [key: string]: unknown;
  };
}

// ---- 文章 / 內容 ----

/** 新增文章請求 */
export interface AddArticleRequest {
  title: string;
  description: string;
  content: string;
  img: string;
  is_visible: number;
  [key: string]: unknown;
}

/** 文章 */
export interface Article {
  id: number;
  title: string;
  description: string;
  content: string;
  img: string;
  is_visible: number;
  created_at: string;
  updated_at: string;
  [key: string]: unknown;
}

/** 貼文 */
export interface Post {
  id: number;
  title: string;
  description: string;
  content: string;
  img: string;
  is_visible: number;
  created_at: string;
  updated_at: string;
  [key: string]: unknown;
}

/** 貼文列表回應 */
export interface PostListResponse {
  code: number;
  msg: string;
  data: Post[];
}

/** 發佈內容請求 */
export interface PublishContentRequest {
  id: number;
  [key: string]: unknown;
}

/** 使用者內容 */
export interface UserContent {
  id: number;
  title: string;
  description: string;
  content: string;
  img: string;
  created_at: string;
  [key: string]: unknown;
}

/** 使用者內容列表回應 */
export interface UserContentListResponse {
  code: number;
  msg: string;
  data: UserContent[];
}

// ---- 媒體 ----

/** R2 上傳資訊回應 */
export interface R2UploadInfo {
  url: string;
  key: string;
  [key: string]: unknown;
}

export interface R2UploadInfoResponse {
  code: number;
  msg: string;
  data: R2UploadInfo;
}

/** 影片 */
export interface Video {
  id: number;
  title: string;
  url: string;
  cover: string;
  created_at: string;
  [key: string]: unknown;
}

export interface VideoListResponse {
  code: number;
  msg: string;
  data: Video[];
}

// ---- 選項 ----

export interface Options {
  [key: string]: string;
}

export interface OptionsResponse {
  code: number;
  msg: string;
  data: Options;
}

// ---- 通用 ----

/** 通用 API 回應 */
export interface ApiResponse<T = unknown> {
  code: number;
  msg: string;
  data: T;
}

/** 專案 API 映射 (key = endpoint path, value = full URL) */
export type ProjectApiMap = Record<string, string>;
