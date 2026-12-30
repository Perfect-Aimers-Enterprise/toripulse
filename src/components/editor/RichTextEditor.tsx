"use client";

import { useEditor, EditorContent, type Editor } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import Youtube from "@tiptap/extension-youtube";
import Placeholder from "@tiptap/extension-placeholder";
import { Table, TableRow, TableHeader, TableCell } from "@tiptap/extension-table";
import { useRef, useState } from "react";
import { Bold, Italic, Heading2, Heading3, Link2, List, ListOrdered, Quote, Minus, Table as TableIcon, ImagePlus, Captions, Video, Undo2, Redo2 } from "lucide-react";
import { FigureImage } from "./FigureImage";
import { optimizedUrl } from "@/lib/images";
import { prepareImage } from "@/lib/client-image";

export type EditorSnapshot = { html: string; json: unknown };

export function RichTextEditor({
  initialJson, initialHtml, onChange,
}: { initialJson?: unknown; initialHtml?: string; onChange: (s: EditorSnapshot) => void }) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const editor = useEditor({
    immediatelyRender: false,
    extensions: [
      StarterKit.configure({ heading: { levels: [2, 3, 4] }, link: { openOnClick: false } }),
      FigureImage,
      Youtube.configure({ nocookie: true, controls: true }),
      Table.configure({ resizable: false }), TableRow, TableHeader, TableCell,
      Placeholder.configure({ placeholder: "Start writing the story…" }),
    ],
    content: (initialJson as object) ?? initialHtml ?? "",
    editorProps: { attributes: { class: "tp-prose min-h-[420px] rounded-b border border-tp-line bg-white p-4 outline-none focus:border-tp-green" } },
    // ProseMirror gives `attrs` objects a null prototype. React cannot send those to a Server Action as plain
    // data (they arrive as opaque client references and Prisma throws), so convert to plain JSON here.
    onUpdate: ({ editor }) => onChange({ html: editor.getHTML(), json: JSON.parse(JSON.stringify(editor.getJSON())) }),
  });

  if (!editor) return <div className="min-h-[460px] rounded border border-tp-line bg-gray-50" />;

  async function uploadAndInsert(file: File) {
    setErr(null);
    const alt = window.prompt("Describe this image for readers who can't see it (alt text):", "") ?? "";
    setUploading(true);
    try {
      const fd = new FormData();
      fd.set("file", await prepareImage(file)); fd.set("alt", alt);
      const res = await fetch("/api/admin/upload", { method: "POST", body: fd });
      const body = await res.json();
      if (!res.ok) throw new Error(body.error ?? "Upload failed");
      const caption = window.prompt("Caption (optional):", "") ?? "";
      editor!.chain().focus().insertContent({ type: "figureImage", attrs: { src: optimizedUrl(body.url, 1200), alt, caption } }).run();
    } catch (e) { setErr(e instanceof Error ? e.message : "Upload failed"); }
    finally { setUploading(false); if (fileRef.current) fileRef.current.value = ""; }
  }

  const setLink = () => {
    const prev = editor.getAttributes("link").href as string | undefined;
    const url = window.prompt("Link URL (leave empty to remove):", prev ?? "https://");
    if (url === null) return;
    if (url === "") editor.chain().focus().extendMarkRange("link").unsetLink().run();
    else editor.chain().focus().extendMarkRange("link").setLink({ href: url }).run();
  };
  const editCaption = () => {
    if (!editor.isActive("figureImage")) {
      setErr("Click an image first, then choose Caption."); return;
    }
    const cur = editor.getAttributes("figureImage").caption as string;
    const next = window.prompt("Caption:", cur ?? "");
    if (next !== null) editor.chain().focus().updateAttributes("figureImage", { caption: next }).run();
  };
  const addVideo = () => {
    const url = window.prompt("YouTube video URL:");
    if (url) editor.chain().focus().setYoutubeVideo({ src: url }).run();
  };

  return (
    <div>
      <Toolbar editor={editor} items={[
        { label: "Heading 2", icon: Heading2, run: () => editor.chain().focus().toggleHeading({ level: 2 }).run(), active: editor.isActive("heading", { level: 2 }) },
        { label: "Heading 3", icon: Heading3, run: () => editor.chain().focus().toggleHeading({ level: 3 }).run(), active: editor.isActive("heading", { level: 3 }) },
        { label: "Bold", icon: Bold, run: () => editor.chain().focus().toggleBold().run(), active: editor.isActive("bold") },
        { label: "Italic", icon: Italic, run: () => editor.chain().focus().toggleItalic().run(), active: editor.isActive("italic") },
        { label: "Link", icon: Link2, run: setLink, active: editor.isActive("link") },
        { label: "Bulleted list", icon: List, run: () => editor.chain().focus().toggleBulletList().run(), active: editor.isActive("bulletList") },
        { label: "Numbered list", icon: ListOrdered, run: () => editor.chain().focus().toggleOrderedList().run(), active: editor.isActive("orderedList") },
        { label: "Quote", icon: Quote, run: () => editor.chain().focus().toggleBlockquote().run(), active: editor.isActive("blockquote") },
        { label: "Separator", icon: Minus, run: () => editor.chain().focus().setHorizontalRule().run() },
        { label: "Table", icon: TableIcon, run: () => editor.chain().focus().insertTable({ rows: 3, cols: 3, withHeaderRow: true }).run() },
        { label: uploading ? "Uploading…" : "Image", icon: ImagePlus, run: () => fileRef.current?.click() },
        { label: "Caption", icon: Captions, run: editCaption },
        { label: "Video", icon: Video, run: addVideo },
        { label: "Undo", icon: Undo2, run: () => editor.chain().focus().undo().run() },
        { label: "Redo", icon: Redo2, run: () => editor.chain().focus().redo().run() },
      ]} />
      <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp,image/gif" hidden onChange={(e) => { const f = e.target.files?.[0]; if (f) void uploadAndInsert(f); }} />
      {err && <p role="alert" className="mt-1 text-sm text-red-700">{err}</p>}
      <EditorContent editor={editor} />
    </div>
  );
}

function Toolbar({ items }: { editor: Editor; items: { label: string; icon: React.ComponentType<{ size?: number }>; run: () => void; active?: boolean }[] }) {
  return (
    <div className="flex flex-wrap gap-1 rounded-t border border-b-0 border-tp-line bg-gray-50 p-1.5">
      {items.map(({ label, icon: Icon, run, active }) => (
        <button key={label} type="button" title={label} aria-label={label} onClick={run}
          className={`flex items-center gap-1 rounded px-2 py-1.5 text-xs hover:bg-white ${active ? "bg-white font-semibold text-tp-green shadow-sm" : "text-tp-ink"}`}>
          <Icon size={16} />
          {(label === "Image" || label === "Caption" || label === "Video" || label === "Uploading…") && <span className="hidden sm:inline">{label}</span>}
        </button>
      ))}
    </div>
  );
}
