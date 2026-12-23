import Foundation
import SQLite3

// Opens the database of Messages, and those of Contacts, for reading only.

enum ChatDBError: Error, CustomStringConvertible {
    case noAccess(String)
    case failed(String)
    var description: String {
        switch self {
        case .noAccess(let path): return "No access to \(path)."
        case .failed(let message): return message
        }
    }
}

struct ChatDB {
    /// From the list of users: the other ways ask a variable first.
    static let home = URL(fileURLWithPath: String(cString: getpwuid(getuid()).pointee.pw_dir))
    #if WRAPPED_TEST
        static let messagesPath = Tests.madeUp("WRAPPED_CHAT_DB")
        static let addressBookRoot = URL(fileURLWithPath: Tests.madeUp("WRAPPED_ADDRESSBOOK"))
    #else
        static let messagesPath = home.appendingPathComponent("Library/Messages/chat.db").path
        static let addressBookRoot = home.appendingPathComponent("Library/Application Support/AddressBook")
    #endif

    /// Opens a database for reading. Only one in the folders of Messages and Contacts, which macOS guards, or the cards in
    /// memory. Where other programs can write, one could put a link in the place of a file beside the database, and SQLite
    /// would write into your texts: it empties the small file "-shm" there, also when it only reads.
    static func open(_ path: String) throws -> OpaquePointer {
        guard
            [(messagesPath as NSString).deletingLastPathComponent + "/", addressBookRoot.path + "/", Names.inMemory].contains(
                where: path.hasPrefix), !path.contains("/../")
        else { throw ChatDBError.noAccess(path) }
        var db: OpaquePointer?
        let uri = "file:\(path)?mode=ro&immutable=0"
        guard sqlite3_open_v2(uri, &db, SQLITE_OPEN_READONLY | SQLITE_OPEN_URI, nil) == SQLITE_OK, let db else {
            throw ChatDBError.noAccess(path)
        }
        // temp_store: what SQLite sorts stays out of /var/tmp, where every program can look.
        if sqlite3_exec(db, "PRAGMA temp_store = MEMORY; SELECT count(*) FROM sqlite_master", nil, nil, nil) != SQLITE_OK {
            sqlite3_close(db)
            throw ChatDBError.noAccess(path)
        }
        return db
    }

    /// +14165550199 -> +1 416-555-0199 for numbers with no contact name.
    static func pretty(_ handle: String) -> String {
        let d = handle.filter(\.isNumber)
        guard handle.hasPrefix("+1") || d.count == 10, d.count == 10 || (d.count == 11 && d.hasPrefix("1")) else { return handle }
        let n = Array(d.suffix(10))
        return "+1 \(String(n[0..<3]))-\(String(n[3..<6]))-\(String(n[6...]))"
    }

    static func digits(_ s: String) -> String {
        let d = s.filter(\.isNumber)
        return d.count > 10 ? String(d.suffix(10)) : d
    }

    struct Row {
        let statement: OpaquePointer?
        func int(_ i: Int32) -> Int64 { sqlite3_column_int64(statement, i) }
        func text(_ i: Int32) -> String? { sqlite3_column_text(statement, i).map { String(cString: $0) } }
        func data(_ i: Int32) -> Data? {
            sqlite3_column_blob(statement, i).map { Data(bytes: $0, count: Int(sqlite3_column_bytes(statement, i))) }
        }
    }

    /// Runs a query and hands over each row. A query this database cannot run gives no rows.
    static func each(_ db: OpaquePointer, _ sql: String, _ body: (Row) -> Void) {
        var statement: OpaquePointer?
        guard sqlite3_prepare_v2(db, sql, -1, &statement, nil) == SQLITE_OK else { return }
        defer { sqlite3_finalize(statement) }
        while sqlite3_step(statement) == SQLITE_ROW { body(Row(statement: statement)) }
    }

    /// Chat ROWID -> the phone numbers and emails in it (without mine).
    static func participants(_ db: OpaquePointer) -> [Int64: [String]] {
        var out: [Int64: [String]] = [:]
        each(db, "SELECT chj.chat_id, h.id FROM chat_handle_join chj JOIN handle h ON h.ROWID = chj.handle_id") { row in
            if let h = row.text(1) { out[row.int(0), default: []].append(h) }
        }
        return out
    }

    static func appleDate(_ raw: Int64) -> Date {
        let seconds = raw > 1_000_000_000_000 ? Double(raw) / 1_000_000_000 : Double(raw)
        return Date(timeIntervalSinceReferenceDate: seconds)
    }
}
