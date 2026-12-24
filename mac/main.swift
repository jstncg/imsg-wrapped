import AppKit
import Contacts
import ImageIO
import OpenDirectory
import Photos
import PhotosUI
import SQLite3
import UniformTypeIdentifiers
import WebKit

// The Mac app: reads a year with Year.swift, and shows the story of the page (index.html and src/).
// Nothing here touches the network.

/// jpeg(_:side:) in People.swift, under a name that Faces does not hide.
private func WrappedJPEG(_ source: CGImageSource, _ side: Int) -> Data? { jpeg(source, side: side) }

/// The photos on the card of the year, from the files Contacts and Messages keep on this Mac. Full Disk Access covers them.
enum Faces {
    static func jpeg(of id: String) -> Data? {
        let data =
            id == "me"
            ? me()
            : People.current().all.first { $0.id == id }.flatMap { person in
                person.photo?()
                    ?? {
                        let shared = People.sharedPhotos()
                        return person.handles.sorted().lazy.compactMap { shared[$0] }.first.flatMap { try? Data(contentsOf: $0) }
                    }()
            }
        guard let data, let source = CGImageSourceCreateWithData(data as CFData, nil) else { return nil }
        return scaled(source)
    }
    private static func scaled(_ source: CGImageSource) -> Data? { WrappedJPEG(source, 640) }
    /// The photo of the Apple Account: System Settings keeps the one that stands at its top as a file, in a folder with its
    /// own name inside a folder of caches. Seen on macOS 26.7 as Containers/com.apple.systempreferences.AppleIDSettings/
    /// Data/Library/Caches/com.apple.systempreferences.AppleIDSettings/AAProfilePicture_<id>.png.
    private static func account() -> Data? {
        guard let library = Tests.on ? Tests.library : FileManager.default.urls(for: .libraryDirectory, in: .userDomainMask).first
        else { return nil }
        let key = URLResourceKey.contentModificationDateKey
        let settings = "com.apple.systempreferences"
        func inside(_ folder: URL) -> [URL] {
            (try? FileManager.default.contentsOfDirectory(at: folder, includingPropertiesForKeys: [key])) ?? []
        }
        func day(_ file: URL) -> Date { (try? file.resourceValues(forKeys: [key]).contentModificationDate) ?? .distantPast }
        // The page of the account runs in a sandbox of its own. With Full Disk Access it may be read, without it macOS
        // would ask, so not before the texts are open.
        let open = !Access.byFolder && (try? ChatDB.open(ChatDB.messagesPath)).map({ sqlite3_close($0) }) != nil
        let boxes =
            open
            ? inside(library.appendingPathComponent("Containers")).filter { $0.lastPathComponent.hasPrefix(settings) }.map {
                $0.appendingPathComponent("Data/Library/Caches")
            } : []
        let caches = ([library.appendingPathComponent("Caches")] + boxes).flatMap {
            [$0] + inside($0).filter { $0.lastPathComponent.hasPrefix(settings) }
        }
        return caches.flatMap(inside).filter { $0.lastPathComponent.hasPrefix("AAProfilePicture_") }.sorted { day($0) > day($1) }
            .lazy.compactMap(Seal.read).first(where: isPhoto)
    }
    /// A picture, and not the one that macOS makes as long as it has no photo: the initials, white on one even gray. System
    /// Settings keeps that in the same place as the photo. In every row nearly all pixels have the tone beside the letters
    /// or are white.
    static func isPhoto(_ data: Data) -> Bool {
        let side = 48
        var px = [UInt8](repeating: 0, count: side * side * 4)
        var odd = 0
        var edges = 0
        var letters = 0
        var all = 0
        guard let source = CGImageSourceCreateWithData(data as CFData, nil),
            let image = CGImageSourceCreateThumbnailAtIndex(
                source, 0,
                [kCGImageSourceCreateThumbnailFromImageAlways: true, kCGImageSourceThumbnailMaxPixelSize: side * 2]
                    as CFDictionary)
        else { return false }
        let drawn = px.withUnsafeMutableBytes { b -> Bool in
            guard
                let c = CGContext(
                    data: b.baseAddress, width: side, height: side, bitsPerComponent: 8, bytesPerRow: side * 4,
                    space: CGColorSpaceCreateDeviceRGB(), bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue)
            else { return false }
            c.draw(image, in: CGRect(x: 0, y: 0, width: side, height: side))
            return true
        }
        guard drawn else { return true }
        for y in 9..<39 {  // inside the circle, from beside the letters at the left to the same place at the right
            func at(_ x: Int) -> [Double] { (0..<3).map { Double(px[(y * side + x) * 4 + $0]) } }
            let tone = at(9)
            guard tone.max()! - tone.min()! < 45, tone.max()! < 225 else { return true }
            for x in 10..<39 {
                let white = zip(at(x), tone).map { ($0 - $1) / (255 - $1) }
                let low = white.min()!
                let high = white.max()!  // how far this pixel is on the way from the gray to white
                all += 1
                if low < -0.05 || high - low > 0.12 {
                    odd += 1
                } else if low > 0.85 {
                    letters += 1
                } else if low > 0.08 {
                    edges += 1
                }
            }
        }
        return odd * 50 > all || edges * 5 > all || letters * 40 < all
    }
    /// The reader: the photo they chose, else the one of their Apple Account, else the one on their own card in Contacts,
    /// else the picture of this Mac account, unless it is one of Apple's own: a dartboard is not a face.
    static func me() -> Data? {
        if let chosen = Own.read(Own.chosen) { return chosen }
        if let photo = account() {
            Own.keep(photo, Own.found)
            return photo
        }
        if let kept = Own.read(Own.found), isPhoto(kept) { return kept }  // macOS has emptied the caches in the meantime
        // Contacts only once the texts are open: before that, looking into its files would make macOS ask about it at the
        // very start.
        if let db = try? ChatDB.open(ChatDB.messagesPath) {
            sqlite3_close(db)
            if let photo = Me.photo(), isPhoto(photo) { return photo }
        }
        guard !Tests.on, let node = try? ODNode(session: ODSession.default(), type: ODNodeType(kODNodeTypeLocalNodes)),
            let user = try? node.record(
                withRecordType: kODRecordTypeUsers, name: NSUserName(),
                attributes: [kODAttributeTypeJPEGPhoto as String, kODAttributeTypePicture as String])
        else { return nil }
        func first(_ key: String) -> Any? { (try? user.values(forAttribute: key))?.first }
        if (first(kODAttributeTypePicture) as? String)?.hasPrefix("/Library/User Pictures/") == true { return nil }
        return (first(kODAttributeTypeJPEGPhoto) as? Data).flatMap { isPhoto($0) ? $0 : nil }
    }
}

