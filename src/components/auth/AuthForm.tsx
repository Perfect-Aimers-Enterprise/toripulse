"use client";

import { useActionState } from "react";
import type { FormState } from "@/lib/auth/actions";

type Field = { name: string; label: string; type?: string; autoComplete?: string };

export function AuthForm({
  action, fields, submit, hidden,
}: {
  action: (s: FormState, f: FormData) => Promise<FormState>;
  fields: Field[]; submit: string; hidden?: Record<string, string>;
}) {
  const [state, formAction, pending] = useActionState(action, undefined);
  return (
    <form action={formAction} className="space-y-4">
      {Object.entries(hidden ?? {}).map(([k, v]) => <input key={k} type="hidden" name={k} value={v} />)}
      {fields.map((f) => (
        <label key={f.name} className="block text-sm font-medium">
          {f.label}
          <input
            name={f.name} type={f.type ?? "text"} required autoComplete={f.autoComplete}
            className="mt-1 w-full rounded border border-tp-line px-3 py-2.5 text-base outline-none focus:border-tp-green focus:ring-2 focus:ring-tp-green/20"
          />
        </label>
      ))}
      {state?.error && <p role="alert" className="text-sm text-red-700">{state.error}</p>}
      {state?.message && <p role="status" className="text-sm text-tp-green-dark">{state.message}</p>}
      <button disabled={pending} className="w-full rounded bg-tp-green px-4 py-2.5 font-semibold text-white hover:bg-tp-green-dark disabled:opacity-60">
        {pending ? "Please wait…" : submit}
      </button>
    </form>
  );
}
