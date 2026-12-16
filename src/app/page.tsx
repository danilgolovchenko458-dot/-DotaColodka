import { readFile } from "node:fs/promises";
import { join } from "node:path";
import Link from "next/link";

export const dynamic = "force-dynamic";

const FALLBACK_TITLE = "Game 1";

function splitReadme(markdown: string): { title: string; summary: string } {
  const lines = markdown.split(/\r?\n/);
  const titleLine = lines.find((line) => line.startsWith("# "));
  const title = titleLine ? titleLine.slice(2).trim() : FALLBACK_TITLE;

  const start = lines.findIndex((line) => line.trim() === "## Что это");
  const chunk: string[] = [];
  if (start >= 0) {
    for (let i = start + 1; i < lines.length; i++) {
      const line = lines[i].trim();
      if (!line) {
        if (chunk.length > 0) break;
        continue;
      }
      if (line.startsWith("#")) break;
      chunk.push(line);
    }
  }
  const paragraph = chunk.join(" ");
  const sentence = paragraph.match(/^(.+?[.!?])(?=\s|$)/);
  return { title, summary: sentence ? sentence[1] : paragraph };
}

export default async function HomePage() {
  let markdown = "";
  try {
    markdown = await readFile(join(process.cwd(), "docs", "README.md"), "utf8");
  } catch {
    markdown = "";
  }
  const { title, summary } = splitReadme(markdown);

  return (
    <main className="home-page">
      <div className="home-glow" aria-hidden="true" />
      <div className="relative z-10 flex max-w-2xl flex-col gap-6">
        <p className="text-xs font-semibold tracking-[0.3em] text-amber-300/80 uppercase">
          Карточная игра
        </p>
        <h1 className="text-4xl font-semibold tracking-tight sm:text-6xl">
          {title}
        </h1>
        {summary ? (
          <p className="text-lg leading-relaxed text-zinc-300">{summary}</p>
        ) : null}
        <div className="mt-2 flex flex-wrap items-center gap-3">
          <Link href="/play" className="btn-primary no-underline">
            Играть →
          </Link>
          <Link href="/admin" className="btn-ghost no-underline">
            Админка
          </Link>
        </div>
      </div>
    </main>
  );
}
