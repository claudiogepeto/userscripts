    // feed/06b-feed-db.js
    // Owns: THE IndexedDB schema (db smg-feed, stores followed, timeline, meta, bookmarks) and every read/write to it.
    // Exposes: fdbOpen, dbFollowed*, dbTimeline*, dbMeta*, dbBookmarks*, dbClear*.
    // Depends on: window.indexedDB only.
// =========================================================
    // FEED DB (IndexedDB) — v5 moderno, relacional e anti-rate-limit.
    // Stores:
    //   - followed: keyPath 'path' (PK), indices: updated_at, created_at, author, thread_name
    //   - timeline: keyPath 'post_id' (PK), indices: thread_path, created_at
    //   - meta: keyPath 'key'
    //   - bookmarks: keyPath 'postId'
    // =========================================================
    const FDB_NAME = 'smg-feed';
    const FDB_VERSION = 9;
    let fdbPromise = null;

    function fdbOpen() {
        if (fdbPromise) return fdbPromise;
        fdbPromise = new Promise((resolve, reject) => {
            if (typeof indexedDB === 'undefined') {
                fdbPromise = null;
                reject(new Error('no-indexeddb'));
                return;
            }
            let settled = false;
            const timer = setTimeout(() => {
                if (settled) return;
                settled = true;
                fdbPromise = null;
                reject(new Error('fdb-open-timeout'));
            }, 3500);

            const cleanup = () => {
                clearTimeout(timer);
                settled = true;
            };

            const req = indexedDB.open(FDB_NAME, FDB_VERSION);
            req.onblocked = () => {
                console.warn('[smg-feed] IndexedDB open blocked por conexão anterior');
            };
            req.onupgradeneeded = (e) => {
                const db = req.result;
                ['threads', 'posts'].forEach(oldStore => {
                    if (db.objectStoreNames.contains(oldStore)) {
                        try { db.deleteObjectStore(oldStore); } catch (err) {}
                    }
                });
                // Store followed
                if (!db.objectStoreNames.contains('followed')) {
                    const s = db.createObjectStore('followed', { keyPath: 'path' });
                    s.createIndex('updated_at', 'updated_at');
                    s.createIndex('created_at', 'created_at');
                    s.createIndex('author', 'author');
                    s.createIndex('thread_name', 'thread_name');
                }
                // Store timeline
                if (!db.objectStoreNames.contains('timeline')) {
                    const s = db.createObjectStore('timeline', { keyPath: 'post_id' });
                    s.createIndex('thread_path', 'thread_path');
                    s.createIndex('created_at', 'created_at');
                }
                // Store meta
                if (!db.objectStoreNames.contains('meta')) {
                    db.createObjectStore('meta', { keyPath: 'key' });
                }
                // Store bookmarks
                if (!db.objectStoreNames.contains('bookmarks')) {
                    db.createObjectStore('bookmarks', { keyPath: 'postId' });
                }
                if (!db.objectStoreNames.contains('watchedRows')) {
                    const s = db.createObjectStore('watchedRows', { keyPath: 'key' });
                    s.createIndex('site', 'site');
                    s.createIndex('latest_post_id', 'latest_post_id');
                }
                // v8: posts em cache passam a ter UM formato (snake_case) → descarta só o cache de posts.
                // A lista de seguidos e os salvos ficam intactos; só as marcas de sync (saved_pages/last_sync_at)
                // zeram, senão o sync acharia as páginas já baixadas e o feed não se reconstruiria.
                const oldVersion = e.oldVersion || 0;
                const upTx = req.transaction;
                if (oldVersion > 0 && oldVersion < 8 && upTx) {
                    upTx.objectStore('timeline').clear();
                    const cur = upTx.objectStore('followed').openCursor();
                    cur.onsuccess = () => {
                        const c = cur.result;
                        if (!c) return;
                        const rec = c.value;
                        rec.saved_pages = [];
                        rec.last_sync_at = 0;
                        c.update(rec);
                        c.continue();
                    };
                }
            };
            req.onsuccess = () => {
                if (settled) return;
                cleanup();
                const db = req.result;
                db.onversionchange = () => {
                    try { db.close(); } catch (e) {}
                    fdbPromise = null;
                };
                resolve(db);
            };
            req.onerror = () => {
                if (settled) return;
                cleanup();
                fdbPromise = null;
                if (req.error && req.error.name === 'VersionError') {
                    try { indexedDB.deleteDatabase(FDB_NAME); } catch (e) {}
                }
                reject(req.error);
            };
        }).catch(err => {
            fdbPromise = null;
            throw err;
        });
        return fdbPromise;
    }

    function fdbReq(r) { return new Promise((res, rej) => { r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); }); }
    function fdbStore(name, mode) { return fdbOpen().then(db => db.transaction(name, mode).objectStore(name)); }

    // =========================================================
    // FOLLOWED STORE FUNCTIONS
    // =========================================================
    function dbFollowedGet(path) {
        if (!path) return Promise.resolve(null);
        return fdbStore('followed', 'readonly').then(st => fdbReq(st.get(path))).catch(() => null);
    }

    function dbFollowedGetAll() {
        return fdbOpen().then(db => new Promise((resolve, reject) => {
            const out = [];
            const tx = db.transaction('followed', 'readonly');
            const cur = tx.objectStore('followed').openCursor();
            cur.onsuccess = () => {
                const c = cur.result;
                if (!c) { resolve(out); return; }
                out.push(c.value);
                c.continue();
            };
            cur.onerror = () => reject(cur.error);
        })).catch(() => []);
    }

    function dbFollowedUpsert(item) {
        if (!item || !item.path) return Promise.resolve();
        return fdbStore('followed', 'readwrite').then(st => fdbReq(st.put(item))).catch(() => {});
    }

    function dbFollowedBulkUpsert(items) {
        if (!items || !items.length) return Promise.resolve(0);
        return fdbOpen().then(db => new Promise((resolve, reject) => {
            const tx = db.transaction('followed', 'readwrite');
            const st = tx.objectStore('followed');
            items.forEach(it => { if (it && it.path) st.put(it); });
            tx.oncomplete = () => resolve(items.length);
            tx.onerror = () => reject(tx.error);
        })).catch(() => 0);
    }

    function dbFollowedDelete(path) {
        if (!path) return Promise.resolve();
        return fdbOpen().then(db => new Promise(resolve => {
            const tx = db.transaction(['followed', 'timeline'], 'readwrite');
            tx.objectStore('followed').delete(path);
            const cur = tx.objectStore('timeline').index('thread_path').openCursor(IDBKeyRange.only(path));
            cur.onsuccess = () => {
                const c = cur.result;
                if (!c) return;
                c.delete();
                c.continue();
            };
            tx.oncomplete = () => resolve();
            tx.onerror = () => resolve();
        })).catch(() => {});
    }

    function dbFollowedMarkAllSeen() {
        return fdbOpen().then(db => new Promise((resolve, reject) => {
            const tx = db.transaction('followed', 'readwrite');
            const st = tx.objectStore('followed');
            const cur = st.openCursor();
            cur.onsuccess = () => {
                const c = cur.result;
                if (!c) return;
                const rec = c.value;
                if (rec) {
                    rec.unread = false;
                    c.update(rec);
                }
                c.continue();
            };
            tx.oncomplete = () => resolve();
            tx.onerror = () => reject(tx.error);
        })).catch(() => {});
    }

    // =========================================================
    // TIMELINE STORE FUNCTIONS
    // =========================================================
    function dbTimelineGetRecent(limit, beforeTs, afterTs, seen) {
        return fdbOpen().then(db => new Promise((resolve, reject) => {
            const out = [];
            const idx = db.transaction('timeline', 'readonly').objectStore('timeline').index('created_at');
            const hasBefore = beforeTs != null && beforeTs > 0;
            const hasAfter = afterTs != null && afterTs > 0;
            const range = hasBefore && hasAfter ? IDBKeyRange.bound(afterTs, beforeTs, true, false)
                : hasBefore ? IDBKeyRange.upperBound(beforeTs)
                : hasAfter ? IDBKeyRange.lowerBound(afterTs, true)
                : null;
            const cur = idx.openCursor(range, 'prev');
            cur.onsuccess = () => {
                const c = cur.result;
                if (!c || (limit && out.length >= limit)) { resolve(out); return; }
                const val = c.value;
                if (!(seen && seen.has(val.post_id))) out.push(val);
                c.continue();
            };
            cur.onerror = () => reject(cur.error);
        })).catch(() => []);
    }

    function dbTimelineGetByPostIds(postIds) {
        const ids = Array.from(new Set((postIds || []).map(id => String(id || '')).filter(id => /^\d+$/.test(id))));
        if (!ids.length) return Promise.resolve([]);
        return fdbOpen().then(db => new Promise((resolve, reject) => {
            const tx = db.transaction('timeline', 'readonly');
            const store = tx.objectStore('timeline');
            const rows = [];
            const keys = ids.flatMap(id => [id, Number(id)]);
            keys.forEach(key => {
                const req = store.get(key);
                req.onsuccess = () => { if (req.result) rows.push(req.result); };
            });
            tx.oncomplete = () => resolve(rows);
            tx.onerror = () => reject(tx.error);
            tx.onabort = () => reject(tx.error || new Error('timeline-read-aborted'));
        })).catch(() => []);
    }

    function dbTimelinePutPosts(posts) {
        if (!posts || !posts.length) return Promise.resolve(0);
        return fdbOpen().then(db => new Promise((resolve, reject) => {
            const tx = db.transaction('timeline', 'readwrite');
            const st = tx.objectStore('timeline');
            posts.forEach(p => { if (p && p.post_id) st.put(p); });
            tx.oncomplete = () => resolve(posts.length);
            tx.onerror = () => reject(tx.error);
        })).catch(() => 0);
    }

    function dbTimelineCount() {
        return fdbStore('timeline', 'readonly').then(st => fdbReq(st.count())).catch(() => 0);
    }

    // Complete /watched snapshots are isolated by forum host and generation. The active
    // generation changes only after every native page has been read and stored.
    function dbWatchedRowsGetAll(site, generation) {
        return fdbOpen().then(db => new Promise((resolve, reject) => {
            const tx = db.transaction('watchedRows', 'readonly');
            const req = tx.objectStore('watchedRows').index('site').getAll(site);
            req.onsuccess = () => resolve((req.result || []).filter(row => !generation || row.generation === generation));
            req.onerror = () => reject(req.error);
        }));
    }

    function dbWatchedRowsPutBatch(rows) {
        if (!rows || !rows.length) return Promise.resolve(0);
        return fdbOpen().then(db => new Promise((resolve, reject) => {
            const tx = db.transaction('watchedRows', 'readwrite');
            const store = tx.objectStore('watchedRows');
            rows.forEach(row => { if (row && row.key) store.put(row); });
            tx.oncomplete = () => resolve(rows.length);
            tx.onerror = () => reject(tx.error);
            tx.onabort = () => reject(tx.error || new Error('watched-rows-write-aborted'));
        }));
    }

    function dbWatchedRowsGetByLatestPosts(site, generation, postIds) {
        const ids = Array.from(new Set((postIds || []).map(String).filter(id => /^\d+$/.test(id))));
        if (!ids.length) return Promise.resolve([]);
        const indexedLookup = fdbOpen().then(db => new Promise((resolve, reject) => {
            const tx = db.transaction('watchedRows', 'readonly');
            const index = tx.objectStore('watchedRows').index('latest_post_id');
            const rows = [];
            ids.forEach(id => {
                const req = index.getAll(id);
                req.onsuccess = () => (req.result || []).forEach(row => {
                    if (row.site === site && row.generation === generation) rows.push(row);
                });
            });
            tx.oncomplete = () => resolve(rows);
            tx.onerror = () => reject(tx.error);
            tx.onabort = () => reject(tx.error || new Error('watched-row-read-aborted'));
        })).catch(() => []);
        return indexedLookup.then(rows => {
            if (rows.length) return rows;
            // Older IndexedDB implementations or a stale store upgrade may lack a usable index;
            // keep the exact ID join by scanning only the active complete snapshot on that miss.
            const wanted = new Set(ids);
            return dbWatchedRowsGetAll(site, generation).then(all => all.filter(row => wanted.has(String(row.latest_post_id || ''))));
        }).catch(() => []);
    }

    function dbWatchedRowsKeepGeneration(site, generation) {
        return fdbOpen().then(db => new Promise((resolve, reject) => {
            const tx = db.transaction('watchedRows', 'readwrite');
            const cursor = tx.objectStore('watchedRows').index('site').openCursor(IDBKeyRange.only(site));
            cursor.onsuccess = () => {
                const row = cursor.result;
                if (!row) return;
                if (row.value.generation !== generation) row.delete();
                row.continue();
            };
            tx.oncomplete = () => resolve();
            tx.onerror = () => reject(tx.error);
            tx.onabort = () => reject(tx.error || new Error('watched-rows-cleanup-aborted'));
        })).catch(() => {});
    }

    function dbTimelinePrune(cutoff) {
        if (!cutoff) return Promise.resolve();
        return fdbOpen().then(db => new Promise(resolve => {
            const tx = db.transaction('timeline', 'readwrite');
            const cur = tx.objectStore('timeline').index('created_at').openCursor(IDBKeyRange.upperBound(cutoff, true));
            cur.onsuccess = () => {
                const c = cur.result;
                if (!c) return;
                c.delete();
                c.continue();
            };
            tx.oncomplete = () => resolve();
            tx.onerror = () => resolve();
        })).catch(() => {});
    }

    // =========================================================
    // META STORE FUNCTIONS
    // =========================================================
    function dbMetaGet(key) {
        return fdbStore('meta', 'readonly').then(st => fdbReq(st.get(key))).then(r => r ? r.val : undefined).catch(() => undefined);
    }

    function dbMetaSet(key, val) {
        return fdbStore('meta', 'readwrite').then(st => fdbReq(st.put({ key: key, val: val }))).catch(() => {});
    }

    // =========================================================
    // BOOKMARKS STORE FUNCTIONS
    // =========================================================
    function dbBookmarksGet() {
        return fdbOpen().then(db => new Promise((res, rej) => {
            const out = [];
            const cur = db.transaction('bookmarks', 'readonly').objectStore('bookmarks').openCursor();
            cur.onsuccess = () => { const c = cur.result; if (!c) { res(out); return; } out.push(c.value); c.continue(); };
            cur.onerror = () => rej(cur.error);
        })).catch(() => []);
    }

    function dbBookmarksPut(rec) {
        return fdbStore('bookmarks', 'readwrite').then(st => fdbReq(st.put(rec))).catch(() => {});
    }

    function dbBookmarksDelete(postId) {
        return fdbStore('bookmarks', 'readwrite').then(st => fdbReq(st.delete(String(postId)))).catch(() => {});
    }

    // =========================================================
    // RESET & VERSION HEAL
    // =========================================================
    function dbClearTimeline() {
        return fdbOpen().then(db => new Promise((resolve, reject) => {
            const tx = db.transaction(['timeline', 'meta', 'followed'], 'readwrite');
            tx.objectStore('timeline').clear();
            tx.objectStore('meta').delete('lastSync');
            const folStore = tx.objectStore('followed');
            const req = folStore.openCursor();
            req.onsuccess = () => {
                const cur = req.result;
                if (cur) {
                    const item = cur.value;
                    item.saved_pages = [];
                    cur.update(item);
                    cur.continue();
                }
            };
            tx.oncomplete = () => resolve();
            tx.onerror = () => reject(tx.error);
        }));
    }

    function dbClearFollowed() {
        return fdbOpen().then(db => new Promise((resolve, reject) => {
            const tx = db.transaction(['followed', 'meta', 'watchedRows'], 'readwrite');
            tx.objectStore('followed').clear();
            tx.objectStore('watchedRows').clear();
            tx.objectStore('meta').delete('lastFollowedFullSync');
            const meta = tx.objectStore('meta');
            const cur = meta.openCursor();
            cur.onsuccess = () => {
                const c = cur.result;
                if (!c) return;
                if (String(c.value.key).startsWith('watched-index:')) c.delete();
                c.continue();
            };
            tx.oncomplete = () => resolve();
            tx.onerror = () => reject(tx.error);
        }));
    }

    function dbClearAllData() {
        return fdbOpen().then(db => new Promise(resolve => {
            const tx = db.transaction(['timeline', 'followed', 'meta', 'watchedRows'], 'readwrite');
            tx.objectStore('timeline').clear();
            tx.objectStore('watchedRows').clear();
            const fStore = tx.objectStore('followed');
            const cur = fStore.openCursor();
            cur.onsuccess = () => {
                const c = cur.result;
                if (c) {
                    const rec = c.value;
                    rec.saved_pages = [];
                    rec.last_sync_at = 0;
                    c.update(rec);
                    c.continue();
                }
            };
            const meta = tx.objectStore('meta');
            ['lastSync', 'lastDeepSync', 'backfillDone', 'lastTimelineRunTs'].forEach(k => meta.delete(k));
            const curMeta = meta.openCursor();
            curMeta.onsuccess = () => {
                const c = curMeta.result;
                if (!c) return;
                if (String(c.value.key).startsWith('watched-index:')) c.delete();
                c.continue();
            };
            tx.oncomplete = () => resolve();
            tx.onerror = () => resolve();
        })).catch(() => {});
    }

    function fdbEnsureVersion(version) {
        return dbMetaGet('dataVersion').then(v => {
            if (v === version) return false;
            return dbClearAllData().then(() => dbMetaSet('dataVersion', version)).then(() => true);
        }).catch(() => false);
    }

    function fdbResetSyncMarks() {
        return fdbOpen().then(db => new Promise(resolve => {
            const tx = db.transaction(['followed', 'meta'], 'readwrite');
            const fStore = tx.objectStore('followed');
            const cur = fStore.openCursor();
            cur.onsuccess = () => {
                const c = cur.result;
                if (c) {
                    const rec = c.value;
                    rec.saved_pages = [];
                    rec.last_sync_at = 0;
                    c.update(rec);
                    c.continue();
                }
            };
            ['lastSync', 'lastDeepSync', 'lastFollowedFullSync', 'backfillDone', 'lastTimelineRunTs'].forEach(k => tx.objectStore('meta').delete(k));
            tx.oncomplete = () => resolve();
            tx.onerror = () => resolve();
        })).catch(() => {});
    }

    function fdbEnsureSyncVersion(version) {
        return dbMetaGet('syncVersion').then(v => {
            if (v === version) return false;
            return dbClearTimeline().then(() => fdbResetSyncMarks()).then(() => dbMetaSet('syncVersion', version)).then(() => true);
        }).catch(() => false);
    }
