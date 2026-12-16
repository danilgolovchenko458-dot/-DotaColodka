import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { NextRequest } from "next/server";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it } from "vitest";

function readAdminPassword(): string {
  if (process.env.ADMIN_PASSWORD) return process.env.ADMIN_PASSWORD;
  const file = join(process.cwd(), ".env.local");
  if (!existsSync(file)) {
    throw new Error(
      "ADMIN_PASSWORD не задан: нет .env.local и переменной окружения",
    );
  }
  const line = readFileSync(file, "utf8")
    .split(/\r?\n/)
    .find((row) => row.startsWith("ADMIN_PASSWORD="));
  if (!line) throw new Error("ADMIN_PASSWORD не задан в .env.local");
  return line.slice("ADMIN_PASSWORD=".length).trim();
}

process.env.ADMIN_PASSWORD = readAdminPassword();

const { proxy } = await import("../src/proxy");
const { default: AdminPage } = await import("../src/app/admin/page");

function firstDecisionName(): string {
  const journal = readFileSync(
    join(process.cwd(), "docs", "journal.md"),
    "utf8",
  );
  const heading = journal
    .split(/\r?\n/)
    .find((line) => line.startsWith("## ") && line.includes("⚖️"));
  if (!heading) throw new Error("В журнале нет решений");
  const tail = heading.slice(heading.indexOf("⚖️") + 2);
  return tail.split("·")[0].trim();
}

it("/admin без входа уводит на /login, а с basic auth показывает первое решение", async () => {
  const anonymous = proxy(new NextRequest("http://localhost:3000/admin"));
  const location = anonymous.headers.get("location");
  expect(location).toBeTruthy();
  const loginUrl = new URL(location ?? "");
  expect(loginUrl.pathname).toBe("/login");
  expect(loginUrl.searchParams.get("next")).toBe("/admin");

  const token = Buffer.from(
    `admin:${process.env.ADMIN_PASSWORD}`,
    "utf8",
  ).toString("base64");
  const authorized = proxy(
    new NextRequest("http://localhost:3000/admin", {
      headers: { authorization: `Basic ${token}` },
    }),
  );
  expect(authorized.headers.get("location")).toBeNull();

  const html = renderToStaticMarkup(await AdminPage());
  const list = html.match(
    /<ul[^>]*data-testid="decisions-list"[^>]*>[\s\S]*?<\/ul>/,
  );
  expect(list).not.toBeNull();
  expect(list?.[0]).toContain(firstDecisionName());
});
