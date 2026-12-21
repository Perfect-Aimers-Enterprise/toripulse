import { requirePermission } from "@/lib/auth/session";
import { ArticleForm } from "@/components/editor/ArticleForm";
import { articleFormOptions } from "@/lib/admin/article-form-data";

export const metadata = { title: "New article" };

export default async function NewArticle() {
  const me = await requirePermission("article.create");
  const opts = await articleFormOptions(me);
  return (<><h1 className="mb-6 text-2xl font-bold">New article</h1><ArticleForm {...opts} /></>);
}
