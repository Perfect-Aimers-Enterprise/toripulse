import Link from "next/link";
export default function NotFound() {
  return (<div className="py-24 text-center"><h1 className="text-4xl font-extrabold">Story not found</h1><p className="mt-2 text-tp-muted">The page you’re looking for has moved or doesn’t exist.</p><Link href="/" className="mt-6 inline-block rounded bg-tp-green px-5 py-2.5 font-semibold text-white">Back to homepage</Link></div>);
}
