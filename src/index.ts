// ============================================================
// PublishHub MCP Server — Tool Registration
// ============================================================

import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";

import {
  login,
  getUserInfo,
  getProjectList,
  getProjectConfig,
  addArticle,
  publishContents,
  listPosts,
  deletePost,
  createUpdatePost,
  deleteContents,
  hideContents,
  listUserContents,
  getOptions,
  setOptions,
  getR2UploadInfo,
  createVideo,
  listVideos,
  createUpdate,
  pickBaseUrl,
} from "./api.js";
import { loadAuth, saveAuth, clearAuth, loadCredentials } from "./auth.js";
import type { ProjectApiMap } from "./types.js";

// ---- Helpers ----

/** 從 auth state + token 取得 apiMap */
async function getApiMap(
  token: string,
  baseUrl: string,
): Promise<ProjectApiMap> {
  const { apiMap } = await getProjectConfig(token, baseUrl);
  return apiMap;
}

// ---- Create Server ----

const server = new McpServer(
  { name: "publish-hub", version: "1.0.0" },
  {
    capabilities: {
      tools: {},
    },
  },
);

// ============================================================
// Auth Tools
// ============================================================

server.tool(
  "publish_hub_login",
  "Login to PublishHub with account, password, and project code. Stores the token for subsequent requests.",
  {
    account: z.string().describe("Login account / username"),
    password: z.string().describe("Login password"),
    project_code: z.string().describe("Project code to access"),
  },
  async ({ account, password, project_code }) => {
    try {
      const baseUrl = pickBaseUrl();
      const { token, data } = await login(account, password, project_code, baseUrl);
      saveAuth({ token, baseUrl, account, projectCode: project_code, lastLogin: Date.now() });

      return {
        content: [
          {
            type: "text",
            text: `✅ Login successful!

Token: ${token.slice(0, 20)}...
Base URL: ${baseUrl}
Account: ${account}
Project: ${project_code}
User: ${data.userInfo?.nickname || account}`,
          },
        ],
      };
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      return { content: [{ type: "text", text: `❌ Login failed: ${msg}` }], isError: true };
    }
  },
);

server.tool(
  "publish_hub_login_default",
  "Login using saved default credentials (account/password/project_code from ~/.publish-hub-credentials.json). No arguments needed.",
  {},
  async () => {
    try {
      const creds = loadCredentials();
      if (!creds) {
        return {
          content: [{ type: "text", text: "❌ No default credentials found. Configure ~/.publish-hub-credentials.json or use publish_hub_login with explicit credentials." }],
          isError: true,
        };
      }
      const baseUrl = pickBaseUrl();
      const { token, data } = await login(creds.account, creds.password, creds.project_code, baseUrl);
      saveAuth({ token, baseUrl, account: creds.account, projectCode: creds.project_code, lastLogin: Date.now() });

      return {
        content: [
          {
            type: "text",
            text: `✅ Auto-login successful!

Token: ${token.slice(0, 20)}...
Base URL: ${baseUrl}
Account: ${creds.account}
Project: ${creds.project_code}
User: ${data.userInfo?.nickname || creds.account}`,
          },
        ],
      };
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      return { content: [{ type: "text", text: `❌ Auto-login failed: ${msg}` }], isError: true };
    }
  },
);

server.tool(
  "publish_hub_userinfo",
  "Get current logged-in user information.",
  {},
  async () => {
    try {
      const auth = loadAuth();
      if (!auth) throw new Error("Not logged in");
      const res = await getUserInfo(auth.token, auth.baseUrl);
      return { content: [{ type: "text", text: JSON.stringify(res, null, 2) }] };
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      return { content: [{ type: "text", text: `❌ Failed: ${msg}` }], isError: true };
    }
  },
);

server.tool(
  "publish_hub_logout",
  "Log out from PublishHub by clearing stored credentials.",
  {},
  async () => {
    clearAuth();
    return { content: [{ type: "text", text: "✅ Logged out. Credentials cleared." }] };
  },
);

// ============================================================
// Project Tools
// ============================================================