/// What the app remembers, in its own folder: the photo of the reader, the one they chose or a copy of the one that was
/// found, and the people they turned off.
enum Own {
    static let chosen = "chosen.jpg", found = "account.png"
    private static let people = "off.json"
    private static let folder: URL? = {
        if Tests.on { return Tests.downloads?.appendingPathComponent("own") }
        let support = ChatDB.home.appendingPathComponent("Library/Application Support")
        // every program can read this one, and it is only for a build without a certificate
        let open = support.appendingPathComponent(Bundle.main.bundleIdentifier ?? "imsg wrapped")
        // an older version kept your photo there. Nothing of it comes along: another program could have put something else
        // in its place
        if !Place.outside { Seal.clear(support.appendingPathComponent(Moved.old).path) }
        guard let shut = Seal.folder else { return open }
        // A build without a certificate kept who is turned off in the open one. Only a list of names comes along: another
        // program could have put anything there.
        let new = shut.appendingPathComponent(people)
        if !FileManager.default.fileExists(atPath: new.path), let old = Seal.read(open.appendingPathComponent(people)),
            let names = try? JSONDecoder().decode([String].self, from: old)
        {
            try? json(names).write(to: new, options: .atomic)
        }
        Seal.clear(open.path)
        return shut
    }()
    /// By name or number, as the page knows them. Not in the storage of the page: every program can read that.
    static var off: [String] {
        get { read(people).flatMap { try? JSONDecoder().decode([String].self, from: $0) } ?? [] }
        set { if newValue != off { keep(json(newValue), people) } }
    }
    static func read(_ name: String) -> Data? { folder.flatMap { Seal.read($0.appendingPathComponent(name)) } }
    static func keep(_ data: Data, _ name: String) {
        guard let folder, data != read(name) else { return }
        try? FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
        try? data.write(to: folder.appendingPathComponent(name), options: .atomic)
    }
}

/// The app had another id before, and for macOS it is another app since then: what somebody allowed the old one stays with
/// the old one. So this one asks once more, and gives the old permission back. Then no older copy of the app can read the
/// texts any more. That works for Full Disk Access. From macOS 27.3 on a folder is picked instead, and macOS keeps that
/// one.
enum Moved {
    static let old = "com.jstncg.wrapped.mac"
    private static let done = "old-permission-is-back"
    /// macOS takes a permission back only as long as it finds the app. So the move into Applications does it before the old
    /// app goes to the Trash, and each start does it for one that came back.
    static func giveBack() {
        if !Tests.on, Seal.run("/usr/bin/tccutil", ["reset", "All", old]) == 0 { Own.keep(Data("yes".utf8), done) }
    }
    /// For the page, once, when the old one was used here: "gone", or "stays" when macOS did not find the old app any more.
    /// The names of the people that were turned off lay in the storage of its page. Every program can write there, so
    /// nobody reads it: it is deleted, and the page tells the reader to turn them off once more.
    static func notice() -> String? {
        guard !Place.outside, let library = Tests.on ? Tests.library : ChatDB.home.appendingPathComponent("Library") else {
            return nil
        }
        giveBack()
        let there = library.appendingPathComponent("WebKit/\(old)").path
        guard FileManager.default.fileExists(atPath: there) else { return nil }
        Seal.clear(there)
        return Tests.on || Own.read(done) != nil ? "gone" : "stays"
    }
}

/// Serves the web UI and one local API on wrapped://app.
final class Files: NSObject, WKURLSchemeHandler {
    /// The page may load what is in the app and nothing else. e2e/serve.mjs takes it from here.
    static let policy =
        "default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self' blob: data:; media-src 'self' blob:; connect-src 'self' blob:; worker-src 'self'; base-uri 'none'; form-action 'none'"
    static let page = URL(string: "wrapped://app/index.html")!
    /// The policy does not cover a call to another browser and a line that a page opens in advance. WebKit has a switch for
    /// each, which is not documented.
    static func hangUp(_ settings: WKPreferences) {
        let list = Selector(("_features"))
        let turn = Selector(("_setEnabled:forFeature:"))
        guard WKPreferences.responds(to: list), settings.responds(to: turn),
            let all = (WKPreferences.self as AnyObject).perform(list)?.takeUnretainedValue() as? [NSObject]
        else { return }
        typealias Turn = @convention(c) (AnyObject, Selector, Bool, AnyObject) -> Void
        let set = unsafeBitCast(settings.method(for: turn), to: Turn.self)
        for f in all
        where ["PeerConnectionEnabled", "WebTransportEnabled", "LinkPreconnect", "LinkDNSPrefetchEnabled"].contains(
            f.value(forKey: "key") as? String)
        { set(settings, turn, false, f) }
    }
    var stopped = Set<ObjectIdentifier>()

    func webView(_ webView: WKWebView, start task: WKURLSchemeTask) {
        guard let url = task.request.url else { return }
        let path = url.path.isEmpty || url.path == "/" ? "/index.html" : url.path
        DispatchQueue.global(qos: .userInitiated).async {
            // a large year must not wait in memory until this thread has a break
            let (body, type) = autoreleasepool { self.respond(path) }
            DispatchQueue.main.async {
                if self.stopped.remove(ObjectIdentifier(task)) != nil { return }
                guard let body else { return task.didFailWithError(NSError(domain: "Wrapped", code: 404)) }
                let response = HTTPURLResponse(
                    url: url, statusCode: 200, httpVersion: "HTTP/1.1",
                    headerFields: [
                        "Content-Type": type, "Content-Length": String(body.count), "Cache-Control": "no-store",
                        "Content-Security-Policy": Files.policy,
                    ])!
                task.didReceive(response)
                task.didReceive(body)
                task.didFinish()
            }
        }
    }

    func webView(_ webView: WKWebView, stop task: WKURLSchemeTask) { stopped.insert(ObjectIdentifier(task)) }

