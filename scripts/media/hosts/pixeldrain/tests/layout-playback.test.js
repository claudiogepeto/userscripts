"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");

const hostDir = path.join(__dirname, "..");
const player = fs.readFileSync(path.join(hostDir, "25-player.js"), "utf8");
const styles = fs.readFileSync(path.join(hostDir, "65-styles.js"), "utf8");

test("public videos still use the inline player when the site disables its own player", () => {
    assert.doesNotMatch(player, /if\s*\(f\.allow_video_player\s*===\s*false\)/);
    assert.match(player, /video\.src\s*=\s*OFFICIAL\.file\(encodeURIComponent\(f\.id\)\)/);
});

test("a playback error keeps an accessible status and the official download link", () => {
    assert.match(player, /on\(video,\s*"error"/);
    assert.match(player, /role:\s*"status"/);
    assert.match(player, /officialDownloadLink\(f\)/);
});

test("the video topbar adapts to the available stage width", () => {
    assert.match(styles, /container-type:\s*inline-size/);
    assert.match(styles, /@container\s+pdx-stage\s*\(max-width:\s*640px\)/);
    assert.match(styles, /\.pdx-vrow\s*\{[^}]*display:\s*grid/s);
    assert.match(styles, /\.pdx-vrow-actions[^}]*flex-wrap:\s*wrap/s);
    assert.match(styles, /width:\s*100%\s*!important;\s*max-width:\s*none\s*!important/);
    assert.match(styles, /\.pdx-vrow-top[^}]*flex:\s*1 1 0%/);
    assert.match(styles, /\.pdx-vrow > \.pdx-spacer[^}]*flex:\s*0 1 8px/);
    assert.match(styles, /\.pdx-name[^}]*max-width:\s*min\(55vw, 720px\)/);
    assert.match(styles, /\.pdx-name > span:not\(\.pdx-file-kind-icon\)[^}]*flex:\s*1 1 auto;\s*min-width:\s*0/);
});

test("playlist header, controls, thumbnails, and item text have compact narrow layouts", () => {
    assert.match(styles, /@container\s+pdx-sidebar\s*\(max-width:\s*500px\)/);
    assert.match(styles, /\.pdx-sidebar-count[^}]*white-space:\s*nowrap/s);
    assert.match(styles, /\.pdx-playlist-thumb-wrap[^}]*cqi/s);
    assert.match(styles, /\.pdx-playlist-info[^}]*min-width:\s*0/s);
    const sidebar = fs.readFileSync(path.join(hostDir, "40-sidebar.js"), "utf8");
    assert.match(sidebar, /"aria-label":\s*"Filtrar no álbum"/);
    assert.match(sidebar, /subTitle\.setAttribute\("aria-label"/);
});
