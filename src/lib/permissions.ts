/** Single source of truth for granular permissions. Seeded into the DB; checked server-side. */
export const PERMISSIONS = {
  "article.view_all": "View all articles including drafts",
  "article.create": "Create articles",
  "article.edit": "Edit any article",
  "article.submit": "Submit articles for review",
  "article.review": "Review and approve drafts",
  "article.publish": "Publish and schedule articles",
  "article.delete": "Delete articles",
  "media.manage": "Upload and manage images",
  "category.manage": "Manage categories and homepage sections",
  "tag.manage": "Manage tags",
  "comment.moderate": "Moderate and delete comments",
  "user.view": "View registered users",
  "user.manage": "Suspend or edit registered users",
  "newsletter.manage": "Manage subscribers and campaigns",
  "notification.send": "Send announcements",
  "ads.manage": "Manage advertisers, bookings and campaigns",
  "ads.slots.manage": "Manage advertising slots and pricing",
  "finance.view": "View payments and revenue",
  "finance.reports": "Generate financial reports",
  "payments.configure": "Configure payment splits (Owner only)",
  "payments.refund": "Refund advertising payments",
  "analytics.view": "View analytics",
  "staff.view": "View staff",
  "staff.manage": "Create and manage staff accounts",
  "roles.manage": "Create roles and assign permissions",
  "company.manage": "Manage company information",
  "ceo.appoint": "Appoint or remove the CEO (Owner only)",
  "settings.manage": "Manage website, SEO and email settings",
  "audit.view": "View audit logs",
} as const;

export type PermissionKey = keyof typeof PERMISSIONS;
const all = Object.keys(PERMISSIONS) as PermissionKey[];
/** Permissions only the Owner may ever hold, regardless of role edits. */
export const OWNER_ONLY: PermissionKey[] = ["payments.configure", "ceo.appoint"];

export const SYSTEM_ROLES: Record<string, { name: string; permissions: PermissionKey[] }> = {
  OWNER: { name: "Owner / Super Administrator", permissions: all },
  CEO: {
    name: "Chief Executive Officer",
    permissions: all.filter(
      (p) => !OWNER_ONLY.includes(p) && !["roles.manage", "settings.manage"].includes(p),
    ),
  },
  MANAGING_EDITOR: {
    name: "Managing Editor",
    permissions: ["article.view_all","article.create","article.edit","article.review","article.publish","article.delete","media.manage","category.manage","tag.manage","comment.moderate","staff.view","notification.send","analytics.view"],
  },
  CONTENT_EDITOR: {
    name: "Content Editor",
    permissions: ["article.view_all","article.create","article.edit","article.submit","media.manage","tag.manage"],
  },
  ADVERTISING_MANAGER: {
    name: "Advertising Manager",
    permissions: ["ads.manage","ads.slots.manage","analytics.view"],
  },
  FINANCE_MANAGER: {
    name: "Finance Manager",
    permissions: ["finance.view","finance.reports","payments.refund","analytics.view"],
  },
  MODERATOR: { name: "Moderator", permissions: ["comment.moderate"] },
};

/** Whether a permission set grants a key. Owner flag is checked by the caller via session. */
export function can(perms: ReadonlySet<string>, key: PermissionKey) {
  return perms.has(key);
}
