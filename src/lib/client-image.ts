/**
 * Browser-side pre-compression. Keeps uploads small (hosting platforms cap request bodies
 * at a few MB) and the server still re-compresses authoritatively. Result is <= ~900 KB.
 */
const TARGET = 900_000;

export async function prepareImage(file: File): Promise<File> {
  if (file.type === "image/gif") {
    // Canvas would flatten the animation; the server compresses GIFs instead.
    if (file.size > 4_000_000) throw new Error("GIFs must be under 4 MB.");
    return file;
  }
  if (!/^image\/(jpeg|png|webp)$/.test(file.type)) throw new Error("Only JPEG, PNG, WebP or GIF images are allowed.");

  const bmp = await createImageBitmap(file);
  if (file.size <= TARGET && bmp.width <= 2000) return file;

  const probe = document.createElement("canvas");
  const type = probe.toDataURL("image/webp").startsWith("data:image/webp") ? "image/webp" : "image/jpeg";
  const ext = type === "image/webp" ? "webp" : "jpg";

  let w = Math.min(bmp.width, 2000);
  while (w >= 480) {
    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = Math.round((bmp.height * w) / bmp.width);
    canvas.getContext("2d")!.drawImage(bmp, 0, 0, canvas.width, canvas.height);
    for (const q of [0.85, 0.75, 0.65, 0.55, 0.45]) {
      const blob = await new Promise<Blob | null>((res) => canvas.toBlob(res, type, q));
      if (blob && blob.size <= TARGET) return new File([blob], `${file.name.replace(/\.[^.]+$/, "")}.${ext}`, { type });
    }
    w = Math.round(w * 0.8);
  }
  throw new Error("Couldn't compress this image enough. Try a smaller one.");
}