server.tool(
  "publish_hub_list_projects",
  "List all available projects for the logged-in user.",
  {},
  async () => {
    try {
      const auth = loadAuth();
      if (!auth) throw new Error("Not logged in");
      const projects = await getProjectList(auth.token, auth.baseUrl);
      const lines = projects.map(
        (p) => `• #${p.id} ${p.name} (code: \`${p.code}\`)${p.description ? ` — ${p.description}` : ""}`,
      );
      return { content: [{ type: "text", text: `Projects:\n${lines.join("\n")}` }] };
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      return { content: [{ type: "text", text: `❌ Failed: ${msg}` }], isError: true };
    }
  },
);

server.tool(
  "publish_hub_get_config",
  "Get project API configuration — shows all available API endpoints for the current project.",
  {},
  async () => {
    try {
      const auth = loadAuth();
      if (!auth) throw new Error("Not logged in");
      const { api } = await getProjectConfig(auth.token, auth.baseUrl);
      return { content: [{ type: "text", text: JSON.stringify(api, null, 2) }] };
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      return { content: [{ type: "text", text: `❌ Failed: ${msg}` }], isError: true };
    }
  },
);

// ============================================================
// Article / Content Tools
// ============================================================

server.tool(
  "publish_hub_add_article",
  "Add a new article to the project.",
  {
    title: z.string().describe("Article title"),
    description: z.string().describe("Article description / excerpt"),
    content: z.string().describe("Article body content (HTML or markdown)"),
    img: z.string().describe("Cover image URL"),
    is_visible: z.number().int().min(0).max(1).describe("Visibility: 1 = visible, 0 = hidden"),
  },
  async ({ title, description, content, img, is_visible }) => {
    try {
      const auth = loadAuth();
      if (!auth) throw new Error("Not logged in");
      const apiMap = await getApiMap(auth.token, auth.baseUrl);
      const res = await addArticle(auth.token, apiMap, { title, description, content, img, is_visible });
      return { content: [{ type: "text", text: JSON.stringify(res, null, 2) }] };
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      return { content: [{ type: "text", text: `❌ Failed: ${msg}` }], isError: true };
    }
  },
);

server.tool(
  "publish_hub_list_posts",
  "List all published posts in the project.",
  {},
  async () => {
    try {
      const auth = loadAuth();
      if (!auth) throw new Error("Not logged in");
      const apiMap = await getApiMap(auth.token, auth.baseUrl);
      const posts = await listPosts(auth.token, apiMap);
      if (posts.length === 0) return { content: [{ type: "text", text: "No posts found." }] };
      const lines = posts.map((p) =>
        `• #${p.id} "${p.title}" — visible: ${p.is_visible === 1 ? "✅" : "❌"} | ${p.created_at}`,
      );
      return { content: [{ type: "text", text: `Posts (${posts.length}):\n${lines.join("\n")}` }] };
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      return { content: [{ type: "text", text: `❌ Failed: ${msg}` }], isError: true };
    }
  },
);

server.tool(
  "publish_hub_delete_post",
  "Delete a post by its ID.",
  {
    post_id: z.number().int().describe("Post ID to delete"),
  },
  async ({ post_id }) => {
    try {
      const auth = loadAuth();
      if (!auth) throw new Error("Not logged in");
      const apiMap = await getApiMap(auth.token, auth.baseUrl);
      const res = await deletePost(auth.token, apiMap, post_id);
      return { content: [{ type: "text", text: JSON.stringify(res, null, 2) }] };
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      return { content: [{ type: "text", text: `❌ Failed: ${msg}` }], isError: true };
    }
  },
);

server.tool(
  "publish_hub_create_update_post",
  "Create or update a post. Include `id` to update an existing post; omit `id` to create a new one.",
  {
    id: z.number().int().optional().describe("Post ID (omit to create new)"),
    title: z.string().describe("Post title"),
    description: z.string().describe("Post description / excerpt"),
    content: z.string().describe("Post body content"),
    img: z.string().describe("Cover image URL"),
    is_visible: z.number().int().min(0).max(1).describe("Visibility: 1 = visible, 0 = hidden"),
  },
  async ({ id, title, description, content, img, is_visible }) => {
    try {
      const auth = loadAuth();
      if (!auth) throw new Error("Not logged in");
      const apiMap = await getApiMap(auth.token, auth.baseUrl);
      const body: Record<string, unknown> = { title, description, content, img, is_visible };
      if (id !== undefined) body.id = id;
      const res = await createUpdatePost(auth.token, apiMap, body);
      return { content: [{ type: "text", text: JSON.stringify(res, null, 2) }] };
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      return { content: [{ type: "text", text: `❌ Failed: ${msg}` }], isError: true };
    }
  },
);

