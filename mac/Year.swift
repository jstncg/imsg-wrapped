import AppKit
import ImageIO
import SQLite3

// Reads one year out of the database of Messages: every text, who wrote it and when, the reactions and the stickers. This
// is the only place that asks for your texts.

func json(_ object: Any) -> Data { (try? JSONSerialization.data(withJSONObject: object)) ?? Data("null".utf8) }

/// One year of messages for the page, in one pass over chat.db, and as bytes: as JSON, half a million texts took a gigabyte
/// on the way. Eight bytes (0, then how long the head is), the head as JSON, and from the next multiple of 8 on one column
/// after the other, each with a place for every text and filled up to a multiple of 8:
/// t: ms (Float64), read: ms until it was opened, else -1 (Float64), c: chat (UInt32), w: sender in a group, else -1
/// (Int32), long: how long its words are, counted like JavaScript does (UInt32), f: 1 is yours, 2 has "Delivered" under it,
/// 4 its words are in y (UInt8). Then x and y, the words in two pieces: those with nothing but plain letters, which need
/// half the memory in the page, and all others (UTF-8).
/// The head: {n, plain: bytes of x, year, since: the first text there is, until: the last one, earlier, owner, born?: ms,
/// contacts?: false, chats: [{id, name, handle, group, first?, saved?, unnamed?}], names: [sender],
/// ri: [message index], rk: [reaction 0 to 6], rm: "01…" (yours), rw: [sender index], stickers: [{n, to: [[chat index, how
/// many]], png: base64}]}.
struct Year {
    var t: [Double] = [], read: [Double] = [], c: [UInt32] = [], w: [Int32] = [], long: [UInt32] = [], f: [UInt8] = [],
        x: [UInt8] = [], y: [UInt8] = [], guid: [UInt64] = []
    var chats: [[String: Any]] = [], index: [String: Int] = [:], names: [String] = [], nameAt: [String: Int] = [:]
    mutating func name(_ s: String) -> Int {
        nameAt[s]
            ?? {
                names.append(s)
                nameAt[s] = names.count - 1
                return names.count - 1
            }()
    }

    func bytes(_ head: [String: Any]) -> Data {
        let top = json(head.merging(["plain": x.count]) { $1 })
        var out = Data(capacity: 8 + top.count + 8 + t.count * 29 + 48 + x.count + y.count)
        func fill() { while out.count % 8 != 0 { out.append(0) } }
        withUnsafeBytes(of: (UInt32(0), UInt32(top.count).littleEndian)) { out.append(contentsOf: $0) }
        out.append(top)
        fill()
        func column<T>(_ a: [T]) {
            a.withUnsafeBytes { out.append(contentsOf: $0) }
            fill()
        }
        column(t)
        column(read)
        column(c)
        column(w)
        column(long)
        column(f)
        out.append(contentsOf: x)
        out.append(contentsOf: y)
        return out
    }
}