    func respond(_ path: String) -> (Data?, String) {
        if path == "/api/me" { return (json(["name": Tests.on ? "Alex Kim" : NSFullUserName()]), "application/json") }
        // may the texts be read? If not, which way leads there. Quick, because the first line of the thread waits for it.
        if path == "/api/access" {
            if Place.outside { return (json(["way": Place.stuck ? "drag" : "move"]), "application/json") }
            let tried = Access.tried
            if let db = try? ChatDB.open(ChatDB.messagesPath) {
                sqlite3_close(db)
                DispatchQueue.main.async { if Hint.hide(), Access.byFolder { NSApp.activate(ignoringOtherApps: true) } }
                /* System Settings stays in front there, and nobody quits this app */ return (
                    json(["open": true, "named": !Access.byFolder || Names.allowedNow]), "application/json"
                )
            }
            if Access.neverUsed { return (json(["open": true]), "application/json") }  // reading says that it is empty
            Access.reopenIfGranted()
            return (json(["way": !Access.byFolder ? "switch" : tried ? "settings" : "folder"]), "application/json")
        }
        if path == "/api/year" {
            do {
                var named = true
                if Access.byFolder {
                    sqlite3_close(try ChatDB.open(ChatDB.messagesPath))
                    named = Names.read()
                }  // the question about Contacts comes when the texts are open
                return (try readYear(named: named), "application/octet-stream")
            } catch ChatDBError.noAccess {
                return (json(["error": Access.neverUsed ? "empty" : "no-access"]), "application/json")
            } catch { return (json(["error": String(describing: error)]), "application/json") }
        }
        if path.hasPrefix("/api/face/") { return (Faces.jpeg(of: String(path.dropFirst(10))), "image/jpeg") }
        if path == "/icon/photos.png" {  // the icon of Photos, drawn by this Mac
            let icon = NSWorkspace.shared.icon(forFile: "/System/Applications/Photos.app")
            return (
                NSBitmapImageRep(
                    data: {
                        let i = NSImage(size: NSSize(width: 96, height: 96))
                        i.lockFocus()
                        icon.draw(in: NSRect(x: 0, y: 0, width: 96, height: 96))
                        i.unlockFocus()
                        return i.tiffRepresentation ?? Data()
                    }())?.representation(using: .png, properties: [:]), "image/png"
            )
        }
        let end = (path as NSString).pathExtension
        return (
            Seal.page(String(path.dropFirst())),
            end == "js" ? "text/javascript" : UTType(filenameExtension: end)?.preferredMIMEType ?? "application/octet-stream"
        )
    }
}

/// How the reader lets the app read the texts. Up to macOS 27.2 it is one switch, Full Disk Access. From 27.3 a new app has
/// to be added by hand there, and macOS offers one folder instead. So the app asks for that folder itself: what somebody
/// picks in an open panel may be read, also by an app without the sandbox. Measured by others before 27.3, without Full
/// Disk Access: chat.db and its -wal open, Attachments does not (github.com/imbue-ai/datalib/pull/924,
/// github.com/mattt/iMCP/pull/274). On a real 27.3.1 too, also after a restart. If somebody closes the panel twice, System
/// Settings is the second way.
enum Access {
    static let byFolder = {
        let v = ProcessInfo.processInfo.operatingSystemVersion
        return (Tests.macOS ?? "\(v.majorVersion).\(v.minorVersion)").compare("27.3", options: .numeric) != .orderedAscending
    }()
    static let folder = URL(fileURLWithPath: ChatDB.messagesPath).deletingLastPathComponent()
    // the panel had its turn: the folder was picked, or it was closed twice, because nobody knows yet that 27.3 shows this
    // folder there
    static var tried = false

    /// There is no chat.db. From 27.3 that counts only when the folder can be looked into: macOS says "no such file" about
    /// some that it hides.
    static var neverUsed: Bool {
        guard access(ChatDB.messagesPath, F_OK) == -1, errno == ENOENT else { return false }
        return !byFolder || access(folder.path, F_OK) == -1
            || (try? FileManager.default.contentsOfDirectory(atPath: folder.path)) != nil
    }

    /// The list of Full Disk Access. From 27.3 no address leads there any more, and Files & Folders is the page where an
    /// app gets one folder: people report that this address works
    /// (mjtsai.com/blog/2026/11/17/full-disk-access-in-macos-27-3).
    static let settings =
        "x-apple.systempreferences:com.apple.preference.security?Privacy_\(byFolder ? "FilesAndFolders" : "AllFiles")"
    static func openSettings() {
        if let url = URL(string: settings) { NSWorkspace.shared.open(url) }
        Hint.show(
            byFolder
                ? [
                    "click +, pick imsg wrapped, Add", "click +: Library, Messages", "your Mac warns you: Allow",
                    "your password: i never see it",
                ] : ["turn on imsg wrapped", "your password: i never see it", "click Quit & Reopen, then wait"])
    }

    // macOS can keep saying no to an app that was already running when access was given. A fresh copy of this program gets
    // the current answer, so when the copy can read chat.db and this one cannot, the app reopens itself. Since 27.3 macOS
    // only quits it.
    static let probe = "--can-read-messages"
    private static var busy = false

    static func reopenIfGranted() {
        guard !Tests.on, !busy else { return }
        busy = true  // and stays so once access is found, or a slow launch would open two copies
        if let program = Bundle.main.executablePath, Seal.run(program, [probe]) == 0 {
            DispatchQueue.main.async { reopen() }
        } else {
            busy = false
        }
    }

    static func reopen() {
        let c = NSWorkspace.OpenConfiguration()
        c.createsNewApplicationInstance = true
        NSWorkspace.shared.openApplication(at: Bundle.main.bundleURL, configuration: c) { _, error in
            if error == nil { DispatchQueue.main.async { NSApp.terminate(nil) } } else { busy = false }
        }
    }
}

