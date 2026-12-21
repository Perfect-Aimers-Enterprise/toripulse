/** Inserts Cloudinary delivery transformations (auto format/quality, width-limited). Safe on any URL. */
export function optimizedUrl(url: string, width: number) {
  const marker = "/image/upload/";
  const i = url.indexOf(marker);
  if (i === -1 || !url.includes("res.cloudinary.com")) return url;
  return `${url.slice(0, i + marker.length)}f_auto,q_auto,c_limit,w_${width}/${url.slice(i + marker.length)}`;
}

export const srcSet = (url: string, widths = [400, 800, 1200, 1600]) =>
  widths.map((w) => `${optimizedUrl(url, w)} ${w}w`).join(", ");