/// The words of a message, clean: without the sign that stands for a picture and without blanks at both ends, and at most
/// 2,000 letters. Most texts are plain letters and go as they are; Foundation, which is slow, sees only those that may need
/// it. Adds them to x or y and says how long they are in JavaScript.
func addWords(_ p: UnsafeRawBufferPointer, to x: inout [UInt8], _ y: inout [UInt8]) -> (long: UInt32, plain: Bool) {
    var a = 0
    var b = p.count
    while a < b, p[a] == 32 || p[a] >= 9 && p[a] <= 13 { a += 1 }
    while b > a, p[b - 1] == 32 || p[b - 1] >= 9 && p[b - 1] <= 13 { b -= 1 }
    var units = 0
    var i = a
    var plain = b - a <= 2000
    while plain, i < b {  // valid UTF-8, as Swift would read it?
        let u = p[i]
        if u < 0x80 {
            plain = u != 0
            i += 1
            units += 1
            continue
        }
        let n = u >= 0xC2 && u <= 0xDF ? 2 : u >= 0xE0 && u <= 0xEF ? 3 : u >= 0xF0 && u <= 0xF4 ? 4 : 0
        guard n > 0, i + n <= b else {
            plain = false
            break
        }
        for k in 1..<n where p[i + k] & 0xC0 != 0x80 { plain = false }
        let v = p[i + 1]
        if u == 0xE0 && v < 0xA0 || u == 0xED && v > 0x9F || u == 0xF0 && v < 0x90 || u == 0xF4 && v > 0x8F { plain = false }
        if u == 0xEF, v == 0xBF, p[i + 2] == 0xBC { plain = false }  // the sign for a picture
        // at an end: it may be one of the other blanks
        if i == a || i + n == b, u == 0xC2 || u >= 0xE1 && u <= 0xE3 { plain = false }
        units += n == 4 ? 2 : 1
        i += n
    }
    if plain, units == b - a {
        x.append(contentsOf: p[a..<b])
        return (UInt32(units), true)
    }
    if plain {
        y.append(contentsOf: p[a..<b])
        return (UInt32(units), false)
    }
    var s = String(decoding: p.prefix { $0 != 0 }, as: UTF8.self).replacingOccurrences(of: "\u{FFFC}", with: "")
        .trimmingCharacters(in: .whitespacesAndNewlines)
    if s.utf8.count > 2000 { s = String(s.prefix(2000)) }
    let long = s.utf16.count
    if long == s.utf8.count {
        x.append(contentsOf: s.utf8)
        return (UInt32(long), true)
    }
    y.append(contentsOf: s.utf8)
    return (UInt32(long), false)
}
/// Where the words stand in an attributedBody, the form in which Messages keeps most texts: without a copy of it.
func words(in blob: UnsafeRawBufferPointer) -> UnsafeRawBufferPointer? {
    guard blob.count > 16, let hit = memmem(blob.baseAddress, blob.count, "NSString", 8) else { return nil }
    var p = UnsafeRawPointer(hit) - blob.baseAddress! + 8
    let from = p
    let n = blob.count
    while p < n, blob[p] != 0x2B {
        p += 1
        if p - from > 12 { return nil }
    }
    p += 1
    guard p < n else { return nil }
    var length = Int(blob[p])
    if length == 0x81 {
        guard p + 2 < n else { return nil }
        length = Int(blob[p + 1]) | Int(blob[p + 2]) << 8
        p += 3
    } else if length == 0x82 {
        guard p + 4 < n else { return nil }
        length = Int(blob[p + 1]) | Int(blob[p + 2]) << 8 | Int(blob[p + 3]) << 16 | Int(blob[p + 4]) << 24
        p += 5
    } else {
        p += 1
    }
    return length > 0 && p + length <= n ? UnsafeRawBufferPointer(rebasing: blob[p..<p + length]) : nil
}
func mark(_ s: UnsafeRawBufferPointer) -> UInt64 {
    s.reduce(14_695_981_039_346_656_037) { ($0 ^ UInt64($1)) &* 1_099_511_628_211 }
}  // FNV-1a: a guid in eight bytes

/// The next row of a query, or false at its end. Only SQLITE_DONE is the end: after anything else there are more texts, and
/// a year without them looks right and is wrong.
func nextRow(_ query: OpaquePointer?) throws -> Bool {
    let step = Tests.stops() ? SQLITE_IOERR : sqlite3_step(query)
    guard step == SQLITE_ROW || step == SQLITE_DONE else { throw unread(sqlite3_db_handle(query)) }
    return step == SQLITE_ROW
}
/// ChatDB.each for what a year is counted from. That one takes the rows that it got for all of them.
func eachRow(_ db: OpaquePointer, _ sql: String, _ body: (ChatDB.Row) -> Void) throws {
    var query: OpaquePointer?
    defer { sqlite3_finalize(query) }
    guard sqlite3_prepare_v2(db, sql, -1, &query, nil) == SQLITE_OK else { throw unread(db) }
    while try nextRow(query) { body(ChatDB.Row(statement: query)) }
}
func unread(_ db: OpaquePointer?) -> ChatDBError {
    .failed("i can't read all of your texts. your Mac says: \(String(cString: sqlite3_errmsg(db))).")
}  // the thread says it

