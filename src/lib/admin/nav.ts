import type { PermissionKey } from "@/lib/permissions";

/** Only pages that exist are listed. Items are filtered per user by permission. */
export const ADMIN_NAV: { href: string; label: string; perm?: PermissionKey }[] = [
  { href: "/admin", label: "Overview" },
  { href: "/admin/articles", label: "Articles", perm: "article.view_all" },
  { href: "/admin/comments", label: "Comments", perm: "comment.moderate" },
  { href: "/admin/categories", label: "Categories", perm: "category.manage" },
  { href: "/admin/tags", label: "Tags", perm: "tag.manage" },
  { href: "/admin/users", label: "Readers", perm: "user.view" },
  { href: "/admin/notifications", label: "Notifications", perm: "notification.send" },
  { href: "/admin/advertising", label: "Advertising", perm: "ads.manage" },
  { href: "/admin/advertisers", label: "Advertisers", perm: "ads.manage" },
  { href: "/admin/ad-slots", label: "Advertising slots", perm: "ads.slots.manage" },
  { href: "/admin/payments", label: "Payments", perm: "finance.view" },
  { href: "/admin/revenue", label: "Revenue", perm: "finance.view" },
  { href: "/admin/newsletter", label: "Newsletter", perm: "newsletter.manage" },
  { href: "/admin/messages", label: "Messages", perm: "company.manage" },
  { href: "/admin/settings", label: "Company settings", perm: "company.manage" },
  { href: "/admin/authors", label: "Authors & bylines", perm: "staff.manage" },
  { href: "/admin/staff", label: "Staff", perm: "staff.view" },
  { href: "/admin/analytics", label: "Analytics", perm: "analytics.view" },
  { href: "/admin/audit", label: "Security & audit log", perm: "audit.view" },
  { href: "/admin/roles", label: "Roles & permissions", perm: "roles.manage" },
];