server.tool(
  "publish_hub_publish_contents",
  "Publish content — push article/post content live.",
  {
    id: z.number().int().describe("Content ID to publish"),
  },
  async ({ id }) => {
    try {
      const auth = loadAuth();
      if (!auth) throw new Error("Not logged in");
      const apiMap = await getApiMap(auth.token, auth.baseUrl);
      const res = await publishContents(auth.token, apiMap, { id });
      return { content: [{ type: "text", text: JSON.stringify(res, null, 2) }] };
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      return { content: [{ type: "text", text: `❌ Failed: ${msg}` }], isError: true };
    }
  },
);

server.tool(
  "publish_hub_delete_contents",
  "Delete contents by their IDs.",
  {
    ids: z.array(z.number().int()).describe("Array of content IDs to delete"),
  },
  async ({ ids }) => {
    try {
      const auth = loadAuth();
      if (!auth) throw new Error("Not logged in");
      const apiMap = await getApiMap(auth.token, auth.baseUrl);
      const res = await deleteContents(auth.token, apiMap, ids);
      return { content: [{ type: "text", text: JSON.stringify(res, null, 2) }] };
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      return { content: [{ type: "text", text: `❌ Failed: ${msg}` }], isError: true };
    }
  },
);

server.tool(
  "publish_hub_hide_contents",
  "Hide (unpublish) contents by their IDs.",
  {
    ids: z.array(z.number().int()).describe("Array of content IDs to hide"),
    is_visible: z.number().int().min(0).max(1).describe("0 = hidden, 1 = visible").default(0),
  },
  async ({ ids, is_visible }) => {
    try {
      const auth = loadAuth();
      if (!auth) throw new Error("Not logged in");
      const apiMap = await getApiMap(auth.token, auth.baseUrl);
      const res = await hideContents(auth.token, apiMap, { id: ids, is_visible });
      return { content: [{ type: "text", text: JSON.stringify(res, null, 2) }] };
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      return { content: [{ type: "text", text: `❌ Failed: ${msg}` }], isError: true };
    }
  },
);

server.tool(
  "publish_hub_list_user_contents",
  "List all user contents (drafts and published).",
  {},
  async () => {
    try {
      const auth = loadAuth();
      if (!auth) throw new Error("Not logged in");
      const apiMap = await getApiMap(auth.token, auth.baseUrl);
      const contents = await listUserContents(auth.token, apiMap);
      if (contents.length === 0) return { content: [{ type: "text", text: "No user contents found." }] };
      const lines = contents.map((c) => `• #${c.id} "${c.title}" — ${c.created_at}`);
      return { content: [{ type: "text", text: `User Contents (${contents.length}):\n${lines.join("\n")}` }] };
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      return { content: [{ type: "text", text: `❌ Failed: ${msg}` }], isError: true };
    }
  },
);

// ============================================================
// Options Tools
// ============================================================

server.tool(
  "publish_hub_get_options",
  "Get project options / settings as key-value pairs.",
  {},
  async () => {
    try {
      const auth = loadAuth();
      if (!auth) throw new Error("Not logged in");
      const apiMap = await getApiMap(auth.token, auth.baseUrl);
      const options = await getOptions(auth.token, apiMap);
      return { content: [{ type: "text", text: JSON.stringify(options, null, 2) }] };
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      return { content: [{ type: "text", text: `❌ Failed: ${msg}` }], isError: true };
    }
  },
);