/// The year is whole, or it is not told. Messages may write at the same moment, so a reading that the database broke off is
/// done once more.
func readYear(named: Bool = true) throws -> Data {
    do { return try readOnce(named: named) } catch ChatDBError.failed {
        usleep(300_000)
        return try readOnce(named: named)
    }
}
private func readOnce(named: Bool) throws -> Data {
    let started = Date()
    let cal = Calendar(identifier: .gregorian)
    let today = cal.dateComponents([.year, .month], from: Date())
    let thisYear = today.year ?? 0
    let season = (today.month ?? 1) >= 11 ? thisYear : thisYear - 1
    let db = try ChatDB.open(ChatDB.messagesPath)
    // in this order: looking for the names first would make macOS ask about Contacts at the very start
    let people = People.current()
    defer { sqlite3_close(db) }
    func start(_ y: Int) -> Double {
        (cal.date(from: DateComponents(year: y, month: 1, day: 1)) ?? .distantPast).timeIntervalSince1970 * 1000
    }
    func ms(_ raw: Int64) -> Double {
        ((raw > 1_000_000_000_000 ? Double(raw) / 1_000_000_000 : Double(raw)) + 978_307_200) * 1000
    }
    /// A second before a moment, in both units that Messages has used: nanoseconds now, seconds before 2017.
    func after(_ t: Double) -> String {
        let s = Int64(t / 1000) - 978_307_201
        return "(date >= \(s * 1_000_000_000) OR date BETWEEN \(s) AND 1000000000000)"
    }
    var columns = Set<String>()
    var handles: [Int64: String] = [:]
    var indexed = false
    try eachRow(db, "PRAGMA table_info(message)") { columns.insert($0.text(1) ?? "") }
    ChatDB.each(
        db,
        "SELECT 1 FROM pragma_index_list('message') l JOIN pragma_index_info(l.name) i WHERE i.seqno = 0 AND i.name = 'date' AND l.partial = 0"
    ) { _ in indexed = true }  // without an answer every row is looked at, which is only slower
    try eachRow(db, "SELECT ROWID, id FROM handle") { handles[$0.int(0)] = $0.text(1) ?? "" }
    final class Chat {
        let group: Bool, title: String, identifier: String?
        var name = "", id = "", at = -1
        init(_ g: Bool, _ t: String, _ i: String?) {
            group = g
            title = t
            identifier = i
        }
    }
    var chats: [Int64: Chat] = [:]
    var senders: [String: String] = [:]
    try eachRow(db, "SELECT ROWID, style, display_name, chat_identifier FROM chat") {
        chats[$0.int(0)] = Chat($0.int(1) == 43, $0.text(2) ?? "", $0.text(3))
    }
    lazy var members = ChatDB.participants(db)
    // no reactions and no "Ann left the group"
    let real = "coalesce(m.associated_message_type, 0) = 0 AND coalesce(m.item_type, 0) = 0"
    var oldest = Double.infinity  // the first text before the year, found on the way when every row is looked at
    var newest = 0.0
    // the last text there is. A later one than tomorrow has its date from a wrong clock, and src/stats.js does not count
    // it either
    let tomorrow = started.timeIntervalSince1970 * 1000 + 86_400_000
    struct Mark { let date: Int64, row: Int64, on: UInt64, type: Int, me: Bool, handle: Int64, laugh: Bool }

    /// The texts of a year, with the reactions on them: each is a row that points at a message, and it comes later than that.
    func pass(_ wanted: Int) throws -> (Year, [Mark]) {
        let from = start(wanted)
        let to = start(wanted + 1)
        var out = Year()
        var marks: [Mark] = []
        var last: Int64 = -1
        var statement: OpaquePointer?
        var join: OpaquePointer?
        func has(_ c: String) -> String { columns.contains(c) ? "m.\(c)" : "NULL" }
        // With an index on the date only the rows of the year are read. IN gives them in the order of their numbers,
        // without sorting whole messages. Without one every row is looked at, once.
        let sql = """
            SELECT m.ROWID, 0, m.date, m.is_from_me, m.handle_id, m.cache_has_attachments, m.associated_message_type, m.item_type, m.text, m.attributedBody, m.guid,
                   m.service = 'iMessage', \(has("date_read")), \(has("is_delivered")), \(has("associated_message_guid")), \(has("associated_message_emoji"))
            FROM message m \(indexed ? "WHERE m.ROWID IN (SELECT ROWID FROM message WHERE \(after(from)))" : "") ORDER BY m.ROWID
            """
        guard sqlite3_prepare_v2(db, sql, -1, &statement, nil) == SQLITE_OK,
            sqlite3_prepare_v2(db, "SELECT chat_id FROM chat_message_join WHERE message_id = ?1", -1, &join, nil) == SQLITE_OK
        else { throw unread(db) }
        defer {
            sqlite3_finalize(statement)
            sqlite3_finalize(join)
        }
        func chatsOf(_ row: Int64) throws -> [Int64] {  // almost always one
            sqlite3_reset(join)
            sqlite3_bind_int64(join, 1, row)
            var all: [Int64] = []
            while try nextRow(join) {
                let c = sqlite3_column_int64(join, 0)
                if chats[c] != nil { all.append(c) }
            }
            return all
        }
        func bytes(_ i: Int32) -> UnsafeRawBufferPointer {
            let p = sqlite3_column_blob(statement, i)
            return UnsafeRawBufferPointer(start: p, count: p == nil ? 0 : Int(sqlite3_column_bytes(statement, i)))
        }
        while try nextRow(statement) {
            let row = sqlite3_column_int64(statement, 0)
            let type = Int(sqlite3_column_int(statement, 6))
            let raw = sqlite3_column_int64(statement, 2)
            let mine = sqlite3_column_int(statement, 3) == 1
            let t = ms(raw).rounded()
            if t < from {  // only without an index
                if type == 0, sqlite3_column_int(statement, 7) == 0, raw > 0, t < oldest {
                    var said = bytes(8)
                    var x = [UInt8]()
                    var y = [UInt8]()
                    if said.isEmpty { said = words(in: bytes(9)) ?? said }
                    if sqlite3_column_int(statement, 5) != 0 || addWords(said, to: &x, &y).long > 0, try !chatsOf(row).isEmpty {
                        oldest = t
                    }
                }
                continue
            }
            if type >= 2000, type <= 3007 {
                // "p:0/GUID" for a part of a message, "bp:GUID" for a link.
                var on = bytes(14)
                if let cut = on.lastIndex(of: 47) { on = UnsafeRawBufferPointer(rebasing: on[(cut + 1)...]) }
                if on.starts(with: "bp:".utf8) { on = UnsafeRawBufferPointer(rebasing: on[3...]) }
                let emoji = type == 2006 ? sqlite3_column_text(statement, 15).map { String(cString: $0) } ?? "" : ""
                if on.count > 0 {
                    marks.append(
                        Mark(
                            date: raw, row: row, on: mark(on), type: type, me: mine, handle: sqlite3_column_int64(statement, 4),
                            laugh: emoji == "😂" || emoji == "🤣"))
                }
                continue
            }
            guard type == 0, sqlite3_column_int(statement, 7) == 0 else { continue }
            if t >= to {
                if t > newest, t < tomorrow, try !chatsOf(row).isEmpty { newest = t }
                continue
            }  // after the year: it only says how far the texts go
            var said = bytes(8)
            if said.isEmpty { said = words(in: bytes(9)) ?? said }
            for id in try chatsOf(row) {
                guard let chat = chats[id] else { continue }
                let size = addWords(said, to: &out.x, &out.y)
                if size.long == 0, sqlite3_column_int(statement, 5) == 0 { continue }
                if t > newest, t < tomorrow { newest = t }
                let handle = handles[sqlite3_column_int64(statement, 4)] ?? ""
                if chat.at < 0 {  // the first text in it
                    let identifier = chat.identifier ?? handle
                    if !chat.title.isEmpty {
                        chat.name = chat.title
                    } else if chat.group {
                        var seen = Set<String>()  // someone in the group by phone and by email is one person
                        let all = (members[id] ?? []).filter { seen.insert(people.threadID($0)).inserted }.map(people.first)
                        chat.name = all.prefix(4).joined(separator: ", ") + (all.count > 4 ? " +\(all.count - 4)" : "")
                    } else {
                        chat.name = people.name(identifier)
                    }
                    chat.id = chat.group ? String(id) : people.threadID(identifier)
                    chat.at =
                        out.index[chat.id]
                        ?? {
                            var one: [String: Any] = [
                                "id": chat.id, "name": chat.name, "handle": identifier, "group": chat.group,
                            ]
                            if chat.group {
                                one["unnamed"] = chat.title.isEmpty
                            } else {
                                let p = people[identifier]
                                one["saved"] = p != nil
                                one["first"] = p?.first
                            }
                            out.chats.append(one)
                            out.index[chat.id] = out.chats.count - 1
                            return out.chats.count - 1
                        }()
                }
                var who: Int32 = -1
                if chat.group, !mine {
                    let h = handle.isEmpty ? chat.identifier ?? handle : handle
                    let name = senders[h] ?? people.name(h)
                    senders[h] = name
                    who = Int32(out.name(name))
                }
                // When it was opened, by you or, with their read receipts on, by them. Only the newest text of an unread
                // batch has the time. "Delivered": an iMessage that arrived.
                var read = -1.0
                var flags: UInt8 = (mine ? 1 : 0) + (size.plain ? 0 : 4)
                if sqlite3_column_int(statement, 11) == 1 {
                    if !mine || sqlite3_column_int(statement, 13) == 1 { flags |= 2 }
                    let opened = sqlite3_column_int64(statement, 12)
                    let s = opened > 0 ? (ms(opened) - ms(raw)) / 1000 : -1
                    if s >= 0, s < 366 * 86400 { read = (s * 1000).rounded() }
                }
                if row == last {
                    out.f[out.f.count - 1] &= 5
                    out.read[out.read.count - 1] = -1
                }  // one message in two chats: the last one has them
                last = row
                out.t.append(t)
                out.read.append(read)
                out.c.append(UInt32(chat.at))
                out.w.append(who)
                out.long.append(size.long)
                out.f.append(flags)
                out.guid.append(mark(bytes(10)))
            }
        }
        for c in chats.values { c.at = -1 }
        return (out, marks)
    }
    /// The first text there is, from a moment on. A text without a date stands at the beginning of 2001.
    func first(from: String) throws -> Double? {
        var statement: OpaquePointer?
        var x = [UInt8]()
        var y = [UInt8]()
        guard
            sqlite3_prepare_v2(
                db,
                "SELECT m.date, m.text, m.attributedBody, m.cache_has_attachments FROM message m WHERE \(from) AND \(real) AND EXISTS (SELECT 1 FROM chat_message_join j JOIN chat c ON c.ROWID = j.chat_id WHERE j.message_id = m.ROWID) ORDER BY m.date",
                -1, &statement, nil) == SQLITE_OK
        else { throw unread(db) }
        defer { sqlite3_finalize(statement) }
        func bytes(_ i: Int32) -> UnsafeRawBufferPointer {
            let p = sqlite3_column_blob(statement, i)
            return UnsafeRawBufferPointer(start: p, count: p == nil ? 0 : Int(sqlite3_column_bytes(statement, i)))
        }
        while try nextRow(statement) {
            var said = bytes(1)
            if said.isEmpty { said = words(in: bytes(2)) ?? said }
            if sqlite3_column_int(statement, 3) != 0 || addWords(said, to: &x, &y).long > 0 {
                return ms(sqlite3_column_int64(statement, 0)).rounded()
            }
        }
        return nil
    }
    // The season's year, else the newest one with enough in it (the same rule as pickYear in src/stats.js).
    var (found, marks) = try pass(season)
    var chosen = season
    if found.t.count < 50 {
        var perYear: [Int: Int] = [:]
        try eachRow(
            db,
            "SELECT m.date, count(*) FROM message m JOIN chat_message_join j ON j.message_id = m.ROWID JOIN chat c ON c.ROWID = j.chat_id WHERE m.date > 0 AND \(real) AND (coalesce(m.text, '') <> '' OR m.attributedBody IS NOT NULL OR m.cache_has_attachments <> 0) GROUP BY m.date"
        ) { perYear[cal.component(.year, from: Date(timeIntervalSince1970: ms($0.int(0)) / 1000)), default: 0] += Int($0.int(1)) }
        perYear[season] = found.t.count  // counted already, and without bubbles that hold nothing
        let past = perYear.filter { $0.key <= thisYear }
        let best = past.filter { $0.value >= 50 }.keys.max() ?? past.max { ($0.value, $0.key) < ($1.value, $1.key) }?.key
        if let best, best != season {
            (found, marks) = try pass(best)
            chosen = best
        }
    }
    let since = try oldest < .infinity ? oldest : indexed || found.t.isEmpty ? first(from: "m.date > 0") ?? 0 : found.t.min() ?? 0
    // a text without a date is in no year, and says nothing about how old this Mac is
    // Changing a reaction or taking one back adds a row, so the last one of a person counts.
    struct Spot: Hashable { let i: Int, who: Int }
    let wanted = Set(marks.map(\.on))
    var at: [UInt64: Int] = [:]
    var last: [Spot: (k: Int, me: Bool, type: Int)] = [:]
    for (i, g) in found.guid.enumerated() where wanted.contains(g) { at[g] = i }
    for m in marks.sorted(by: { ($0.date, $0.row) < ($1.date, $1.row) }) {
        guard let i = at[m.on] else { continue }
        let spot = Spot(i: i, who: m.me ? -1 : found.name(people.name(handles[m.handle] ?? "")))
        if m.type >= 3000 {
            if last[spot]?.type == m.type - 1000 { last[spot] = nil }
            continue
        }  // taking back a sticker leaves the heart
        last[spot] = (m.laugh ? 3 : min(m.type - 2000, 6), m.me, m.type)
    }
    let re = last.sorted { ($0.key.i, $0.key.who) < ($1.key.i, $1.key.who) }
    var head: [String: Any] = [
        "n": found.t.count, "year": chosen, "since": since, "until": newest, "born": Me.born() ?? NSNull(), "names": found.names,
        "ri": re.map(\.key.i), "rk": re.map(\.value.k), "rm": re.map { $0.value.me ? "1" : "0" }.joined(),
        "rw": re.map(\.key.who),
        "stickers": (try? stickers(of: chosen, chats: found.index)).map { $0 as Any } ?? NSNull(),
        "earlier": since > 0 && since < start(chosen), "owner": NSFullUserName(), "chats": found.chats,
    ]
    if !named { head["contacts"] = false }
    head["seconds"] = Date().timeIntervalSince(started)
    return found.bytes(head)
}

