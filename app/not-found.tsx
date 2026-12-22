import Link from "next/link";

export default function NotFound() {
  return (
    <main className="flex min-h-[100dvh] items-center">
      <div className="wrap">
        <h1 className="display text-[clamp(5rem,20vw,17rem)] text-ink">Signal lost</h1>
        <p className="mt-6 max-w-[48ch] text-lg leading-relaxed text-muted">
          404: nothing is stationed at this address.
        </p>
        <Link
          href="/"
          className="mt-8 inline-block border border-line-strong px-6 py-3 text-sm font-medium text-ink transition-colors hover:border-accent hover:text-accent"
        >
          Return to base
        </Link>
      </div>
    </main>
  );
}