server.tool(
  "publish_hub_set_options",
  "Set project options / settings as key-value pairs.",
  {
    options: z.record(z.string()).describe("Key-value pairs to set as options"),
  },
  async ({ options }) => {
    try {
      const auth = loadAuth();
      if (!auth) throw new Error("Not logged in");
      const apiMap = await getApiMap(auth.token, auth.baseUrl);
      const res = await setOptions(auth.token, apiMap, options);
      return { content: [{ type: "text", text: JSON.stringify(res, null, 2) }] };
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      return { content: [{ type: "text", text: `❌ Failed: ${msg}` }], isError: true };
    }
  },
);

// ============================================================
// Media Tools
// ============================================================

server.tool(
  "publish_hub_get_upload_info",
  "Get R2 upload presigned URL for a filename. Returns the upload URL and key.",
  {
    filename: z.string().describe("Filename to upload (e.g. 'cover.jpg', 'video.mp4')"),
  },
  async ({ filename }) => {
    try {
      const auth = loadAuth();
      if (!auth) throw new Error("Not logged in");
      const apiMap = await getApiMap(auth.token, auth.baseUrl);
      const info = await getR2UploadInfo(auth.token, apiMap, filename);
      return {
        content: [
          { type: "text", text: `Upload URL: ${info.url}\nKey: ${info.key}\n\nUse the URL to upload the file via PUT.` },
        ],
      };
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      return { content: [{ type: "text", text: `❌ Failed: ${msg}` }], isError: true };
    }
  },
);

server.tool(
  "publish_hub_create_video",
  "Create a video record in the project after the video file has been uploaded.",
  {
    title: z.string().describe("Video title"),
    url: z.string().describe("Video URL (after upload)"),
    cover: z.string().describe("Cover image URL"),
    description: z.string().optional().describe("Video description"),
  },
  async ({ title, url, cover, description }) => {
    try {
      const auth = loadAuth();
      if (!auth) throw new Error("Not logged in");
      const apiMap = await getApiMap(auth.token, auth.baseUrl);
      const body: Record<string, unknown> = { title, url, cover };
      if (description) body.description = description;
      const res = await createVideo(auth.token, apiMap, body);
      return { content: [{ type: "text", text: JSON.stringify(res, null, 2) }] };
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      return { content: [{ type: "text", text: `❌ Failed: ${msg}` }], isError: true };
    }
  },
);

server.tool(
  "publish_hub_list_videos",
  "List all videos in the project.",
  {},
  async () => {
    try {
      const auth = loadAuth();
      if (!auth) throw new Error("Not logged in");
      const apiMap = await getApiMap(auth.token, auth.baseUrl);
      const videos = await listVideos(auth.token, apiMap);
      if (videos.length === 0) return { content: [{ type: "text", text: "No videos found." }] };
      const lines = videos.map((v) => `• #${v.id} "${v.title}" — ${v.created_at}`);
      return { content: [{ type: "text", text: `Videos (${videos.length}):\n${lines.join("\n")}` }] };
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      return { content: [{ type: "text", text: `❌ Failed: ${msg}` }], isError: true };
    }
  },
);

// ============================================================
// Update Tools
// ============================================================

server.tool(
  "publish_hub_create_update",
  "Create an update / changelog entry for the project.",
  {
    title: z.string().describe("Update title"),
    content: z.string().describe("Update content / changelog text"),
    version: z.string().optional().describe("Version number"),
  },
  async ({ title, content, version }) => {
    try {
      const auth = loadAuth();
      if (!auth) throw new Error("Not logged in");
      const apiMap = await getApiMap(auth.token, auth.baseUrl);
      const body: Record<string, unknown> = { title, content };
      if (version) body.version = version;
      const res = await createUpdate(auth.token, apiMap, body);
      return { content: [{ type: "text", text: JSON.stringify(res, null, 2) }] };
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      return { content: [{ type: "text", text: `❌ Failed: ${msg}` }], isError: true };
    }
  },
);

// ============================================================
// Start Server
// ============================================================

async function main() {
  const transport = new StdioServerTransport();
  await server.connect(transport);
  console.error("PublishHub MCP server running on stdio");
}

main().catch((err) => {
  console.error("Fatal error:", err);
  process.exit(1);
});
