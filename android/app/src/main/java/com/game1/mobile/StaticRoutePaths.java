package com.game1.mobile;

/** Пути статического экспорта Next.js для маршрутов без расширения. */
final class StaticRoutePaths {

    private StaticRoutePaths() {}

    /**
     * Возвращает путь к index.html маршрута для пути без расширения и null для
     * корня, файлов с расширением и пустых путей.
     */
    static String documentAssetPath(String path) {
        if (path == null || path.isEmpty() || path.equals("/")) return null;
        int lastSlash = path.lastIndexOf('/');
        String lastSegment = path.substring(lastSlash + 1);
        if (lastSegment.indexOf('.') >= 0) return null;
        String base = path.endsWith("/") ? path.substring(0, path.length() - 1) : path;
        if (base.isEmpty()) return null;
        return base + "/index.html";
    }
}
