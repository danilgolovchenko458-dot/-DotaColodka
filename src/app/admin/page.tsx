import { readFile } from "node:fs/promises";
import { join } from "node:path";
import Link from "next/link";
import { marked } from "marked";
import { hasAdminPassword } from "../../lib/auth";

export const dynamic = "force-dynamic";

type Decision = { date: string; agent: string; name: string; title: string };

type CheckStatus = { status: string; time: string };

async function readText(path: string): Promise<string> {
  try {
    return await readFile(path, "utf8");
  } catch {
    return "";
  }
}

function parseDecisions(journal: string): Decision[] {
  const decisions: Decision[] = [];
  for (const line of journal.split(/\r?\n/)) {
    if (!line.startsWith("## ") || !line.includes("⚖️")) continue;
    const parts = line.slice(3).split(" · ");
    const date = parts[0]?.trim() ?? "";
    const agent = parts[1]?.trim() ?? "";
    const rest = parts.slice(2).join(" · ");
    const tail = rest.slice(rest.indexOf("⚖️") + 2).trim();
    const [name, ...title] = tail.split(" · ");
    decisions.push({
      date,
      agent,
      name: name?.trim() ?? "",
      title: title.join(" · ").trim(),
    });
  }
  return decisions;
}

async function readCheckStatus(): Promise<CheckStatus | null> {
  const raw = await readText(join(process.cwd(), ".check-status.json"));
  if (!raw) return null;
  try {
    const parsed: unknown = JSON.parse(raw);
    if (parsed && typeof parsed === "object") {
      const { status, time } = parsed as { status?: unknown; time?: unknown };
      if (typeof status === "string" && typeof time === "string") {
        return { status, time };
      }
    }
  } catch {
    return null;
  }
  return null;
}

function formatTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleString("ru-RU", {
    dateStyle: "medium",
    timeStyle: "short",
  });
}

export default async function AdminPage() {
  if (!hasAdminPassword()) {
    return (
      <main className="mx-auto flex min-h-screen max-w-3xl items-center px-6">
        <p className="text-lg">закрыто: задай ADMIN_PASSWORD</p>
      </main>
    );
  }

  const [readme, journal] = await Promise.all([
    readText(join(process.cwd(), "docs", "README.md")),
    readText(join(process.cwd(), "docs", "journal.md")),
  ]);
  const [readmeHtml, journalHtml] = await Promise.all([
    marked.parse(readme),
    marked.parse(journal),
  ]);
  const decisions = parseDecisions(journal);
  const check = await readCheckStatus();
  const checkOk = check?.status === "green";

  return (
    <main className="mx-auto flex min-h-screen max-w-3xl flex-col gap-10 px-6 py-12">
      <header className="flex items-center justify-between gap-4">
        <h1 className="text-2xl font-semibold">Админка</h1>
        <nav className="flex gap-4 text-sm">
          <Link href="/" className="underline underline-offset-4">
            Главная
          </Link>
          <a href="/logout" className="underline underline-offset-4">
            Выйти
          </a>
        </nav>
      </header>

      <section aria-label="Последняя проверка">
        <h2 className="mb-2 text-xl font-semibold">Последняя проверка</h2>
        {check ? (
          <p className="flex items-center gap-2">
            <span
              className={
                checkOk
                  ? "inline-block h-3 w-3 rounded-full bg-green-500"
                  : "inline-block h-3 w-3 rounded-full bg-red-500"
              }
            />
            <span>{checkOk ? "зелёная" : "красная"}</span>
            <span className="text-zinc-600 dark:text-zinc-400">
              · {formatTime(check.time)}
            </span>
          </p>
        ) : (
          <p className="text-zinc-600 dark:text-zinc-400">
            Проверка ещё не запускалась.
          </p>
        )}
      </section>

      <section aria-label="Решения">
        <h2 className="mb-2 text-xl font-semibold">Решения</h2>
        <ul
          data-testid="decisions-list"
          className="flex flex-col gap-2 pl-0 list-none"
        >
          {decisions.map((decision) => (
            <li
              key={`${decision.date}-${decision.name}`}
              className="rounded border border-zinc-200 px-3 py-2 dark:border-zinc-800"
            >
              <span className="text-zinc-600 dark:text-zinc-400">
                {decision.date}
              </span>{" "}
              · <span>{decision.agent}</span> · ⚖️{" "}
              <strong>{decision.name}</strong>
              {decision.title ? (
                <span className="text-zinc-600 dark:text-zinc-400">
                  {" "}
                  — {decision.title}
                </span>
              ) : null}
            </li>
          ))}
        </ul>
      </section>

      <section aria-label="docs/README.md">
        <h2 className="mb-2 text-xl font-semibold">docs/README.md</h2>
        <article
          className="markdown"
          dangerouslySetInnerHTML={{ __html: readmeHtml }}
        />
      </section>

      <section aria-label="docs/journal.md">
        <h2 className="mb-2 text-xl font-semibold">docs/journal.md</h2>
        <article
          className="markdown"
          dangerouslySetInnerHTML={{ __html: journalHtml }}
        />
      </section>
    </main>
  );
}