/// The stickers you sent in a year, the most used first, five at most: sent on their own (type 0), put on a bubble (1000)
/// or used as a reaction (2007). Each time is a file of its own, so the pictures are compared: made small, two of them are
/// the same sticker when no spot of them differs by more than compression does. The spot matters: over the whole picture,
/// 😀 and 😄 are closer than two copies of one sticker. A picture that is no longer on this Mac is left out. None at all is
/// an empty list, and nil says that nobody can know:
/// the story tells somebody who never sent one, and must not say it to anybody else. An error of the database says the same
/// as nil: the texts are all there, so the year is told.
func stickers(of year: Int, chats: [String: Int]) throws -> [Any]? {
    // With only the folder of Messages allowed, its Attachments stay shut and its StickerCache opens. A count of that part
    // would make the wrong sticker the first.
    let attachments = Access.folder.appendingPathComponent("Attachments").path
    if access(attachments, F_OK) == 0, (try? FileManager.default.contentsOfDirectory(atPath: attachments)) == nil { return nil }
    let db = try ChatDB.open(ChatDB.messagesPath)
    defer { sqlite3_close(db) }
    let cal = Calendar(identifier: .gregorian)
    let people = People.current()
    var chatAt: [Int64: Int] = [:]
    var sent: [(path: String, chat: Int?)] = []
    var unseen = false
    try eachRow(db, "SELECT ROWID, style, chat_identifier FROM chat") { r in
        chatAt[r.int(0)] = chats[r.int(1) == 43 ? String(r.int(0)) : people.threadID(r.text(2) ?? "")]
    }
    try eachRow(
        db,
        """
        SELECT a.filename, m.date, j.chat_id FROM attachment a JOIN message_attachment_join x ON x.attachment_id = a.ROWID
        JOIN message m ON m.ROWID = x.message_id JOIN chat_message_join j ON j.message_id = m.ROWID
        WHERE a.is_sticker = 1 AND m.is_from_me = 1 AND m.associated_message_type IN (0, 1000, 2007) ORDER BY m.date DESC
        """
    ) { r in
        // the newest 4,000 of a year are enough
        guard sent.count < 4000, cal.component(.year, from: ChatDB.appleDate(r.int(1))) == year else { return }
        guard let path = r.text(0) else {
            unseen = true
            return
        }  // sent, but its picture never came to this Mac
        sent.append(((path as NSString).expandingTildeInPath, chatAt[r.int(2)]))
    }
    if sent.isEmpty { return unseen ? nil : [] }
    func small(_ path: String, _ side: Int) -> CGImage? {
        guard let source = CGImageSourceCreateWithURL(URL(fileURLWithPath: path) as CFURL, nil) else { return nil }
        return CGImageSourceCreateThumbnailAtIndex(
            source, 0,
            [
                kCGImageSourceCreateThumbnailFromImageAlways: true, kCGImageSourceCreateThumbnailWithTransform: true,
                kCGImageSourceThumbnailMaxPixelSize: side,
            ] as CFDictionary)
    }
    let side = 24
    let row = side * 4
    func print(_ path: String) -> [UInt8]? {  // 24 x 24 pixels, whatever the shape of the picture was
        guard let image = small(path, side * 4) else { return nil }
        var px = [UInt8](repeating: 0, count: side * side * 4)
        let ok = px.withUnsafeMutableBytes { b -> Bool in
            guard
                let c = CGContext(
                    data: b.baseAddress, width: side, height: side, bitsPerComponent: 8, bytesPerRow: row,
                    space: CGColorSpaceCreateDeviceRGB(), bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue)
            else { return false }
            c.interpolationQuality = .high
            c.draw(image, in: CGRect(x: 0, y: 0, width: side, height: side))
            return true
        }
        return ok ? px : nil
    }
    // Measured on Apple's emoji: copies (HEIC at 0.3 to 0.9, 120 to 512 pixels) differ by at most 7.8 a value in any 2 x 2
    // pixels, two different faces by 15 or more in at least one.
    func same(_ a: [UInt8], _ b: [UInt8]) -> Bool {
        a.withUnsafeBufferPointer { a in
            b.withUnsafeBufferPointer { b in
                for y in stride(from: 0, to: side, by: 2) {
                    for x in stride(from: 0, to: row, by: 8) {
                        var off = 0
                        for i in 0..<8 {
                            let p = y * row + x + i
                            let q = p + row
                            off += abs(Int(a[p]) - Int(b[p])) + abs(Int(a[q]) - Int(b[q]))
                        }
                        if off > 16 * 11 { return false }
                    }
                }
                return true
            }
        }
    }
    let paths = Array(Set(sent.map(\.path)))
    var prints = [[UInt8]?](repeating: nil, count: paths.count)
    let lock = NSLock()
    DispatchQueue.concurrentPerform(iterations: paths.count) { i in
        let p = print(paths[i])
        lock.lock()
        prints[i] = p
        lock.unlock()
    }
    let printOf = Dictionary(uniqueKeysWithValues: zip(paths, prints))
    var kinds: [(print: [UInt8], path: String, n: Int, to: [Int: Int])] = []
    for s in sent {
        guard let p = printOf[s.path] ?? nil else { continue }
        let k =
            kinds.firstIndex { same($0.print, p) }
            ?? {
                kinds.append((p, s.path, 0, [:]))
                return kinds.count - 1
            }()
        kinds[k].n += 1
        if let c = s.chat { kinds[k].to[c, default: 0] += 1 }
    }
    if kinds.isEmpty { return nil }  // sent, and none of the pictures is here any more
    return kinds.sorted { ($0.n, $1.path) > ($1.n, $0.path) }.prefix(5).compactMap { kind in
        guard let image = small(kind.path, 480),
            let png = NSBitmapImageRep(cgImage: image).representation(using: .png, properties: [:])
        else { return nil }
        return [
            "n": kind.n, "to": kind.to.sorted { ($0.value, $1.key) > ($1.value, $0.key) }.map { [$0.key, $0.value] },
            "png": png.base64EncodedString(),
        ]
    }
}

