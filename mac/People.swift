import Foundation
import ImageIO
import SQLite3
import UniformTypeIdentifiers

/// Who a phone number or an email belongs to, and their photo. Read straight from the files Contacts and Messages keep on
/// this Mac. Full Disk Access covers them. Without it the app asks for Contacts and reads a copy in memory (Names in
/// main.swift).
struct People {
    final class Person {
        let id: String, name: String
        let first: String  // as Messages shortens it in a group: the given name, or the whole company name
        var handles = Set<String>(), sources = Set<String>(), links = Set<String>()
        var photo: (() -> Data?)?
        init(id: String, name: String, first: String) {
            self.id = id
            self.name = name
            self.first = first
        }
    }

    var all: [Person] = []
    private var exact: [String: Person] = [:]  // full digits, or an email
    private var national: [String: Person] = [:]  // saved with no country code: digits after the leading 0
    private var loose: [String: Person] = [:]  // last 10 digits, when nothing better matches

    // MARK: Lookup

    subscript(handle: String) -> Person? {
        if handle.contains("@") { return exact[handle.lowercased()] }
        let number = People.number(handle)
        guard !number.digits.isEmpty else { return nil }
        if let p = exact[number.digits] { return p }
        let local = number.full ? String(number.digits.dropFirst(People.countryCodeLength(number.digits))) : number.digits
        if let p = national[String(local.drop { $0 == "0" })] { return p }
        return number.digits.count >= 10 ? loose[String(number.digits.suffix(10))] : nil
    }

    func name(_ handle: String) -> String { self[handle]?.name ?? ChatDB.pretty(handle) }
    func first(_ handle: String) -> String { self[handle]?.first ?? ChatDB.pretty(handle) }

    /// One thread per person: their SMS and iMessage chats (and phone + email) merge when Contacts knows them.
    func threadID(_ handle: String) -> String {
        if let p = self[handle] { return p.id }
        let key = handle.contains("@") ? handle.lowercased() : ChatDB.digits(handle)
        return "h:" + (key.isEmpty ? handle : key)
    }

    /// Digits of a number as someone typed it, without "ext 22" or ",,123". full: it starts with its country code.
    static func number(_ s: String) -> (digits: String, full: Bool) {
        let dialed = s.replacingOccurrences(of: "(0)", with: "").prefix { !$0.isLetter && !",;#".contains($0) }
        let digits = String(dialed.compactMap(\.wholeNumberValue).map(String.init).joined())
        if dialed.first(where: { $0.isNumber || $0 == "+" }) == "+" { return (digits, true) }
        if digits.hasPrefix("00") { return (String(digits.dropFirst(2)), true) }
        if digits.hasPrefix("011"), digits.count >= 13 { return (String(digits.dropFirst(3)), true) }
        return (digits, digits.count == 11 && digits.hasPrefix("1"))
    }

    static let twoDigitCodes = Set(
        [
            20, 27, 30, 31, 32, 33, 34, 36, 39, 40, 41, 43, 44, 45, 46, 47, 48, 49, 51, 52, 53, 54, 55, 56, 57, 58,
            60, 61, 62, 63, 64, 65, 66, 81, 82, 84, 86, 90, 91, 92, 93, 94, 95, 98,
        ].map(String.init))
    static func countryCodeLength(_ digits: String) -> Int {
        digits.hasPrefix("1") || digits.hasPrefix("7") ? 1 : twoDigitCodes.contains(String(digits.prefix(2))) ? 2 : 3
    }

    // MARK: Loading

    private static let lock = NSLock()
    private static var cached: (stamp: String, people: People)?

    static var files: [URL] {
        if let cards = Names.cards { return [cards] }
        let root = ChatDB.addressBookRoot
        let sources = root.appendingPathComponent("Sources")
        let folders = ((try? FileManager.default.contentsOfDirectory(atPath: sources.path)) ?? []).sorted().map(
            sources.appendingPathComponent)
        return ([root] + folders).map { $0.appendingPathComponent("AddressBook-v22.abcddb") }.filter {
            FileManager.default.fileExists(atPath: $0.path)
        }
    }

