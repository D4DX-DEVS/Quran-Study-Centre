// R2 file access. Keys keep the old Spaces layout (e.g. QSC/hallTickets/x.pdf), served at /files/<key>.
import { env } from "../context.js";

export const publicUrl = (key) => `${env().PUBLIC_API_URL}/files/${key}`;

export async function putFile(key, body, contentType) {
  await env().FILES.put(key, body, { httpMetadata: contentType ? { contentType } : undefined });
  return key;
}

export const deleteFile = (key) => env().FILES.delete(key);
export const hasFile = async (key) => (await env().FILES.head(key)) !== null;

export async function serveFile(c) {
  const key = decodeURIComponent(new URL(c.req.url).pathname.replace(/^\/files\//, ""));
  const object = await c.env.FILES.get(key);
  if (!object) return c.json({ success: false, message: "File not found" }, 404);
  const headers = new Headers();
  object.writeHttpMetadata(headers);
  headers.set("etag", object.httpEtag);
  headers.set("cache-control", "public, max-age=86400");
  return new Response(object.body, { headers });
}