/// The app moves itself to Applications when it was opened in the download window or in Downloads. macOS runs such a copy
/// from a hidden read-only place, and an access that is given to it is lost the next time.
enum Place {
    static let outside: Bool = {
        let p = Bundle.main.bundlePath
        return !Tests.on && (p.hasPrefix("/Volumes/") || p.contains("/AppTranslocation/") || p.contains("/Downloads/"))
    }()
    private static var moving = false
    static var stuck = false  // it could not move: the thread asks the reader to drag it
    static func move() {
        guard !moving else { return }  // a double click is one move
        moving = true
        // An older copy that is open now would stay on the screen beside the new one, and the reader would not know which
        // is which.
        let older = [Bundle.main.bundleIdentifier ?? "", Moved.old].flatMap(NSRunningApplication.runningApplications).filter {
            $0.processIdentifier != getpid()
        }
        older.forEach { $0.terminate() }
        DispatchQueue.global(qos: .userInitiated).async {
            for _ in 0..<30 where older.contains(where: { !$0.isTerminated }) { Thread.sleep(forTimeInterval: 0.1) }
            Moved.giveBack()
            let own = ChatDB.home.appendingPathComponent("Applications")
            guard let to = put(Bundle.main.bundleURL, into: [URL(fileURLWithPath: "/Applications"), own]) else {
                // The reader drags it, and Finder asks for the password or says what is wrong. The download window has the
                // arrow to the folder.
                let from = Bundle.main.bundleURL.deletingLastPathComponent()
                return DispatchQueue.main.async {
                    moving = false
                    stuck = true
                    NSWorkspace.shared.open(from.path.hasPrefix("/Volumes/") ? from : URL(fileURLWithPath: "/Applications"))
                }
            }
            let c = NSWorkspace.OpenConfiguration()
            c.createsNewApplicationInstance = true
            NSWorkspace.shared.openApplication(at: to, configuration: c) { _, error in
                DispatchQueue.main.async { if error == nil { NSApp.terminate(nil) } else { moving = false } }
            }
        }
    }
    /// A copy in the first of these folders that may be written: an account without the rights of an administrator has only
    /// its own. The copy is complete before an older one goes to the Trash. It loses the mark of a download, or macOS would
    /// run it from the hidden place again.
    static func put(_ app: URL, into folders: [URL]) -> URL? {
        let files = FileManager.default
        let name = "imsg wrapped.app"
        for folder in folders {
            let to = folder.appendingPathComponent(name)
            let new = folder.appendingPathComponent(".\(name).\(getpid())")
            do {
                try files.createDirectory(at: folder, withIntermediateDirectories: true)
                try files.copyItem(at: app, to: new)
                for part in [""] + (files.enumerator(atPath: new.path)?.compactMap { $0 as? String } ?? []) {
                    removexattr(new.appendingPathComponent(part).path, "com.apple.quarantine", XATTR_NOFOLLOW)
                }
                if files.fileExists(atPath: to.path) {
                    do {
                        if let bin = Tests.downloads?.appendingPathComponent("bin") {
                            try files.moveItem(at: to, to: bin)
                            Seal.clear(bin.path)
                        } else {
                            try files.trashItem(at: to, resultingItemURL: nil)
                        }
                    } catch {
                        Seal.clear(new.path)
                        return nil
                    }
                }  // never two versions on one Mac
                try files.moveItem(at: new, to: to)
                return to
            } catch { Seal.clear(new.path) }
        }
        return nil
    }
}

/// While System Settings is open: a small blue bubble beside its window says which switch to turn on. A window of our own
/// needs no permission, and macOS tells every app where the windows of others stand, only not what is in them.
enum Hint {
    private static var panel: NSPanel?, timer: Timer?
    static func show(_ steps: [String]) {
        guard !Tests.on, panel == nil else { return }
        let text = NSTextField(labelWithString: steps.enumerated().map { "\($0 + 1)  \($1)" }.joined(separator: "\n"))
        let arrow = NSTextField(labelWithString: "\u{2190}")
        let box = NSView()
        arrow.font = .systemFont(ofSize: 34, weight: .heavy)
        arrow.textColor = NSColor(red: 0, green: 0.56, blue: 1, alpha: 1)
        text.font = .systemFont(ofSize: 15, weight: .semibold)
        text.maximumNumberOfLines = steps.count
        let high = (CGFloat(steps.count) * 62 / 3).rounded()
        let wide = max(250, text.fittingSize.width.rounded(.up) + 4)
        let room = wide + 80  // of the words, and of all with the arrow
        box.frame = NSRect(x: 0, y: 0, width: room, height: high + 42)
        arrow.frame = NSRect(x: 0, y: high / 2 - 1, width: 44, height: 44)
        let bubble = NSView(frame: NSRect(x: 48, y: 8, width: wide + 32, height: high + 26))
        bubble.wantsLayer = true
        bubble.layer?.backgroundColor = NSColor(red: 0, green: 0.51, blue: 1, alpha: 1).cgColor
        bubble.layer?.cornerRadius = 21
        text.textColor = .white
        text.frame = NSRect(x: 20, y: 12, width: wide, height: high)
        bubble.addSubview(text)
        box.addSubview(arrow)
        box.addSubview(bubble)
        let p = NSPanel(contentRect: box.frame, styleMask: [.borderless, .nonactivatingPanel], backing: .buffered, defer: true)
        p.contentView = box
        p.isOpaque = false
        p.backgroundColor = .clear
        p.level = .floating
        p.ignoresMouseEvents = true
        p.hidesOnDeactivate = false
        p.isReleasedWhenClosed = false
        panel = p
        var missing = 0
        timer = Timer.scheduledTimer(withTimeInterval: 0.3, repeats: true) { _ in
            let list =
                CGWindowListCopyWindowInfo([.optionOnScreenOnly, .excludeDesktopElements], kCGNullWindowID) as? [[String: Any]]
                ?? []
            let settings = NSRunningApplication.runningApplications(withBundleIdentifier: "com.apple.systempreferences").first?
                .processIdentifier  // its name is another one in every language
            let at = list.first {
                settings != nil && $0[kCGWindowOwnerPID as String] as? pid_t == settings
                    && $0[kCGWindowLayer as String] as? Int == 0
            }.flatMap { $0[kCGWindowBounds as String] as? [String: CGFloat] }
            guard let at, let x = at["X"], let y = at["Y"], let w = at["Width"], let h = at["Height"],
                let first = NSScreen.screens.first
            else {
                missing += 1
                p.orderOut(nil)
                if missing > 40 { hide() }
                return
            }
            missing = 0
            // Not over another app that the reader has turned to. The question for the password is no such app.
            if let front = NSWorkspace.shared.frontmostApplication, front.activationPolicy == .regular,
                front.processIdentifier != settings, front.processIdentifier != getpid()
            {
                return p.orderOut(nil)
            }
            let middle = NSPoint(x: x + w / 2, y: first.frame.height - y - h / 2)
            // macOS counts windows from the top of the first screen
            let screen = NSScreen.screens.first { $0.frame.contains(middle) } ?? first
            // No room at its right: then at its left, where the hint covers at most the names of the pages, never the switches.
            let right = x + w + room + 10 <= screen.frame.maxX
            arrow.stringValue = right ? "\u{2190}" : "\u{2192}"
            arrow.isHidden = !right && steps.count > 3
            /* from 27.3 the + is on the other side */ arrow.frame.origin.x = right ? 0 : wide + 36
            bubble.frame.origin.x = right ? 48 : 0
            p.setFrameOrigin(
                NSPoint(x: right ? x + w + 6 : max(screen.frame.minX, x - room - 6), y: middle.y + h * 0.08 - high / 2 - 21))
            p.orderFrontRegardless()
        }
    }
    /// True when it was there.
    @discardableResult static func hide() -> Bool {
        let was = panel != nil
        timer?.invalidate()
        timer = nil
        panel?.orderOut(nil)
        panel = nil
        return was
    }
}

