const { app, BrowserWindow, Menu } = require("electron");
const path = require("path");
const fs = require("fs");
const http = require("http");

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".txt": "text/plain; charset=utf-8",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".gif": "image/gif",
  ".svg": "image/svg+xml",
  ".ico": "image/x-icon",
  ".mp3": "audio/mpeg",
  ".wav": "audio/wav",
  ".ogg": "audio/ogg",
  ".mp4": "video/mp4",
  ".webm": "video/webm",
  ".woff": "font/woff",
  ".woff2": "font/woff2",
  ".ttf": "font/ttf",
  ".otf": "font/otf",
};

function startStaticServer(rootDir) {
  const root = path.resolve(rootDir);

  return new Promise((resolve, reject) => {
    const server = http.createServer((req, res) => {
      try {
        const rawUrl = req.url || "/";
        const [pathname, query = ""] = rawUrl.split("?");
        const urlPath = decodeURIComponent(pathname);
        const isRsc =
          req.headers["rsc"] === "1" ||
          query.includes("_rsc=") ||
          urlPath.endsWith(".txt");

        // Заглушка для отключенных API-роутов статического экспорта
        if (urlPath.startsWith("/api/")) {
          res.writeHead(404, { "Content-Type": "application/json; charset=utf-8" });
          res.end(JSON.stringify({ error: "API disabled in static export", path: urlPath }));
          return;
        }

        let safeRel = urlPath.replace(/^\/+/, "");
        if (safeRel === "") safeRel = "index.html";

        let filePath = path.resolve(root, safeRel);

        const rel = path.relative(root, filePath);
        if (rel.startsWith("..") || path.isAbsolute(rel)) {
          res.writeHead(403);
          res.end("Forbidden");
          return;
        }

        const ext = path.extname(filePath).toLowerCase();
        const hasExt = ext !== "";

        // Если это RSC-запрос к маршруту (например /play/?_rsc=...)
        if (isRsc) {
          const candidates = [
            path.join(filePath, "index.txt"),
            `${filePath.replace(/[\/\\]+$/, "")}.txt`,
            path.join(root, `${safeRel.replace(/\/$/, "")}.txt`),
          ];

          for (const candidate of candidates) {
            if (fs.existsSync(candidate) && fs.statSync(candidate).isFile()) {
              filePath = candidate;
              break;
            }
          }

          if (fs.existsSync(filePath) && fs.statSync(filePath).isFile()) {
            res.writeHead(200, {
              "Content-Type": "text/plain; charset=utf-8",
              "Cache-Control": "no-cache",
            });
            fs.createReadStream(filePath).pipe(res);
            return;
          }
        }

        // Если путь — директория, ищем index.html
        if (fs.existsSync(filePath) && fs.statSync(filePath).isDirectory()) {
          const indexInDir = path.join(filePath, "index.html");
          const withHtml = `${filePath}.html`;
          if (fs.existsSync(indexInDir)) {
            filePath = indexInDir;
          } else if (fs.existsSync(withHtml)) {
            filePath = withHtml;
          }
        }

        // Если файл не существует
        if (!fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
          // Если запрошен файл с расширением (.js, .css, .txt, .png и т.д.) — 404, без HTML-заглушки!
          if (hasExt) {
            res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
            res.end(`Not found: ${urlPath}`);
            return;
          }

          // Для клиентских маршрутов без расширения отдаём index.html
          filePath = path.join(root, "index.html");
        }

        const finalExt = path.extname(filePath).toLowerCase();
        res.writeHead(200, {
          "Content-Type": MIME[finalExt] || "application/octet-stream",
          "Cache-Control": "no-cache",
        });
        fs.createReadStream(filePath).pipe(res);
      } catch (err) {
        res.writeHead(500);
        res.end("Server error: " + err.message);
      }
    });

    server.on("error", reject);
    server.listen(0, "127.0.0.1", () => {
      resolve({ server, port: server.address().port });
    });
  });
}

let mainWindow = null;
let staticServer = null;

async function createWindow() {
  const outDir = path.resolve(__dirname, "..", "out");

  if (!fs.existsSync(outDir)) {
    console.error("Папка out не найдена. Сначала выполни: pnpm build");
    app.quit();
    return;
  }

  const { server, port } = await startStaticServer(outDir);
  staticServer = server;

  mainWindow = new BrowserWindow({
    width: 1600,
    height: 900,
    minWidth: 1280,
    minHeight: 720,
    backgroundColor: "#090705",
    autoHideMenuBar: true,
    show: false,
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      devTools: !app.isPackaged,
    },
  });

  Menu.setApplicationMenu(null);

  mainWindow.once("ready-to-show", () => {
    mainWindow.show();
  });

  mainWindow.loadURL(`http://127.0.0.1:${port}/`);

  if (!app.isPackaged) {
    mainWindow.webContents.openDevTools({ mode: "detach" });
  }

  if (app.isPackaged) {
    mainWindow.webContents.on("context-menu", (event) => {
      event.preventDefault();
    });
  }
}

app.whenReady().then(createWindow);

app.on("before-quit", () => {
  if (staticServer) staticServer.close();
});

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") app.quit();
});