/// Your own card in Contacts.
enum Me {
    /// The first thing `read` finds on it. The column that marks it is one that newer versions have; without it there is nothing.
    static func card<T>(_ columns: String, where also: String, _ read: (URL, ChatDB.Row) -> T?) -> T? {
        for file in People.files {
            guard let db = try? ChatDB.open(file.path) else { continue }
            defer { sqlite3_close(db) }
            var out: T?
            ChatDB.each(
                db, "SELECT \(columns) FROM ZABCDRECORD WHERE ZCONTAINERWHERECONTACTISME IS NOT NULL AND (\(also)) LIMIT 1"
            ) { out = read(file, $0) }
            if let out { return out }
        }
        return nil
    }
    /// When you were born, in milliseconds since 1970: it picks your age for the rank. A birthday without a year says nothing.
    static func born() -> Double? {
        card("ZBIRTHDAY", where: "ZBIRTHDAY IS NOT NULL") { _, row in
            let date = Date(timeIntervalSinceReferenceDate: Double(row.int(0)))
            return Calendar(identifier: .gregorian).component(.year, from: date) > 1905 ? date.timeIntervalSince1970 * 1000 : nil
        }
    }
    /// Your photo: on that card, else on one that Contacts has linked to it, else the one Messages has for a number or an
    /// address on it.
    /// Never by name: a father and a son can share one.
    static func photo() -> Data? {
        let has = "ZTHUMBNAILIMAGEDATA IS NOT NULL OR ZIMAGEDATA IS NOT NULL"
        if let own = card("Z_PK", where: has, { People.cardPhoto($0, $1.int(0)) }) { return own }
        if let link = card("ZLINKID", where: "ZLINKID IS NOT NULL", { $1.text(0) }),
            link.range(of: "^[A-Za-z0-9:_-]+$", options: .regularExpression) != nil
        {
            for file in People.files {
                guard let db = try? ChatDB.open(file.path) else { continue }
                var at: Int64?
                ChatDB.each(db, "SELECT Z_PK FROM ZABCDRECORD WHERE ZLINKID = '\(link)' AND (\(has)) LIMIT 1") { at = $0.int(0) }
                sqlite3_close(db)
                if let at, let photo = People.cardPhoto(file, at) { return photo }
            }
        }
        let handles: [String] =
            card("Z_PK", where: "1") { (file, row) -> [String]? in
                guard let db = try? ChatDB.open(file.path) else { return nil }
                defer { sqlite3_close(db) }
                var out: [String] = []
                for sql in ["SELECT ZFULLNUMBER FROM ZABCDPHONENUMBER", "SELECT ZADDRESS FROM ZABCDEMAILADDRESS"] {
                    ChatDB.each(db, "\(sql) WHERE ZOWNER = \(row.int(0))") {
                        if let h = $0.text(0) { out.append(h.contains("@") ? h.lowercased() : People.number(h).digits) }
                    }
                }
                return out
            } ?? []
        let shared = People.sharedPhotos()
        return handles.lazy.compactMap { shared[$0] }.first.flatMap { try? Data(contentsOf: $0) }
    }
}
