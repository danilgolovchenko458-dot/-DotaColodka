# Windows: настольная сборка

## Скачать

- [Game1-desktop-1.2-portable.exe](https://github.com/danilgolovchenko458-dot/-DotaColodka/releases/download/desktop-v1.2/Game1-desktop-1.2-portable.exe) — портативная сборка Electron 45.8.2 со статическим экспортом `out/`: 208 276 701 байт, SHA-256 `F26895D241CF20E29F966C3A5BBF654D8FAEA48525748434A327F57124A46BC7`. Запускается без установки и открывает игру в полноэкранном режиме сразу на `/play/`.
- [Game1-desktop-1.2-setup.exe](https://github.com/danilgolovchenko458-dot/-DotaColodka/releases/download/desktop-v1.2/Game1-desktop-1.2-setup.exe) — установщик NSIS: 246 483 648 байт, SHA-256 `CEC894CD6529A76C63370EC36342DFB519A9AF5E0A62DE5400150DFDCAC97006`.
- Страница релиза — [desktop-v1.2](https://github.com/danilgolovchenko458-dot/-DotaColodka/releases/tag/desktop-v1.2). Сборки без подписи кода: SmartScreen может показать предупреждение. Внутренняя версия в `package.json` — 0.1.0, метка релиза — 1.2.

## Как собирается

- `pnpm build` собирает статический экспорт `out/` (`output: "export"`, `trailingSlash: true`).
- `pnpm exe` = `pnpm build && electron-builder --win`: по конфигу `build` из `package.json` (`appId: com.game1.desktop`, `productName: "Game 1"`, `files: electron/**/*, out/**/*, package.json`, цели `portable` и `nsis`, каталог `release/`) получаются `release/Game 1 0.1.0.exe` и `release/Game 1 Setup 0.1.0.exe`. Каталог `release/` не коммитится; в релиз файлы выкладываются под именами `Game1-desktop-<версия>-portable.exe` и `Game1-desktop-<версия>-setup.exe`.
- `electron/main.cjs` поднимает локальный HTTP-сервер над `out/` на `127.0.0.1` (случайный порт), открывает окно без меню и контекстного меню в полноэкранном режиме; `pnpm electron` запускает Electron из исходников.

## Проверка

- `release/win-unpacked/Game 1.exe --remote-debugging-port=9334` открывает `/play/` с заголовком «Game 1»; портативный `Game1-desktop-1.2-portable.exe` распаковывается, запускает приложение и отдаёт страницу «Game 1» по локальному адресу. Публичные ассеты `desktop-v1.2` скачаны и сверены по размеру и SHA-256.
- Внутренний трафик идёт через встроенный статический сервер Electron; сеть и сервер Convex не требуются, потому что партия живёт в памяти вкладки.