/// The names. Full Disk Access covers the files of Contacts. With only the folder of Messages allowed they stay shut, and
/// macOS asks about Contacts instead: one click, once. After a yes the cards stand in memory as macOS hands them over, in
/// the tables that People.swift reads.
enum Names {
    /// Where People.swift finds them then. ChatDB.swift opens "file:<path>?mode=ro", and this tells SQLite to look in
    /// memory: there is no such file, and nobody's contacts are written to the disk.
    static var cards: URL? { memory == nil ? nil : URL(fileURLWithPath: inMemory + "&x=") }
    static let inMemory = "/cards?vfs=memdb"
    private static var memory: OpaquePointer?  // the cards live as long as this is open
    private static var refused = false
    private static let lock = NSLock()

    /// Whether there are names to read. Waits while the question is on the screen. macOS keeps the answer and does not ask twice.
    static func read() -> Bool {
        lock.lock()
        defer { lock.unlock() }
        if memory != nil || !refused && open { return true }
        // after a no, People.swift keeps "nobody" for these files, so a yes later in the same run needs our own
        refused = !allowed()
        return !refused && copy()
    }
    private static var open: Bool {
        guard (try? FileManager.default.contentsOfDirectory(atPath: ChatDB.addressBookRoot.path)) != nil else { return false }
        return People.files.isEmpty
            || People.files.contains { file in (try? ChatDB.open(file.path)).map { sqlite3_close($0) } != nil }
    }
    /// Whether Contacts is on by now, also after a no. Asks nothing.
    static var allowedNow: Bool {
        Tests.on ? Tests.cards != nil : CNContactStore.authorizationStatus(for: .contacts) == .authorized
    }
    private static func allowed() -> Bool {
        if Tests.on { return Tests.allowContacts() }
        let done = DispatchSemaphore(value: 0)
        var yes = false
        CNContactStore().requestAccess(for: .contacts) { ok, _ in
            yes = ok
            done.signal()
        }
        done.wait()
        return yes
    }

    private static func copy() -> Bool {
        let keys =
            [
                CNContactNamePrefixKey, CNContactGivenNameKey, CNContactMiddleNameKey, CNContactFamilyNameKey,
                CNContactNameSuffixKey, CNContactNicknameKey, CNContactOrganizationNameKey,
                CNContactTypeKey, CNContactPhoneNumbersKey, CNContactEmailAddressesKey, CNContactThumbnailImageDataKey,
            ] as [CNKeyDescriptor]
        var cards = Tests.cards ?? []
        var me: CNContact?
        if !Tests.on {
            let store = CNContactStore()
            me = try? store.unifiedMeContactWithKeys(toFetch: [CNContactBirthdayKey as CNKeyDescriptor])
            guard
                (try? store.enumerateContacts(with: CNContactFetchRequest(keysToFetch: keys)) { card, _ in cards.append(card) })
                    != nil
            else { return false }
        }
        var db: OpaquePointer?
        guard
            sqlite3_open_v2("file:\(inMemory)", &db, SQLITE_OPEN_READWRITE | SQLITE_OPEN_CREATE | SQLITE_OPEN_URI, nil)
                == SQLITE_OK,
            sqlite3_exec(
                db,
                """
                CREATE TABLE ZABCDRECORD (Z_PK INTEGER PRIMARY KEY, ZTITLE, ZFIRSTNAME, ZMIDDLENAME, ZLASTNAME, ZSUFFIX, ZNICKNAME, ZORGANIZATION, ZDISPLAYFLAGS, ZTHUMBNAILIMAGEDATA, ZCONTAINERWHERECONTACTISME, ZBIRTHDAY, ZIMAGEDATA, ZLINKID);
                CREATE TABLE ZABCDPHONENUMBER (ZOWNER, ZFULLNUMBER); CREATE TABLE ZABCDEMAILADDRESS (ZOWNER, ZADDRESS); BEGIN
                """, nil, nil, nil) == SQLITE_OK
        else {
            sqlite3_close(db)
            return false
        }
        func put(_ table: String, _ values: [Any?]) {
            var row: OpaquePointer?
            defer { sqlite3_finalize(row) }
            sqlite3_prepare_v2(
                db, "INSERT INTO \(table) VALUES (\(values.map { _ in "?" }.joined(separator: ", ")))", -1, &row, nil)
            let keep = unsafeBitCast(-1, to: sqlite3_destructor_type.self)
            for (i, value) in values.enumerated() {
                if let v = value as? String { sqlite3_bind_text(row, Int32(i + 1), v, -1, keep) }
                if let v = value as? Int { sqlite3_bind_int64(row, Int32(i + 1), Int64(v)) }
                if let v = value as? Data {
                    _ = v.withUnsafeBytes { sqlite3_bind_blob(row, Int32(i + 1), $0.baseAddress, Int32(v.count), keep) }
                }
            }
            sqlite3_step(row)
        }
        for (i, c) in cards.enumerated() {
            // a card from a .vcf file has only the whole picture
            let photo = c.thumbnailImageData ?? (c.isKeyAvailable(CNContactImageDataKey) ? c.imageData : nil)
            let mine = c.identifier == me?.identifier
            let born =
                mine && me?.birthday?.year != nil ? me?.birthday.flatMap { Calendar(identifier: .gregorian).date(from: $0) } : nil
            put(
                "ZABCDRECORD (Z_PK, ZTITLE, ZFIRSTNAME, ZMIDDLENAME, ZLASTNAME, ZSUFFIX, ZNICKNAME, ZORGANIZATION, ZDISPLAYFLAGS, ZTHUMBNAILIMAGEDATA, ZCONTAINERWHERECONTACTISME, ZBIRTHDAY)",
                [
                    i + 1, c.namePrefix, c.givenName, c.middleName, c.familyName, c.nameSuffix, c.nickname, c.organizationName,
                    c.contactType == .organization ? 1 : 0,
                    photo.map { Data([1]) + $0 }, mine ? 1 : nil, born.map { Int($0.timeIntervalSinceReferenceDate) },
                ])  // 1: "the picture follows"
            for phone in c.phoneNumbers { put("ZABCDPHONENUMBER", [i + 1, phone.value.stringValue]) }
            for mail in c.emailAddresses { put("ZABCDEMAILADDRESS", [i + 1, mail.value as String]) }
        }
        sqlite3_exec(db, "COMMIT", nil, nil, nil)
        memory = db
        return true
    }
}

