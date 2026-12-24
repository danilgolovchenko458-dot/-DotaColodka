package com.game1.mobile;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertNull;

import org.junit.Test;

public class StaticRoutePathsTest {

    @Test
    public void mapsRoutePathsToStaticExportIndex() {
        assertEquals("/play/index.html", StaticRoutePaths.documentAssetPath("/play/"));
        assertEquals("/play/index.html", StaticRoutePaths.documentAssetPath("/play"));
        assertEquals("/admin/index.html", StaticRoutePaths.documentAssetPath("/admin/"));
        assertEquals("/login/index.html", StaticRoutePaths.documentAssetPath("/login/"));
    }

    @Test
    public void leavesRootAndFilesAlone() {
        assertNull(StaticRoutePaths.documentAssetPath(null));
        assertNull(StaticRoutePaths.documentAssetPath(""));
        assertNull(StaticRoutePaths.documentAssetPath("/"));
        assertNull(StaticRoutePaths.documentAssetPath("/index.html"));
        assertNull(StaticRoutePaths.documentAssetPath("/play/index.html"));
        assertNull(StaticRoutePaths.documentAssetPath("/play/index.txt"));
        assertNull(StaticRoutePaths.documentAssetPath("/heroes/kunkka.jpg"));
        assertNull(StaticRoutePaths.documentAssetPath("/_next/static/chunks/app.js"));
    }
}
