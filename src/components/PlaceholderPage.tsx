import Link from "next/link";

/** A page whose full text is still being prepared. */
export function PlaceholderPage({ title, children }: { title: string; children?: React.ReactNode }) {
  return (
    <main className="prose">
      <h1>{title}</h1>
      {children}
      <p>This page is being prepared.</p>
      <p>
        <Link href="/" prefetch={false}>
          Back to the tools
        </Link>
      </p>
    </main>
  );
}