/// A window shaped like the screen it shows. The buttons appear when the pointer is near them, like in QuickTime Player.
final class ScreenWindow: NSWindow {
    /// A test has the whole size on a small display too.
    override func constrainFrameRect(_ frame: NSRect, to screen: NSScreen?) -> NSRect {
        Tests.on ? frame : super.constrainFrameRect(frame, to: screen)
    }
    private var buttons: [NSButton] { [.closeButton, .miniaturizeButton, .zoomButton].compactMap { standardWindowButton($0) } }
    func showButtons(_ on: Bool) {
        NSAnimationContext.runAnimationGroup {
            $0.duration = 0.18
            for b in buttons { b.animator().alphaValue = on ? 1 : 0 }
        }
    }
}

final class TopStrip: NSView {  // drags the window and shows its buttons
    override func updateTrackingAreas() {
        trackingAreas.forEach(removeTrackingArea)
        addTrackingArea(NSTrackingArea(rect: bounds, options: [.mouseEnteredAndExited, .activeAlways], owner: self))
    }
    override func mouseEntered(with event: NSEvent) { (window as? ScreenWindow)?.showButtons(true) }
    override func mouseExited(with event: NSEvent) { (window as? ScreenWindow)?.showButtons(false) }
    override func mouseDown(with event: NSEvent) { window?.performDrag(with: event) }
    override var mouseDownCanMoveWindow: Bool { true }
}

