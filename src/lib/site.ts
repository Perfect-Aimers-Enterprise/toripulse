export const SITE_URL = (process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000").replace(/\/$/, "");
export const articlePath = (slug: string) => `/news/${slug}`;
export const formatDate = (d: Date | null | undefined) =>
  d ? new Intl.DateTimeFormat("en-NG", { dateStyle: "medium", timeZone: "Africa/Lagos" }).format(d) : "";