    /// Changes when any of these databases does, so Contacts is read again only then.
    static func stamp(_ files: [URL]) -> String {
        files.flatMap { [$0.path, $0.path + "-wal"] }.map { path in
            let a = try? FileManager.default.attributesOfItem(atPath: path)
            return "\((a?[.modificationDate] as? Date)?.timeIntervalSince1970 ?? 0):\(a?[.size] ?? 0)"
        }.joined(separator: ",")
    }

    static func current() -> People {
        lock.lock()
        defer { lock.unlock() }
        let files = files
        let now = stamp(files)
        if let cached, cached.stamp == now { return cached.people }
        let people = People(files)
        cached = (now, people)
        return people
    }

    private init(_ files: [URL]) {
        struct Card {
            var name = "", first = "", link: String?, handles: [String] = []
            var photo: (() -> Data?)?
        }
        var byName: [String: [Person]] = [:]
        let formatter = PersonNameComponentsFormatter()  // family name first where the script wants it
        formatter.style = .long
        for file in files {
            guard let db = try? ChatDB.open(file.path) else { continue }
            defer { sqlite3_close(db) }
            var cards: [Int64: Card] = [:]
            var order: [Int64] = []
            ChatDB.each(
                db,
                """
                SELECT Z_PK, ZTITLE, ZFIRSTNAME, ZMIDDLENAME, ZLASTNAME, ZSUFFIX, ZNICKNAME, ZORGANIZATION, ZLINKID, ZDISPLAYFLAGS & 1,
                       ZTHUMBNAILIMAGEDATA IS NOT NULL OR ZIMAGEDATA IS NOT NULL FROM ZABCDRECORD ORDER BY Z_PK
                """
            ) { row in
                func text(_ i: Int32) -> String? {
                    guard let s = row.text(i)?.trimmingCharacters(in: .whitespacesAndNewlines), !s.isEmpty else { return nil }
                    return s
                }
                var c = PersonNameComponents()
                (c.namePrefix, c.givenName, c.middleName, c.familyName, c.nameSuffix) = (
                    text(1), text(2), text(3), text(4), text(5)
                )
                let full =
                    c.givenName ?? c.familyName != nil ? formatter.string(from: c).trimmingCharacters(in: .whitespaces) : ""
                let company = row.int(9) == 1 ? text(7) : nil  // the card is marked "Company"
                guard let name = company ?? (full.isEmpty ? text(6) ?? text(7) : full) else { return }
                let id = row.int(0)
                var card = Card(name: name, first: company ?? c.givenName ?? name, link: text(8))
                if row.int(10) != 0 { card.photo = { People.cardPhoto(file, id) } }
                cards[id] = card
                order.append(id)
            }
            for sql in ["SELECT ZOWNER, ZFULLNUMBER FROM ZABCDPHONENUMBER", "SELECT ZOWNER, ZADDRESS FROM ZABCDEMAILADDRESS"] {
                ChatDB.each(db, sql) { row in
                    if let h = row.text(1) { cards[row.int(0)]?.handles.append(h.trimmingCharacters(in: .whitespaces)) }
                }
            }
            for card in order.compactMap({ cards[$0] }) where !card.handles.isEmpty {
                let keys = Set(card.handles.map { $0.contains("@") ? $0.lowercased() : People.number($0).digits })
                // The same name in another account is the same person. Two cards in one account are two people, unless
                // Contacts linked them or they share a number.
                let same = byName[card.name] ?? []
                let person =
                    same.first { !$0.handles.isDisjoint(with: keys) || card.link.map($0.links.contains) == true }
                    ?? same.first { !$0.sources.contains(file.path) }
                    ?? {
                        let p = Person(
                            id: "p:" + card.name + (same.isEmpty ? "" : "#\(same.count + 1)"), name: card.name, first: card.first)
                        byName[card.name, default: []].append(p)
                        all.append(p)
                        return p
                    }()
                person.handles.formUnion(keys)
                person.sources.insert(file.path)
                if let link = card.link { person.links.insert(link) }
                if person.photo == nil { person.photo = card.photo }
                for handle in card.handles { add(handle, person) }
            }
        }
    }