final class AppDelegate: NSObject, NSApplicationDelegate, WKNavigationDelegate, WKScriptMessageHandler, NSMenuItemValidation,
    NSSharingServicePickerDelegate, NSSharingServiceDelegate, NSOpenSavePanelDelegate, PHPickerViewControllerDelegate
{
    static let screen = NSSize(width: 402, height: 874)
    var window: ScreenWindow!
    var web: WKWebView!
    var files: Files!
    let told = WKUserContentController()
    /// What the page has to know before its first line. Told again after each change, because the page can load once more.
    /// moved: only for its first load.
    func tell(_ moved: String? = nil) {
        told.removeAllUserScripts()
        told.addUserScript(
            WKUserScript(
                source:
                    "window.__off = \(String(decoding: json(Own.off), as: UTF8.self))\(moved.map { "; localStorage.setItem('wrapped.moved', '\($0)')" } ?? "")",
                injectionTime: .atDocumentStart, forMainFrameOnly: true))
        Tests.before(told)
    }

    func applicationDidFinishLaunching(_ notification: Notification) {
        Seal.tidy()
        files = Files()
        let config = WKWebViewConfiguration()
        config.userContentController = told
        tell(Moved.notice())
        config.setURLSchemeHandler(files, forURLScheme: "wrapped")
        Files.hangUp(config.preferences)
        config.userContentController.add(self, name: "wrapped")
        web = WKWebView(frame: .zero, configuration: config)
        web.navigationDelegate = self
        web.setValue(false, forKey: "drawsBackground")
        web.allowsMagnification = false

        // As large as a phone in the hand, or as large as this display allows.
        let room = (NSScreen.main?.visibleFrame.height ?? 900) - 24
        let k = Tests.on ? 1 : min(1, room / Self.screen.height)
        window = ScreenWindow(
            contentRect: NSRect(x: 0, y: 0, width: (Self.screen.width * k).rounded(), height: (Self.screen.height * k).rounded()),
            styleMask: [.titled, .closable, .miniaturizable, .resizable, .fullSizeContentView], backing: .buffered, defer: false)
        window.titlebarAppearsTransparent = true
        window.titleVisibility = .hidden
        window.title = "imsg wrapped"
        window.isRestorable = false  // or macOS may keep a picture of it on the disk, to open it again after a restart
        window.contentAspectRatio = Self.screen
        window.contentMinSize = NSSize(width: 268, height: 583)
        window.collectionBehavior = [.fullScreenNone]
        window.backgroundColor = NSColor(name: nil) { $0.bestMatch(from: [.aqua, .darkAqua]) == .darkAqua ? .black : .white }
        let content = NSView()
        web.autoresizingMask = [.width, .height]
        content.addSubview(web)
        let strip = TopStrip(frame: NSRect(x: 0, y: -44, width: 0, height: 44))
        strip.autoresizingMask = [.width, .minYMargin]
        content.addSubview(strip)
        window.contentView = content
        web.frame = content.bounds
        strip.frame = NSRect(x: 0, y: content.bounds.height - 44 * k, width: content.bounds.width, height: 44 * k)
        window.center()
        buildMenu()
        web.load(URLRequest(url: Files.page))
        if Tests.on {
            // Tests never show up on screen or take focus: no Dock icon, a see-through window that ignores clicks, never
            // activated.
            window.alphaValue = Tests.visible ? 1 : 0
            window.ignoresMouseEvents = true
            if Tests.visible { window.orderFrontRegardless() } else { window.orderBack(nil) }
            return
        }
        window.showButtons(false)
        window.setFrameAutosaveName("Wrapped screen")
        window.makeKeyAndOrderFront(nil)
        NSApp.activate(ignoringOtherApps: true)
    }

    func applicationShouldTerminateAfterLastWindowClosed(_ sender: NSApplication) -> Bool { true }
    func applicationWillTerminate(_ notification: Notification) { Seal.clear(Seal.temporary.path) }

    // MARK: Menu

    func buildMenu() {
        let main = NSMenu()
        func add(_ title: String, _ items: [NSMenuItem]) {
            let holder = NSMenuItem()
            let menu = NSMenu(title: title)
            items.forEach(menu.addItem)
            holder.submenu = menu
            main.addItem(holder)
        }
        func item(
            _ title: String, _ key: String, _ action: Selector, _ name: String? = nil, _ mods: NSEvent.ModifierFlags = .command
        ) -> NSMenuItem {
            let i = NSMenuItem(title: title, action: action, keyEquivalent: key)
            i.keyEquivalentModifierMask = mods
            i.representedObject = name
            return i
        }
        let story = #selector(command(_:))
        add(
            "imsg wrapped",
            [
                item("About imsg wrapped", "", #selector(NSApplication.orderFrontStandardAboutPanel(_:))), .separator(),
                item("Hide imsg wrapped", "h", #selector(NSApplication.hide(_:))), .separator(),
                item("Quit imsg wrapped", "q", #selector(NSApplication.terminate(_:))),
            ])
        add(
            "File",
            [
                item("My Year as a Card", "k", story, "card"), item("Share This Slide", "s", story, "slide"),
                item("Share the Whole Thread", "S", story, "video"), item("Share Every Slide", "", story, "all"), .separator(),
                item("Close", "w", #selector(NSWindow.performClose(_:))),
            ])
        add("Edit", [item("Copy", "c", #selector(NSText.copy(_:))), item("Select All", "a", #selector(NSText.selectAll(_:)))])
        let right = String(UnicodeScalar(NSRightArrowFunctionKey)!)
        let left = String(UnicodeScalar(NSLeftArrowFunctionKey)!)
        add(
            "Story",
            [
                item("Play or Pause", "p", story, "pause"), item("Next", right, story, "next"),
                item("Previous", left, story, "back"), .separator(),
                item("Play Again", "r", story, "again"), item("Back to the List", "[", story, "list"), .separator(),
                item("Skip This Slide", String(UnicodeScalar(NSBackspaceCharacter)!), story, "skip"),
                item("Hide This Person", "", story, "hide"),
            ])
        add(
            "Window",
            [
                item("Minimize", "m", #selector(NSWindow.performMiniaturize(_:))),
                item("Zoom", "", #selector(NSWindow.performZoom(_:))),
            ])
        NSApp.mainMenu = main
    }

    @objc func command(_ sender: NSMenuItem) {
        web.evaluateJavaScript("window.__wrapped.command?.('\(sender.representedObject as? String ?? "")')")
    }
    func validateMenuItem(_ item: NSMenuItem) -> Bool { item.representedObject == nil || inStory }
    var inStory = false

    // MARK: From the page

    func userContentController(_ controller: WKUserContentController, didReceive message: WKScriptMessage) {
        guard message.frameInfo.securityOrigin.protocol == "wrapped", let body = message.body as? [String: Any] else { return }
        if let on = body["inStory"] as? Bool { inStory = on }
        if body["move"] != nil, !Tests.on { Place.move() }
        if body["openSettings"] != nil, !Tests.on { Access.openSettings() }
        if body["chooseFolder"] != nil { chooseFolder() }
        if body["choosePhoto"] != nil { choosePhoto() }
        if let off = body["off"] as? [String] {
            Own.off = off
            tell()
        }
        func n(_ key: String) -> Double { (body[key] as? NSNumber)?.doubleValue ?? 0 }
        // Files to share arrive in pieces and wait in a temporary folder until the app quits, each time in one of their
        // own: AirDrop may still read the last ones.
        let box = Seal.temporary.appendingPathComponent(String(Int(n("box"))), isDirectory: true)
        if let name = safe(body["file"]), let text = body["data"] as? String, let data = Data(base64Encoded: text) {
            mkdir(box.path, 0o700)
            let file = Seal.open(
                box.appendingPathComponent(name), O_WRONLY | O_CREAT | (body["first"] as? Bool == true ? O_TRUNC : O_APPEND))
            try? file?.write(contentsOf: data)
            try? file?.close()
        }
        let rect = NSRect(
            x: n("x"), y: web.isFlipped ? n("y") : web.bounds.height - n("y") - n("h"), width: max(1, n("w")),
            height: max(1, n("h")))
        if let to = body["card"] as? String, let name = safe(body["name"]) {
            sendCard(to, box.appendingPathComponent(name), rect)
        }
        if let names = body["share"] as? [Any] {
            let urls = names.compactMap(safe).map(box.appendingPathComponent).filter {
                FileManager.default.fileExists(atPath: $0.path)
            }
            guard !urls.isEmpty else { return }
            if let dir = Tests.downloads {
                return urls.forEach {
                    try? FileManager.default.copyItem(at: $0, to: dir.appendingPathComponent($0.lastPathComponent))
                }
            }  // a test looks at the files and opens nothing
            let picker = NSSharingServicePicker(items: urls)
            picker.delegate = self
            self.picker = picker
            picker.show(relativeTo: rect, of: web, preferredEdge: web.isFlipped ? .minY : .maxY)
        }
    }
    /// The open panel stands on the folder of Messages, so one click on its button is enough.
    var panel: NSOpenPanel?, closed = 0
    func chooseFolder() {
        if let panel { return panel.makeKeyAndOrderFront(nil) }
        let p = NSOpenPanel()
        p.directoryURL = Access.folder
        // ~/Library is hidden: who leaves the folder finds the way back
        (p.canChooseDirectories, p.canChooseFiles, p.showsHiddenFiles) = (true, false, true)
        p.message =
            "This folder holds your texts. With this click the app gets this folder and nothing else, and nothing leaves this Mac."
        p.prompt = "Allow This Folder"
        p.delegate = self
        func done(_ picked: Bool) {
            panel = nil
            closed += 1
            if picked || closed > 1 { Access.tried = true }
        }
        if Tests.on { return done(Tests.pick(p, self)) }
        panel = p
        p.begin { done($0 == .OK) }
    }
    /// Nothing inside the folder can be picked by mistake, and another folder does not help.
    func panel(_ sender: Any, shouldEnable url: URL) -> Bool { !url.path.hasPrefix(Access.folder.path + "/") }
    func panel(_ sender: Any, validate url: URL) throws {
        guard url.lastPathComponent != Access.folder.lastPathComponent else { return }
        throw NSError(
            domain: "Wrapped", code: 1,
            userInfo: [
                NSLocalizedDescriptionKey: "This is not the folder with your texts.",
                NSLocalizedRecoverySuggestionErrorKey: "Click Cancel and choose the folder again. It opens in the right place.",
            ])
    }
    /// A photo of the reader, from the picker of macOS: it shows their library, and the app gets only the one they click.
    /// No permission is needed.
    private var choosing: NSWindow?
    func choosePhoto() {
        if Tests.on { return keep(Tests.photo) }
        guard choosing == nil else { return }
        var what = PHPickerConfiguration()
        what.filter = .images
        let picker = PHPickerViewController(configuration: what)
        let sheet = NSWindow(contentViewController: picker)
        picker.delegate = self
        sheet.setContentSize(NSSize(width: 720, height: 540))
        choosing = sheet
        window.beginSheet(sheet)
    }
    func picker(_ picker: PHPickerViewController, didFinishPicking results: [PHPickerResult]) {
        if let choosing { window.endSheet(choosing) }
        choosing = nil
        _ = results.first?.itemProvider.loadDataRepresentation(forTypeIdentifier: UTType.image.identifier) { data, _ in
            DispatchQueue.main.async { self.keep(data) }
        }
    }
    private func keep(_ photo: Data?) {
        guard let photo, let source = CGImageSourceCreateWithData(photo as CFData, nil), let small = jpeg(source, side: 640)
        else { return }
        Own.keep(small, Own.chosen)
        web.evaluateJavaScript("window.__wrapped.newPhoto?.()")
    }
    var picker: NSSharingServicePicker?, drop: NSSharingService?  // they stay as long as their windows need them
    /// The card of the year: into Photos, onto the clipboard, to a phone by AirDrop, or to the share menu. Every way gives
    /// the page an answer.
    func sendCard(_ to: String, _ url: URL, _ rect: NSRect) {
        func said(_ what: String) {
            DispatchQueue.main.async { self.web.evaluateJavaScript("window.__wrapped.cardSaid?.('\(what)', '\(to)')") }
        }
        guard FileManager.default.fileExists(atPath: url.path) else { return said("failed") }  // the disk is full
        switch to {
        case "save":
            func downloads() {  // Photos is locked: a file that can still be posted
                let dir = Tests.downloads ?? FileManager.default.urls(for: .downloadsDirectory, in: .userDomainMask)[0]
                let base = url.deletingPathExtension().lastPathComponent
                var to = dir.appendingPathComponent("\(base).png")
                var n = 2
                while FileManager.default.fileExists(atPath: to.path) {
                    to = dir.appendingPathComponent("\(base) \(n).png")
                    n += 1
                }
                said((try? FileManager.default.copyItem(at: url, to: to)) == nil ? "failed" : "downloads")
            }
            func done(_ ok: Bool) { if ok { said("saved") } else { downloads() } }
            if Tests.on { return done(Tests.photos != "locked") }  // a test never asks for Photos or writes to it
            // "Add to Photos" of Apple's share menu asks nothing. PhotoKit asks twice in an app without a sandbox, the
            // second time for all photos (seen on macOS 27.3.1).
            guard let add = NSSharingService(named: .addToIPhoto), add.canPerform(withItems: [url]) else { return downloads() }
            saved = done
            add.delegate = self
            adding = add
            add.perform(withItems: [url])
        case "copy":
            // a test leaves the clipboard of this Mac alone
            let board = Tests.on ? NSPasteboard(name: .init("wrapped-e2e")) : .general
            guard let data = try? Seal.open(url, O_RDONLY)?.readToEnd() else { return said("failed") }
            board.clearContents()
            said(board.setData(data, forType: .png) ? "copied" : "failed")
        case "instagram":  // its stories open only on a phone
            if Tests.on { return said("airdrop") }
            guard let drop = NSSharingService(named: .sendViaAirDrop), drop.canPerform(withItems: [url]) else {
                return said("no-airdrop")
            }
            self.drop = drop
            drop.perform(withItems: [url])
            said("airdrop")
        default:
            if Tests.on { return said("") }
            let picker = NSSharingServicePicker(items: [url])
            self.picker = picker
            picker.show(relativeTo: rect, of: web, preferredEdge: web.isFlipped ? .minY : .maxY)
            said("")  // nothing to say, and the button works again
        }
    }
    private var saved: ((Bool) -> Void)?, adding: NSSharingService?  // of its own: AirDrop may start before Photos has answered
    func sharingService(_ service: NSSharingService, didShareItems items: [Any]) {
        saved?(true)
        saved = nil
    }
    func sharingService(_ service: NSSharingService, didFailToShareItems items: [Any], error: Error) {
        saved?(false)
        saved = nil
    }
    /// The card with the picture goes away once the reader has chosen where to send it.
    func sharingServicePicker(_ picker: NSSharingServicePicker, didChoose service: NSSharingService?) {
        if service != nil { web.evaluateJavaScript("window.__wrapped.shared?.()") }
    }
    private func safe(_ name: Any?) -> String? {
        guard let s = name as? String, s.range(of: #"^[A-Za-z0-9][A-Za-z0-9._-]{0,80}$"#, options: .regularExpression) != nil
        else { return nil }
        return s
    }

    func webView(_ webView: WKWebView, didFinish navigation: WKNavigation!) {
        tell()
        Tests.start(web)
    }

    // The window shows this page and never another one, and nothing opens in the browser.
    func webView(
        _ webView: WKWebView, decidePolicyFor action: WKNavigationAction,
        decisionHandler: @escaping (WKNavigationActionPolicy) -> Void
    ) {
        decisionHandler(action.request.url == Files.page ? .allow : .cancel)
    }
}

Seal.check()
Tests.answer()
if CommandLine.arguments.contains(Access.probe) {
    guard let db = try? ChatDB.open(ChatDB.messagesPath) else { exit(1) }
    sqlite3_close(db)
    exit(0)
}
let app = NSApplication.shared
let delegate = AppDelegate()
app.delegate = delegate
app.setActivationPolicy(Tests.on ? .accessory : .regular)
app.run()
