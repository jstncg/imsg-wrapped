import AppKit
import Contacts
import SQLite3
import WebKit

// Test hooks. They exist only in builds made with WRAPPED_TEST=1: the app has Full Disk Access, so the copy people
// install must not run a script or write its screens to a folder because a variable is set.
#if WRAPPED_TEST
    /// WRAPPED_E2E_JS=<script> WRAPPED_E2E_OUT=<dir>: run the script in the page of a hidden window, write what it returns
    /// to <dir>/report.json and quit. In the script, `save(name, dataURL)` writes a file, `snap(name)` photographs the
    /// page, `dark(bool)` sets the appearance, `menu()` lists the story commands on offer, `sql(year)` counts with SQL and
    /// `access()` says what the app would have opened and asked. `unlock()` is a yes in System Settings: the made-up folder
    /// opens.
    /// WRAPPED_E2E_MACOS is the version of macOS to act as. To measure the speed by hand: `cost()` says what each process
    /// of the app has used so far, and `zoom(k)` makes the page as large as a window k times the usual one.
    @MainActor
    enum Tests {
        nonisolated static let env = ProcessInfo.processInfo.environment
        nonisolated static let on = env["WRAPPED_E2E_OUT"] != nil
        nonisolated static let visible = env["WRAPPED_E2E_VISIBLE"] == "1"  // to time real frames; still takes no focus
        nonisolated static let macOS = env["WRAPPED_E2E_MACOS"]
        nonisolated static let photos = env["WRAPPED_E2E_PHOTOS"]  // what Photos would say: locked, or yes
        // where files go that would leave the app: instead of the Downloads folder and the share menu
        nonisolated static let downloads = env["WRAPPED_E2E_OUT"].map { URL(fileURLWithPath: $0) }
        // a made-up ~/Library, for the file with the photo of the Apple Account
        nonisolated static let library = env["WRAPPED_E2E_LIBRARY"].map { URL(fileURLWithPath: $0) }
        private static var running = false

        /// Where the made-up chats and contacts of a test lie. A test build does not know the real place: without a path it
        /// ends, also when the path leads to the real one.
        /// Else one wrong word in a script, and a test reads somebody's texts.
        nonisolated static func madeUp(_ name: String) -> String {
            let path =
                env[name].flatMap { $0.isEmpty ? nil : $0 }.map {
                    URL(fileURLWithPath: $0).standardizedFileURL.resolvingSymlinksInPath().path
                } ?? ""
            guard !path.isEmpty,
                !["Library/Messages", "Library/Application Support/AddressBook"].contains(where: {
                    path.lowercased().hasPrefix(ChatDB.home.appendingPathComponent($0).path.lowercased())
                })
            else {
                FileHandle.standardError.write(Data("The test build ends: \(name) does not lead to made-up chats.\n".utf8))
                exit(64)
            }
            return env[name]!
        }

        /// The cards in a made-up .vcf file, for a reader who says yes about Contacts. Without one the answer is no. A test
        /// never asks macOS.
        nonisolated static let cards = env["WRAPPED_E2E_CARDS"].flatMap {
            try? CNContactVCardSerialization.contacts(with: Data(contentsOf: URL(fileURLWithPath: $0)))
        }
        nonisolated(unsafe) static var questions = 0
        nonisolated static func allowContacts() -> Bool {
            questions += 1
            return cards != nil
        }

        /// WRAPPED_E2E_STOPS: how often the database stops in the middle of the texts, as it can on a busy Mac.
        nonisolated(unsafe) private static var breaks = Int(env["WRAPPED_E2E_STOPS"] ?? "") ?? 0, rows = 0
        nonisolated static func stops() -> Bool {
            rows += 1
            guard breaks > 0, rows % 40_000 == 0 else { return false }
            breaks -= 1
            return true
        }

        /// A test never shows the open panel. On a real Mac its button makes macOS open the folder; here the lock on a
        /// made-up folder comes off. WRAPPED_E2E_PICK=useless: it is picked and stays shut. cancel: the panel is closed.
        private static var panel: [String: Any] = [:]
        static func pick(_ p: NSOpenPanel, _ app: AppDelegate) -> Bool {
            let folder = Access.folder
            let inside = folder.appendingPathComponent("Attachments")
            let other = folder.deletingLastPathComponent().appendingPathComponent("Other")
            func can(_ url: URL) -> Bool { app.panel(p, shouldEnable: url) && (try? app.panel(p, validate: url)) != nil }
            panel = [
                "at": p.directoryURL?.lastPathComponent ?? "", "button": p.prompt ?? "", "says": p.message ?? "",
                "folders": p.canChooseDirectories && !p.canChooseFiles && !p.allowsMultipleSelection, "folder": can(folder),
                "inside": can(inside), "other": can(other),
            ]
            if env["WRAPPED_E2E_PICK"] == nil { chmod(folder.path, 0o755) }
            return env["WRAPPED_E2E_PICK"] != "cancel"
        }

        final class Bridge: NSObject, WKScriptMessageHandlerWithReply {
            weak var web: WKWebView?
            init(_ web: WKWebView) { self.web = web }
            func userContentController(
                _ c: WKUserContentController, didReceive message: WKScriptMessage,
                replyHandler: @escaping @MainActor @Sendable (Any?, String?) -> Void
            ) {
                let body = message.body as? [String: Any] ?? [:]
                let out = URL(fileURLWithPath: Tests.env["WRAPPED_E2E_OUT"]!)
                if let name = body["save"] as? String, let text = body["data"] as? String {
                    try? FileManager.default.createDirectory(at: out, withIntermediateDirectories: true)
                    try? Data(base64Encoded: String(text.split(separator: ",").last ?? ""))?.write(
                        to: out.appendingPathComponent(name))
                    return replyHandler(true, nil)
                }
                if let year = body["sql"] as? Int { return replyHandler(sqlCounts(year: year), nil) }
                if let folders = body["place"] as? [String], let app = body["app"] as? String {
                    return replyHandler(
                        Place.put(URL(fileURLWithPath: app), into: folders.map { URL(fileURLWithPath: $0) })?.path ?? "", nil)
                }  // made-up folders
                if body["unlock"] != nil { return replyHandler(chmod(Access.folder.path, 0o755) == 0, nil) }
                if body["access"] != nil {
                    return replyHandler(
                        ["settings": Access.settings, "questions": Tests.questions, "panel": Tests.panel, "stops": Tests.breaks],
                        nil)
                }
                if body["alone"] != nil {
                    return replyHandler(Int(Bundle.main.executablePath.flatMap { Seal.run($0, ["--alone"]) } ?? -1), nil)
                }
                if let path = body["opens"] as? String {
                    return replyHandler((try? ChatDB.open(path)).map { sqlite3_close($0) } != nil, nil)
                }
                if body["told"] != nil {
                    return replyHandler(
                        [
                            NSHomeDirectory(), "\(ProcessInfo.processInfo.environment.count)",
                            UserDefaults.standard.string(forKey: "word") ?? "",
                        ], nil)
                }  // what reached the app from whoever started it
                if body["cost"] != nil { return replyHandler(Tests.cost(), nil) }
                if let k = body["zoom"] as? Double, let web {
                    web.autoresizingMask = []
                    web.frame.size = NSSize(width: 402 * k, height: 874 * k)
                    return replyHandler(true, nil)
                }
                if body["menu"] != nil {  // the menu items a reader could choose right now
                    let menus = (NSApp.mainMenu?.items ?? []).compactMap(\.submenu)
                    menus.forEach { $0.update() }
                    return replyHandler(
                        menus.flatMap(\.items).filter { $0.isEnabled && $0.representedObject != nil }.map(\.title), nil)
                }
                if let dark = body["dark"] as? Bool {
                    web?.window?.appearance = NSAppearance(named: dark ? .darkAqua : .aqua)
                    return replyHandler(true, nil)
                }
                if let name = body["snap"] as? String, let web {
                    let config = WKSnapshotConfiguration()
                    // 3 pixels per point
                    config.snapshotWidth = NSNumber(value: 1206 / Double(web.window?.backingScaleFactor ?? 2))
                    web.takeSnapshot(with: config) { image, error in
                        let png = image?.tiffRepresentation.flatMap(NSBitmapImageRep.init(data:))?.representation(
                            using: .png, properties: [:])
                        try? png?.write(to: out.appendingPathComponent(name))
                        replyHandler(png != nil, error?.localizedDescription)
                    }
                    return
                }
                replyHandler(nil, "unknown")
            }
        }

        /// This process and the two that WebKit runs for it: the page and what draws it.
        private static weak var page: WKWebView?
        static func family() -> [(name: String, pid: pid_t)] {
            [("app", getpid())]
                + [("page", "_webProcessIdentifier"), ("draws", "_gpuProcessIdentifier")].compactMap { name, key in
                    ((page?.value(forKey: key) as? NSNumber)?.int32Value).flatMap { $0 > 0 ? (name, $0) : nil }
                }
        }
        static func cost() -> [String: [String: Double]] {
            var base = mach_timebase_info()
            mach_timebase_info(&base)
            let ms = Double(base.numer) / Double(base.denom) / 1e6
            var out: [String: [String: Double]] = [:]
            for (who, pid) in family() {
                var u = rusage_info_v6()
                let ok = withUnsafeMutablePointer(to: &u) {
                    $0.withMemoryRebound(to: rusage_info_t?.self, capacity: 1) { proc_pid_rusage(pid, RUSAGE_INFO_V6, $0) }
                }
                guard ok == 0 else { continue }
                out["\(who) \(pid)"] = [
                    "cpu": Double(u.ri_user_time + u.ri_system_time) * ms,
                    "fast": Double(u.ri_user_ptime + u.ri_system_ptime) * ms, "inst": Double(u.ri_instructions) / 1e6,
                    "mj": Double(u.ri_energy_nj) / 1e6,
                    "mb": Double(u.ri_phys_footprint) / 1_048_576, "peak": Double(u.ri_lifetime_max_phys_footprint) / 1_048_576,
                    "wakes": Double(u.ri_pkg_idle_wkups + u.ri_interrupt_wkups),
                ]
            }
            return out
        }

        /// "--alone": does macOS hold this process responsible for itself, and not the one that started it (Seal.run)?
        nonisolated static func answer() {
            guard CommandLine.arguments.contains("--alone") else { return }
            typealias Who = @convention(c) (pid_t) -> pid_t
            let who = dlsym(UnsafeMutableRawPointer(bitPattern: -2), "responsibility_get_pid_responsible_for_pid").map {
                unsafeBitCast($0, to: Who.self)
            }
            exit(who?(getpid()) == getpid() ? 0 : 1)
        }

        /// WRAPPED_E2E_FIRST is a script that runs before the first line of the page. WRAPPED_E2E_LOADS: the test begins
        /// when the page has loaded so many times.
        private static var loads = Int(env["WRAPPED_E2E_LOADS"] ?? "") ?? 1
        static func before(_ told: WKUserContentController) {
            guard on else { return }
            // The same on a Mac with Reduce Motion, which GitHub's Macs have: the scenes that need it switch it on in the page.
            let moves =
                "{ const real = matchMedia.bind(window); window.matchMedia = (q) => (/prefers-reduced-motion/.test(q) ? { matches: false, media: q, addEventListener() {}, removeEventListener() {} } : real(q)); }"
            told.addUserScript(WKUserScript(source: moves, injectionTime: .atDocumentStart, forMainFrameOnly: true))
            // WRAPPED_E2E_MEMORY: some of GitHub's virtual Macs cannot draw a canvas the usual way, whatever app it is
            // (e2e/can-draw.swift). There each one is drawn in plain memory.
            if env["WRAPPED_E2E_MEMORY"] != nil {
                let memory =
                    "{ const real = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (kind, how) { return real.call(this, kind, { ...how, willReadFrequently: true }); }; }"
                told.addUserScript(WKUserScript(source: memory, injectionTime: .atDocumentStart, forMainFrameOnly: true))
            }
            guard let first = env["WRAPPED_E2E_FIRST"].flatMap({ try? String(contentsOfFile: $0, encoding: .utf8) }) else {
                return
            }
            told.addUserScript(WKUserScript(source: first, injectionTime: .atDocumentStart, forMainFrameOnly: true))
        }

        static func start(_ web: WKWebView) {
            loads -= 1
            guard on, !running, loads <= 0 else { return }
            running = true
            page = web
            let out = URL(fileURLWithPath: env["WRAPPED_E2E_OUT"]!)
            try? FileManager.default.createDirectory(at: out, withIntermediateDirectories: true)
            web.configuration.userContentController.addScriptMessageHandler(Bridge(web), contentWorld: .page, name: "test")
            let tools = """
                const post = (m) => window.webkit.messageHandlers.test.postMessage(m);
                const snap = async (snap) => { // a hidden window holds CSS animations at their first frame
                  for (const a of document.getAnimations()) { try { a.finish(); } catch {} }
                  await new Promise((r) => setTimeout(r, 120));
                  return post({ snap });
                };
                const cost = () => post({ cost: true }), zoom = (zoom) => post({ zoom });
                const dark = (dark) => post({ dark }), menu = () => post({ menu: true }), access = () => post({ access: true }), unlock = () => post({ unlock: true });
                const save = (save, data) => post({ save, data }), sql = (sql) => post({ sql }), sleep = (ms) => new Promise((r) => setTimeout(r, ms));
                const until = async (test, ms = 30000) => { const t0 = performance.now(); while (!(await test())) { if (performance.now() - t0 > ms) throw new Error("timeout: " + test); await sleep(40); } return performance.now() - t0; };
                await until(() => window.__wrapped?.state !== undefined && document.readyState === "complete");
                const blobURL = (blob) => new Promise((r) => { const f = new FileReader(); f.onload = () => r(f.result); f.readAsDataURL(blob); });
                """
            Task {
                var report: [String: Any] = ["started": Date().timeIntervalSince1970]
                do {
                    let script = try String(contentsOfFile: env["WRAPPED_E2E_JS"] ?? "", encoding: .utf8)
                    report["result"] = try await web.callAsyncJavaScript(tools + script, contentWorld: .page)
                } catch { report["error"] = "\(error)" }
                try? json(report).write(to: out.appendingPathComponent("report.json"))
                NSApp.terminate(nil)
            }
        }
    }

    /// Real messages (no reactions or group events) in `year`, local time, counted by SQL alone.
    func sqlCounts(year: Int) -> [String: Int] {
        guard let db = try? ChatDB.open(ChatDB.messagesPath) else { return [:] }
        defer { sqlite3_close(db) }
        let sql = """
            select count(*), coalesce(sum(m.is_from_me), 0) from message m join chat_message_join j on j.message_id = m.ROWID
            where coalesce(m.associated_message_type,0) = 0 and coalesce(m.item_type,0) = 0
            and (trim(coalesce(m.text,'')) <> '' or m.attributedBody is not null or m.cache_has_attachments > 0)
            and strftime('%Y', 978307200 + (case when m.date > 1000000000000 then m.date / 1000000000 else m.date end), 'unixepoch', 'localtime') = ?
            """
        var st: OpaquePointer?
        guard sqlite3_prepare_v2(db, sql, -1, &st, nil) == SQLITE_OK else { return [:] }
        defer { sqlite3_finalize(st) }
        sqlite3_bind_text(st, 1, String(year), -1, unsafeBitCast(-1, to: sqlite3_destructor_type.self))
        guard sqlite3_step(st) == SQLITE_ROW else { return [:] }
        return ["total": Int(sqlite3_column_int64(st, 0)), "sent": Int(sqlite3_column_int64(st, 1))]
    }
#else
    enum Tests {
        static let on = false, visible = false, macOS: String? = nil, photos: String? = nil, downloads: URL? = nil,
            library: URL? = nil, cards: [CNContact]? = nil
        static func allowContacts() -> Bool { false }
        static func stops() -> Bool { false }
        @MainActor static func pick(_ p: NSOpenPanel, _ app: AppDelegate) -> Bool { false }
        static func answer() {}
        @MainActor static func before(_ told: WKUserContentController) {}
        @MainActor static func start(_ web: WKWebView) {}
    }
#endif
