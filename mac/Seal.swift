import AppKit
import MachO
import Security

/// macOS lets this app read every text on this Mac, and every program that it takes for this app. So the app runs only as
/// it was built, takes nothing from whoever starts it, and lends its permission to nobody. mac/doors.sh tries each of
/// these.
enum Seal {
    /// The first thing that the app does, before it opens a file.
    static func check() {
        #if WRAPPED_TEST
            _ = Tests.env  // a test build keeps what it was told
        #endif
        // CFFIXED_USER_HOME would move its home, and TMPDIR its temporary files
        for name in ProcessInfo.processInfo.environment.keys { unsetenv(name) }
        // "-name value" behind the program would count as a saved setting
        UserDefaults.standard.setVolatileDomain([:], forName: UserDefaults.argumentDomain)
        guard !whole else { return }
        let why = "This copy of imsg wrapped was changed after it was built. Please download it again."
        FileHandle.standardError.write(Data((why + "\n").utf8))
        if !CommandLine.arguments.contains(Access.probe) {
            NSApplication.shared.setActivationPolicy(.accessory)
            NSApp.activate(ignoringOtherApps: true)
            let alert = NSAlert()
            alert.messageText = why
            alert.runModal()
        }
        exit(1)
    }

    /// The app on the disk is the one that was signed, and the one that runs. An ad-hoc signature counts as well: macOS
    /// gives an app that somebody signed anew nothing of this one.
    private static var whole: Bool {
        #if arch(x86_64)
            let chip = CPU_TYPE_X86_64
        #else
            let chip = CPU_TYPE_ARM64
        #endif
        let noNetwork: UInt32 = 1 << 29  // kSecCSNoNetworkAccess, which has no name in Swift
        var me: SecCode?
        var mine: SecStaticCode?
        var disk: SecStaticCode?
        var all: SecStaticCode?
        func hash(_ code: SecStaticCode) -> Data? {
            var about: CFDictionary?
            SecCodeCopySigningInformation(code, [], &about)
            return (about as? [String: Any])?[kSecCodeInfoUnique as String] as? Data
        }
        // Another whole app could have taken this place after the start, so the two are compared. Each chip has a program
        // of its own in the app, also when an M chip runs the one for Intel.
        guard SecCodeCopySelf([], &me) == errSecSuccess, let me,
            SecCodeCheckValidity(me, SecCSFlags(rawValue: noNetwork), nil) == errSecSuccess,
            SecCodeCopyStaticCode(me, [], &mine) == errSecSuccess, let mine,
            SecStaticCodeCreateWithPathAndAttributes(
                Bundle.main.bundleURL as CFURL, [], [kSecCodeAttributeArchitecture: chip] as CFDictionary, &disk)
                == errSecSuccess, let disk, let runs = hash(mine), runs == hash(disk),
            SecStaticCodeCreateWithPath(Bundle.main.bundleURL as CFURL, [], &all) == errSecSuccess, let all
        else { return false }
        // Only an object that was made without a chip looks at the programs for all chips. The other one looks at the one
        // that runs.
        return [all, disk].allSatisfy {
            SecStaticCodeCheckValidity(
                $0, SecCSFlags(rawValue: kSecCSCheckNestedCode | kSecCSCheckAllArchitectures | noNetwork), nil) == errSecSuccess
        }
    }

    /// A file of the page. All of them are one part of the program (mac/pack.py), and macOS ends a program with a changed
    /// byte. A file beside it could be changed after the check.
    static func page(_ path: String) -> Data? { pages.at[path].map { pages.all.subdata(in: $0[0]..<$0[0] + $0[1]) } }
    private static let pages: (at: [String: [Int]], all: Data) = {
        var size: UInt = 0
        guard let start = getsectiondata(#dsohandle.assumingMemoryBound(to: mach_header_64.self), "__TEXT", "page", &size) else {
            return ([:], Data())
        }
        let all = Data(bytesNoCopy: start, count: Int(size), deallocator: .none)
        let end = all.firstIndex(of: 10) ?? 0
        let at = (try? JSONSerialization.jsonObject(with: all[..<end])) as? [String: [Int]] ?? [:]
        return (at.mapValues { [$0[0] + end + 1, $0[1]] }, all)
    }()

    /// Where the app keeps what it remembers about people. From macOS 15 on, macOS asks before another program may look in
    /// there. The folder belongs to the team that signed the app:
    /// build.sh writes its name into the signature. nil without a certificate.
    static let folder: URL? = {
        guard let me = SecTaskCreateFromSelf(nil),
            let group =
                (SecTaskCopyValueForEntitlement(me, "com.apple.security.application-groups" as CFString, nil) as? [String])?
                .first,
            let folder = FileManager.default.containerURL(forSecurityApplicationGroupIdentifier: group),
            access(folder.path, W_OK) == 0
        else { return nil }
        return folder
    }()

    // MARK: Folders where every program can write

