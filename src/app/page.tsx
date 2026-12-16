import { readFile } from "node:fs/promises";
import { join } from "node:path";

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
    <main className="mx-auto flex min-h-screen max-w-2xl flex-col justify-center gap-6 px-6 py-16">
      <h1 className="text-4xl font-semibold tracking-tight">{title}</h1>
      {summary ? (
        <p className="text-lg leading-relaxed text-zinc-600 dark:text-zinc-400">
          {summary}
        </p>
      ) : null}
      <p>
        <a href="/admin" className="underline underline-offset-4">
          Админка
        </a>
      </p>
    </main>
  );
}