    private mutating func add(_ handle: String, _ person: Person) {
        func claim(_ map: inout [String: Person], _ key: String) { if map[key] == nil { map[key] = person } }
        if handle.contains("@") { return claim(&exact, handle.lowercased()) }
        let number = People.number(handle)
        guard !number.digits.isEmpty else { return }
        claim(&exact, number.digits)
        let local = String(number.digits.drop { $0 == "0" })
        if !number.full, local.count >= 6 { claim(&national, local) }
        if number.digits.count >= 10 { claim(&loose, String(number.digits.suffix(10))) }
    }

    // MARK: Photos

    /// The photo on a contact card: the cropped one, else the full one.
    static func cardPhoto(_ file: URL, _ id: Int64) -> Data? {
        guard let db = try? ChatDB.open(file.path) else { return nil }
        defer { sqlite3_close(db) }
        var out: Data?
        ChatDB.each(db, "SELECT ZTHUMBNAILIMAGEDATA, ZIMAGEDATA FROM ZABCDRECORD WHERE Z_PK = \(id)") { row in
            for column in [Int32(0), 1] where out == nil {
                guard let blob = row.data(column), let kind = blob.first else { continue }
                if kind == 1 { out = blob.dropFirst() }  // the image follows
                // the image is in a file
                if kind == 2, let name = UUID(uuidString: String(decoding: blob.dropFirst().prefix(36), as: UTF8.self)) {
                    out = try? Data(
                        contentsOf: file.deletingLastPathComponent()
                            .appendingPathComponent(".AddressBook-v22_SUPPORT/_EXTERNAL_DATA/\(name.uuidString)"))
                }
            }
        }
        return out
    }

    static var sharedFolder: URL {
        URL(fileURLWithPath: ChatDB.messagesPath).deletingLastPathComponent().appendingPathComponent("NickNameCache")
    }
    static var sharedFile: URL { sharedFolder.appendingPathComponent("handledNicknamesKeyStore.db") }

    /// The photos people share in Messages (Share Name and Photo): phone number or email -> image file.
    static func sharedPhotos() -> [String: URL] {
        var out: [String: URL] = [:]
        guard let db = try? ChatDB.open(sharedFile.path) else { return out }
        defer { sqlite3_close(db) }
        ChatDB.each(db, "SELECT key, value FROM kvtable") { row in
            guard let key = row.text(0), let data = row.data(1),
                let card = try? NSKeyedUnarchiver.unarchivedObject(
                    ofClasses: [NSDictionary.self, NSArray.self, NSString.self, NSNumber.self, NSData.self, NSDate.self],
                    from: data) as? [String: Any],
                let image = card["ai"] as? [String: Any], (image["contentIsSensitive"] as? Bool) != true,
                let path = image["imageFilePath"] as? String
            else { return }
            out[key.contains("@") ? key.lowercased() : number(key).digits] = URL(fileURLWithPath: path)
        }
        return out
    }
}

/// An image scaled to fit `side` pixels, as a JPEG. Clear areas become light gray, not black.
func jpeg(_ source: CGImageSource, side: Int) -> Data? {
    guard
        let image = CGImageSourceCreateThumbnailAtIndex(
            source, 0,
            [
                kCGImageSourceCreateThumbnailFromImageAlways: true, kCGImageSourceThumbnailMaxPixelSize: side,
                kCGImageSourceCreateThumbnailWithTransform: true,
            ] as CFDictionary)
    else { return nil }
    return jpeg(image)
}

func jpeg(_ image: CGImage) -> Data? {
    let box = CGRect(x: 0, y: 0, width: image.width, height: image.height)
    guard
        let canvas = CGContext(
            data: nil, width: image.width, height: image.height, bitsPerComponent: 8, bytesPerRow: 0,
            space: CGColorSpace(name: CGColorSpace.sRGB)!, bitmapInfo: CGImageAlphaInfo.noneSkipLast.rawValue)
    else { return nil }
    canvas.setFillColor(gray: 0.86, alpha: 1)
    canvas.fill(box)
    canvas.draw(image, in: box)
    let out = NSMutableData()
    guard let flat = canvas.makeImage(),
        let dest = CGImageDestinationCreateWithData(out, UTType.jpeg.identifier as CFString, 1, nil)
    else { return nil }
    CGImageDestinationAddImage(dest, flat, [kCGImageDestinationLossyCompressionQuality: 0.8] as CFDictionary)
    return CGImageDestinationFinalize(dest) ? out as Data : nil
}