    /// Reads a file there. Only a plain one counts: a link could lead to your texts, and the app would copy them to where
    /// somebody else can read them.
    static func read(_ file: URL) -> Data? {
        let opened = Darwin.open(file.path, O_RDONLY | O_NOFOLLOW | O_NONBLOCK | O_CLOEXEC)
        guard opened >= 0 else { return nil }
        let plain = FileHandle(fileDescriptor: opened, closeOnDealloc: true)
        var about = stat()
        guard fstat(opened, &about) == 0, about.st_mode & S_IFMT == S_IFREG, about.st_nlink == 1 else { return nil }
        return try? plain.readToEnd()
    }

    /// A folder in the temporary one, for this start alone, with a name that nobody knows before: what you share waits in
    /// it until the app quits.
    static let temporary: URL = {
        var name = Array((FileManager.default.temporaryDirectory.path + "/Wrapped-\(getpid())-XXXXXX").utf8CString)
        // the disk is full: then nothing can be shared
        guard mkdtemp(&name) != nil, let real = realpath(name, nil) else { return URL(fileURLWithPath: "/dev/null") }
        defer { free(real) }
        return URL(fileURLWithPath: String(cString: real), isDirectory: true)
    }()

    /// Opens a file in there. No part of its path may be a link: somebody could lead the app to a file of yours with it.
    static func open(_ file: URL, _ how: Int32) -> FileHandle? {
        let opened = Darwin.open(file.path, how | O_NOFOLLOW_ANY | O_CLOEXEC, 0o600)
        return opened < 0 ? nil : FileHandle(fileDescriptor: opened, closeOnDealloc: true)
    }

    /// Clears what an app left there that ended without a goodbye.
    static func tidy() {
        let there = FileManager.default.temporaryDirectory.path
        for one in (try? FileManager.default.contentsOfDirectory(atPath: there)) ?? []
        where one == "Wrapped" || one.hasPrefix("Wrapped-") {
            let numbers = one.split(separator: "-").compactMap { pid_t($0) }
            if one == "Wrapped" || numbers.first.map({ kill($0, 0) != 0 && errno == ESRCH }) == true { clear(there + "/" + one) }
        }
    }

    /// Deletes a folder with all that is in it. While that goes on, another program could put a link to the folder of
    /// Messages in its place, and the app would delete your texts for it.
    /// So each step starts from the folder that is open, and none follows a link.
    static func clear(_ name: String, in parent: Int32 = AT_FDCWD) {
        let here = openat(parent, name, O_RDONLY | O_DIRECTORY | O_NOFOLLOW | O_CLOEXEC)
        guard here >= 0 else {
            unlinkat(parent, name, 0)
            return
        }  // a file, or a link: only the link goes
        defer { close(here) }
        if let list = fdopendir(dup(here)) {
            var inside: [String] = []
            while let entry = readdir(list) {
                inside.append(
                    withUnsafeBytes(of: &entry.pointee.d_name) {
                        String(decoding: $0.prefix(Int(entry.pointee.d_namlen)), as: UTF8.self)
                    })
            }
            closedir(list)
            for one in inside where one != "." && one != ".." { clear(one, in: here) }
        }
        unlinkat(parent, name, AT_REMOVEDIR)
    }

    // MARK: Another program

    /// Starts this program once more with a word behind it, and waits for its answer. It is the only program that the app
    /// starts. A child may read what its parent may, so it is told to stand on its own: macOS gives the permission to the
    /// real one, and nothing to another program that somebody put in its place.
    static func askAnew(_ word: String) -> Int32? {
        typealias Disclaim = @convention(c) (UnsafeMutablePointer<posix_spawnattr_t?>, Int32) -> Int32
        guard let program = Bundle.main.executablePath,
            let disclaim = dlsym(UnsafeMutableRawPointer(bitPattern: -2), "responsibility_spawnattrs_setdisclaim").map({
                unsafeBitCast($0, to: Disclaim.self)
            })
        else { return nil }
        var how: posix_spawnattr_t?
        var files: posix_spawn_file_actions_t?
        var pid: pid_t = 0
        var end: Int32 = 0
        posix_spawnattr_init(&how)
        posix_spawn_file_actions_init(&files)
        defer {
            posix_spawnattr_destroy(&how)
            posix_spawn_file_actions_destroy(&files)
        }
        posix_spawnattr_setflags(&how, Int16(POSIX_SPAWN_CLOEXEC_DEFAULT))  // it gets no open file of the app
        for one in 0...2 { posix_spawn_file_actions_addopen(&files, Int32(one), "/dev/null", O_RDWR, 0) }
        var words = [strdup(program), strdup(word), nil]
        var variables: [UnsafeMutablePointer<CChar>?] = [nil]
        defer { words.forEach { free($0) } }
        guard disclaim(&how, 1) == 0, posix_spawn(&pid, program, &files, &how, &words, &variables) == 0 else { return nil }
        while waitpid(pid, &end, 0) < 0 { guard errno == EINTR else { return nil } }
        return end & 0x7f == 0 ? end >> 8 & 0xff : nil
    }
}
