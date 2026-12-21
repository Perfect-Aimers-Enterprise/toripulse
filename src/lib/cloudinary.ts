import "server-only";
import { v2 as cloudinary, type UploadApiResponse } from "cloudinary";

function configure() {
  const { CLOUDINARY_CLOUD_NAME: cloud_name, CLOUDINARY_API_KEY: api_key, CLOUDINARY_API_SECRET: api_secret } = process.env;
  if (!cloud_name || !api_key || !api_secret) throw new Error("Cloudinary is not configured.");
  cloudinary.config({ cloud_name, api_key, api_secret, secure: true });
  return cloudinary;
}

export function uploadImageBuffer(buf: Buffer, folder = "toripulse/articles"): Promise<UploadApiResponse> {
  const c = configure();
  return new Promise((resolve, reject) =>
    c.uploader.upload_stream({ folder, resource_type: "image", overwrite: false }, (err, res) => (err || !res ? reject(err) : resolve(res))).end(buf),
  );
}

/** Magic-byte sniffing: never trust the client-supplied MIME type or extension. */
export function sniffImage(b: Buffer): "image/jpeg" | "image/png" | "image/webp" | "image/gif" | null {
  if (b.length < 12) return null;
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return "image/jpeg";
  if (b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return "image/png";
  if (b.subarray(0, 4).toString() === "RIFF" && b.subarray(8, 12).toString() === "WEBP") return "image/webp";
  if (b.subarray(0, 4).toString() === "GIF8") return "image/gif";
  return null;
}

/** Deletes images from Cloudinary. Returns the public IDs confirmed gone (deleted or already missing). */
export async function deleteImages(publicIds: string[]): Promise<string[]> {
  if (publicIds.length === 0) return [];
  const c = configure();
  const gone: string[] = [];
  for (let i = 0; i < publicIds.length; i += 100) {
    const res = await c.api.delete_resources(publicIds.slice(i, i + 100), { resource_type: "image", type: "upload", invalidate: true });
    for (const [id, status] of Object.entries(res.deleted as Record<string, string>)) {
      if (status === "deleted" || status === "not_found") gone.push(id);
    }
  }
  return gone;
}
