// Writes the made-up sample year into a real-looking chat.db and Contacts file, with the mess a real Mac has around it:
// one person on a phone number, an email and SMS; an unsaved number; verification codes; a robot; reactions stored as rows
// and as text; group events; messages whose text is only in attributedBody; pictures without text; last year's texts.
// It returns what the app should find, counted straight from the same list.
import { DatabaseSync } from "node:sqlite";
import { mkdirSync, rmSync, writeFileSync } from "node:fs";
import { deflateSync } from "node:zlib";
import { join } from "node:path";
import { sampleMessages, sampleYear } from "../src/sample.js";

const EPOCH = 978307200000;
export const CONTACTS = {
  Maya: ["Maya", "Chen"],
  Jordan: ["Jordan", "Blake"],
  Theo: ["Theo", "Varga"],
  Priya: ["Priya", "Nair"],
  Sam: ["Sam", "Okafor"],
  Mom: ["Mom", null],
  Leo: ["Leo", "Brandt"],
  Dev: ["Dev", "Kapoor"],
  Nina: ["Nina", "Sato"],
  Cal: ["Cal", "Reyes"],
  Omar: ["Omar", "Haddad"],
  Kit: ["Kit", "Lund"],
  Ruth: ["Ruth", "Adler"],
  Ines: ["Ines", "Duarte"],
  Abe: ["Abe", "Stein"],
  Noor: ["Noor", "Aziz"],
  Vik: ["Vik", "Rao"],
};
/** Names, groups and words from texts of the made-up year. None of them may be drawn on a picture that hides names and texts. */
export const HIDES = [
  "Maya",
  "Jordan",
  "Theo",
  "Priya",
  "Sam",
  "Leo",
  "Roomies",
  "HELLO",
  "hey",
  "you up",
  "blink twice",
  "catch up",
  "which one",
  "coming saturday",
  "gremlin",
  "goalkeeper",
  "Nina",
  "Soccer",
  "desk",
  "stranger",
  "parking",
  "Mom",
  "Dev",
  "in my defense",
  "haha sorry",
  "new phone",
  "ok guess",
  "goodnight then",
  "good morning",
  "did you see",
  "it was huge",
  "ok so you're",
  "with no service",
]; // of a long text its first words: a bubble breaks it into lines
const full = (n) => CONTACTS[n].filter(Boolean).join(" ");

/**
 * A small PNG: a disc of one color with a dark dot. level: how hard it is packed, so that one picture makes different
 * files.
 * wink: a second dot, for another picture that is almost the same, like two faces of one set. rgb can also be the whole
 * picture: the color of each of its 96 x 96 points.
 */
function png(rgb, level, wink) {
  const n = 96;
  const raw = Buffer.alloc((n * 4 + 1) * n);
  const crc = (b) => {
    let c = ~0;
    for (const x of b) {
      c ^= x;
      for (let k = 0; k < 8; k++) c = (c >>> 1) ^ (0xedb88320 & -(c & 1));
    }
    return ~c >>> 0;
  };
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      const d = Math.hypot(x - 48, y - 48);
      const e = Math.hypot(x - 34, y - 36);
      const at = y * (n * 4 + 1) + 1 + x * 4;
      raw.set(
        typeof rgb === "function"
          ? rgb(x, y)
          : d > 46
            ? [0, 0, 0, 0]
            : e < 8 || (wink && Math.hypot(x - 62, y - 36) < 6)
              ? [20, 20, 20, 255]
              : [...rgb, 255],
        at,
      );
    }
  const part = (type, data) => {
    const b = Buffer.concat([Buffer.from(type, "latin1"), data]);
    const len = Buffer.alloc(4);
    const sum = Buffer.alloc(4);
    len.writeUInt32BE(data.length);
    sum.writeUInt32BE(crc(b));
    return Buffer.concat([len, b, sum]);
  };
  const head = Buffer.alloc(13);
  head.writeUInt32BE(n, 0);
  head.writeUInt32BE(n, 4);
  head.set([8, 6, 0, 0, 0], 8);
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    part("IHDR", head),
    part("IDAT", deflateSync(raw, { level })),
    part("IEND", Buffer.alloc(0)),
  ]);
}

/**
 * What macOS keeps where the photo of the Apple Account belongs, as long as it has none: white initials on an even gray,
 * round, with a thin light edge.
 */
export const INITIALS = png((x, y) => {
  const d = Math.hypot(x - 47.5, y - 47.5);
  const gray = Math.round(98 - (37 * y) / 96);
  return d > 48
    ? [0, 0, 0, 0]
    : d > 46.5
      ? [130, 130, 130, 255]
      : y >= 32 && y < 65 && ((x >= 30 && x < 37) || (x >= 58 && x < 65))
        ? [255, 255, 255, 255]
        : [gray, gray, gray, 255];
}, 6);

/**
 * A year the way the Mac app sends it to the page (readYear in mac/Year.swift). texts: [{ t, me, text, c: chat, w: sender,
 * read, dl }].
 */
export function yearBytes(head, texts) {
  const enc = new TextEncoder();
  const plain = (m) => /^[\0-\x7f]*$/.test(m.text);
  const words = (list) => enc.encode(list.map((m) => m.text).join(""));
  const x = words(texts.filter(plain));
  const column = (Kind, f) => new Uint8Array(Kind.from(texts, f).buffer);
  const top = enc.encode(
    JSON.stringify({ names: [], ri: [], rk: [], rm: "", rw: [], ...head, n: texts.length, plain: x.length }),
  );
  const parts = [
    Buffer.concat([new Uint8Array(new Uint32Array([0, top.length]).buffer), top]),
    column(Float64Array, (m) => m.t),
    column(Float64Array, (m) => m.read ?? -1),
    column(Uint32Array, (m) => m.c ?? 0),
    column(Int32Array, (m) => m.w ?? -1),
    column(Uint32Array, (m) => m.text.length),
    column(Uint8Array, (m) => (m.me ? 1 : 0) + (m.dl ? 2 : 0) + (plain(m) ? 0 : 4)),
  ];
  return new Uint8Array(
    Buffer.concat([...parts.flatMap((p) => [p, new Uint8Array(-p.length & 7)]), x, words(texts.filter((m) => !plain(m)))]),
  ).buffer;
}

export function makeFixture(dir, { times = 1, only = null, year = sampleYear(), born = null, linked = false } = {}) {
  rmSync(dir, { recursive: true, force: true });
  mkdirSync(join(dir, "AddressBook"), { recursive: true });
  const db = new DatabaseSync(join(dir, "chat.db"));
  db.exec(`PRAGMA journal_mode=DELETE; PRAGMA synchronous=OFF;
    CREATE TABLE handle (ROWID INTEGER PRIMARY KEY AUTOINCREMENT, id TEXT NOT NULL, country TEXT, service TEXT NOT NULL);
    CREATE TABLE chat (ROWID INTEGER PRIMARY KEY AUTOINCREMENT, guid TEXT UNIQUE NOT NULL, style INTEGER, properties BLOB, chat_identifier TEXT, service_name TEXT, display_name TEXT);
    CREATE TABLE message (ROWID INTEGER PRIMARY KEY AUTOINCREMENT, guid TEXT UNIQUE NOT NULL, text TEXT, handle_id INTEGER DEFAULT 0, attributedBody BLOB, service TEXT, date INTEGER, is_from_me INTEGER DEFAULT 0, cache_has_attachments INTEGER DEFAULT 0, item_type INTEGER DEFAULT 0, associated_message_type INTEGER DEFAULT 0, associated_message_guid TEXT, associated_message_emoji TEXT, date_read INTEGER DEFAULT 0, is_delivered INTEGER DEFAULT 0);
    CREATE TABLE chat_handle_join (chat_id INTEGER, handle_id INTEGER, UNIQUE(chat_id, handle_id));
    CREATE TABLE chat_message_join (chat_id INTEGER, message_id INTEGER, message_date INTEGER DEFAULT 0, PRIMARY KEY (chat_id, message_id));
    CREATE TABLE chat_recoverable_message_join (chat_id INTEGER, message_id INTEGER, delete_date INTEGER, ck_sync_state INTEGER DEFAULT 0, PRIMARY KEY (chat_id, message_id));
    CREATE TABLE attachment (ROWID INTEGER PRIMARY KEY AUTOINCREMENT, guid TEXT, filename TEXT, mime_type TEXT, transfer_name TEXT, total_bytes INTEGER DEFAULT 0, is_sticker INTEGER DEFAULT 0);
    CREATE TABLE message_attachment_join (message_id INTEGER, attachment_id INTEGER);
    CREATE INDEX cmj ON chat_message_join(message_id);`);
  const contacts = new DatabaseSync(join(dir, "AddressBook", "AddressBook-v22.abcddb"));
  contacts.exec(`CREATE TABLE ZABCDRECORD (Z_PK INTEGER PRIMARY KEY, ZTITLE TEXT, ZFIRSTNAME TEXT, ZMIDDLENAME TEXT, ZLASTNAME TEXT, ZSUFFIX TEXT, ZNICKNAME TEXT, ZORGANIZATION TEXT, ZLINKID TEXT, ZDISPLAYFLAGS INTEGER DEFAULT 0, ZTHUMBNAILIMAGEDATA BLOB, ZIMAGEDATA BLOB);
    CREATE TABLE ZABCDPHONENUMBER (Z_PK INTEGER PRIMARY KEY, ZOWNER INTEGER, ZFULLNUMBER TEXT); CREATE TABLE ZABCDEMAILADDRESS (Z_PK INTEGER PRIMARY KEY, ZOWNER INTEGER, ZADDRESS TEXT);`);
  if (born) {
    // the reader's own card, which newer versions of Contacts mark
    contacts.exec(
      "ALTER TABLE ZABCDRECORD ADD COLUMN ZCONTAINERWHERECONTACTISME INTEGER; ALTER TABLE ZABCDRECORD ADD COLUMN ZBIRTHDAY TIMESTAMP;",
    );
    contacts
      .prepare(
        "INSERT INTO ZABCDRECORD (Z_PK, ZFIRSTNAME, ZLASTNAME, ZCONTAINERWHERECONTACTISME, ZBIRTHDAY, ZTHUMBNAILIMAGEDATA) VALUES (900, 'Alex', 'Kim', 1, ?, ?)",
      )
      .run((born - EPOCH) / 1000, linked ? null : Buffer.concat([Buffer.from([1]), png([90, 200, 120], 6)]));
    if (linked) {
      contacts.exec(
        "INSERT INTO ZABCDRECORD (Z_PK, ZFIRSTNAME) VALUES (901, 'Al'); UPDATE ZABCDRECORD SET ZLINKID = 'me:1' WHERE Z_PK >= 900;",
      );
      contacts
        .prepare("UPDATE ZABCDRECORD SET ZTHUMBNAILIMAGEDATA = ? WHERE Z_PK = 901")
        .run(Buffer.concat([Buffer.from([1]), png([90, 200, 120], 6)]));
    } // the photo is on the card of another account
  }
  const handle = (id, service = "iMessage") =>
    Number(db.prepare("INSERT INTO handle (id, service) VALUES (?, ?)").run(id, service).lastInsertRowid);
  let g = 0;
  const chat = (ident, members, { name = "", service = "iMessage" } = {}) => {
    const group = members.length > 1;
    const id = Number(
      db
        .prepare("INSERT INTO chat (guid, style, chat_identifier, service_name, display_name) VALUES (?, ?, ?, ?, ?)")
        .run(`${service};${group ? "+" : "-"};${ident}`, group ? 43 : 45, ident, service, name).lastInsertRowid,
    );
    for (const m of members) db.prepare("INSERT INTO chat_handle_join VALUES (?, ?)").run(id, m);
    return id;
  };
  const phone = {};
  const routes = {};
  Object.keys(CONTACTS).forEach((n, i) => {
    const num = `+1416555${String(100 + i).padStart(4, "0")}`;
    const [first, last] = CONTACTS[n];
    phone[n] = handle(num);
    contacts.prepare("INSERT INTO ZABCDRECORD (Z_PK, ZFIRSTNAME, ZLASTNAME) VALUES (?, ?, ?)").run(i + 1, first, last);
    contacts
      .prepare("INSERT INTO ZABCDPHONENUMBER (ZOWNER, ZFULLNUMBER) VALUES (?, ?)")
      .run(i + 1, `(416) 555-${String(100 + i).padStart(4, "0")}`);
    routes[n] = [[chat(num, [phone[n]]), phone[n]]];
  });
  // Maya and Jordan have a photo: a byte that says "here it is", then the picture.
  for (const [i, rgb] of [
    [1, [200, 60, 60]],
    [2, [60, 90, 200]],
  ])
    contacts
      .prepare("UPDATE ZABCDRECORD SET ZTHUMBNAILIMAGEDATA = ? WHERE Z_PK = ?")
      .run(Buffer.concat([Buffer.from([1]), png(rgb, 6)]), i);
  // Maya writes from her phone, her email and by SMS: three chats, one person.
  contacts.prepare("INSERT INTO ZABCDEMAILADDRESS (ZOWNER, ZADDRESS) VALUES (1, 'Maya.Chen@example.com')").run();
  const mail = handle("maya.chen@example.com");
  const sms = handle("+14165550100", "SMS");
  routes.Maya.push([chat("maya.chen@example.com", [mail]), mail], [chat("+14165550100", [sms], { service: "SMS" }), sms]);
  routes.Roomies = [[chat("chat100", [phone.Dev, phone.Nina, phone.Cal], { name: "Roomies" })]];
  routes["Soccer (no drama)"] = [
    [
      chat(
        "chat200",
        ["Omar", "Kit", "Ruth", "Ines", "Abe", "Noor", "Vik"].map((n) => phone[n]),
        { name: "Soccer (no drama)" },
      ),
    ],
  ];
  const stranger = handle("+14165550199");
  const code = handle("262966", "SMS");
  const bank = handle("urn:biz:0b0b-fake");
  routes["+1 416-555-0199"] = [[chat("+14165550199", [stranger]), stranger]];
  routes["262966"] = [[chat("262966", [code], { service: "SMS" }), code]];
  routes.Bank = [[chat("urn:biz:0b0b-fake", [bank], { name: "First Harbour Bank" }), bank]];
  routes["Leo, Nina, Kit"] = [[chat("chat300", [phone.Leo, phone.Nina, phone.Kit])]];

  const body = (text) => {
    const b = Buffer.from(text);
    const n =
      b.length < 0x80
        ? Buffer.from([b.length])
        : Buffer.concat([Buffer.from([0x81]), Buffer.from(Uint16Array.of(b.length).buffer)]);
    return Buffer.concat([
      Buffer.from(
        "\x04\x0bstreamtyped\x81\xe8\x03\x84\x01@\x84\x84\x84\x12NSAttributedString\x00\x84\x84\x08NSObject\x00\x85\x92\x84\x84\x84\x08NSString\x01\x94\x84\x01+",
        "latin1",
      ),
      n,
      b,
      Buffer.from("\x86\x84\x02iI\x01", "latin1"),
    ]);
  };
  const add = db.prepare(
    "INSERT INTO message (guid, text, attributedBody, handle_id, date, is_from_me, cache_has_attachments, item_type, associated_message_type, date_read, is_delivered, service) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)",
  );
  const link = db.prepare("INSERT INTO chat_message_join VALUES (?, ?, ?)");
  const bin = db.prepare("INSERT INTO chat_recoverable_message_join (chat_id, message_id, delete_date) VALUES (?, ?, ?)");
  let deleted = false;
  // what somebody deletes stays in the database for a while, in the other table: "Recently Deleted"
  const join2 = (...row) => (deleted ? bin : link).run(...row);
  const put = (route, m, o = {}) => {
    const date = BigInt(Math.round(m.t - EPOCH)) * 1000000n;
    const bodyOnly = o.bodyOnly ?? g % 3 === 0;
    const id = add.run(
      `F-${++g}`,
      bodyOnly ? null : m.text,
      bodyOnly && m.text != null ? body(m.text) : null,
      m.me ? 0 : (o.sender ?? route[1] ?? 0),
      date,
      m.me ? 1 : 0,
      o.files ? 1 : 0,
      o.item ?? 0,
      o.reaction ?? 0,
      m.read ? BigInt(Math.round(m.read - EPOCH)) * 1000000n : 0,
      m.me && m.dl !== false ? 1 : 0,
      m.dl === false ? "SMS" : "iMessage",
    ).lastInsertRowid;
    join2(route[0], id, date);
    return `F-${g}`;
  };
  // A reaction is a row of its own that points at the message. People change their mind: the first of some is replaced, and
  // some are taken back. Only what stands at the end may count.
  const KIND = { heart: 2000, like: 2001, dislike: 2002, haha: 2003, bang: 2004, what: 2005 };
  const ra = db.prepare(
    "INSERT INTO message (guid, text, handle_id, date, is_from_me, associated_message_type, associated_message_guid, associated_message_emoji, service) VALUES (?,?,?,?,?,?,?,?,'iMessage')",
  );
  let nr = 0;
  let laugh = 2003; // laugh: how the last haha was written, since taking it back is that number plus 1000
  const reactTo = (route, guid, m) => {
    for (const x of m.re || []) {
      const sender = x.me ? 0 : m.group ? phone[x.who] : route[1];
      const row = (type, s, emoji = null) => {
        const date = BigInt(Math.round(m.t + s * 1000 - EPOCH)) * 1000000n;
        const id = ra.run(`R-${++nr}`, "Reacted", sender, date, x.me ? 1 : 0, type, `p:0/${guid}`, emoji).lastInsertRowid;
        join2(route[0], id, date);
      };
      if (nr % 7 === 0) row(2000, 5);
      if (nr % 11 === 0) {
        row(2001, 6);
        row(3001, 7);
      }
      if (x.k === "haha" && nr % 5 === 0) row((laugh = 2006), 9, "😂");
      else row((laugh = KIND[x.k]), 9);
    }
    if (g % 50 === 0 && !m.re) {
      const s = { ...m, re: [{ k: "haha", me: !m.me, who: "Dev" }] };
      if (!m.group) {
        reactTo(route, guid, s);
        ra.run(
          `R-${++nr}`,
          "Removed",
          m.me ? route[1] : 0,
          BigInt(Math.round(m.t + 60000 - EPOCH)) * 1000000n,
          m.me ? 0 : 1,
          laugh + 1000,
          `p:0/${guid}`,
          laugh === 2006 ? "😂" : null,
        );
      }
    }
  };

  let list = sampleMessages(year);
  if (only) list = list.filter((m) => only(m));
  const expect = [];
  db.exec("BEGIN");
  for (let k = 0; k < times; k++)
    list.forEach((m, i) => {
      const r = routes[m.chat];
      const known = CONTACTS[m.chat];
      const route = r[(i >> 4) % r.length];
      const guid = put(route, k ? { ...m, t: m.t + k * 997 } : m, m.group ? { sender: phone[m.who] } : {});
      if (!k) reactTo(route, guid, m);
      expect.push({
        ...m,
        re: k ? undefined : m.re?.map((x) => ({ ...x, who: x.who && full(x.who) })),
        who: m.group && m.who ? full(m.who) : m.who,
        t: k ? m.t + k * 997 : m.t,
        chat: known ? full(m.chat) : m.chat,
        chatId: known ? `p:${full(m.chat)}` : m.chat,
      });
    });
  if (!only) {
    const at = (mo, d, h, m = 0) => new Date(year, mo - 1, d, h, m).getTime();
    const extra = (name, me, t, text, o = {}) => {
      put(routes[name][0], { t, me, text }, o);
      expect.push({ t, me, chat: name, chatId: name, group: !!o.group, text: text ?? "", handle: o.handle });
    };
    for (let i = 0; i < 30; i++)
      extra("+1 416-555-0199", i % 2 === 0, at(5, 1 + (i % 28), 15, i), i % 2 ? "is it still for sale" : "yes it is");
    for (let i = 0; i < 300; i++)
      extra("262966", false, at(1 + (i % 12), 1 + (i % 28), 11, i % 60), "G-482913 is your verification code");
    for (let i = 0; i < 40; i++) extra("Bank", false, at(1 + (i % 12), 3, 9), "Your statement is ready");
    for (let i = 0; i < 24; i++)
      extra("Leo, Nina, Kit", i % 2 === 0, at(6, 1 + i, 12), "https://www.example.com/lol/lol/lol", {
        group: true,
        sender: phone.Kit,
      });
    for (let i = 0; i < 50; i++) {
      const t = at(7, 1 + (i % 28), 13, i);
      put(routes.Maya[0], { t, me: true, text: null }, { files: true, bodyOnly: false });
      expect.push({ t, me: true, chat: full("Maya"), chatId: `p:${full("Maya")}`, group: false, text: "" });
    } // pictures
    // Stickers. The same picture comes as a new file with a new name each time; some are put on a bubble or used as a reaction.
    const pic = db.prepare(
      "INSERT INTO attachment (guid, filename, mime_type, transfer_name, is_sticker) VALUES (?, ?, 'image/png', 'sticker.png', 1)",
    );
    const tie = db.prepare("INSERT INTO message_attachment_join VALUES (?, ?)");
    const stick = (name, rgb, t, me, type, i, wink) => {
      const file = join(dir, `sticker-${i}.png`);
      writeFileSync(file, png(rgb, (i % 9) + 1, wink));
      const guid = put(
        routes[name][0],
        { t, me, text: type ? "sticker" : null },
        { files: true, bodyOnly: false, reaction: type, sender: phone.Dev },
      );
      tie.run(db.prepare("SELECT ROWID FROM message WHERE guid = ?").get(guid).ROWID, pic.run(`S-${i}`, file).lastInsertRowid);
      if (!type)
        expect.push({
          t,
          me,
          chat: CONTACTS[name] ? full(name) : name,
          chatId: CONTACTS[name] ? `p:${full(name)}` : name,
          group: !CONTACTS[name],
          who: me ? "" : full("Dev"),
          text: "",
          dl: true,
        });
    };
    for (let i = 0; i < 9; i++)
      stick(i < 6 ? "Maya" : "Roomies", [250, 200, 60], at(5, 2 + i, 15), true, [0, 1000, 2007][i % 3], i);
    // almost the same picture, four times
    for (let i = 9; i < 13; i++) stick("Maya", [250, 200, 60], at(6, i, 15), true, 0, i, true);
    for (let i = 13; i < 33; i++) stick("Maya", [250, 200, 60], at(7, i - 10, 15), false, 0, i); // theirs
    // last year
    for (let i = 33; i < 43; i++) stick("Maya", [240, 90, 90], new Date(year - 1, 5, i - 30, 15).getTime(), true, 1000, i);
    // Rows that are not texts: reactions, reactions as text, group events, and last year.
    for (let i = 0; i < 200; i++)
      put(routes.Maya[0], { t: at(8, 1 + (i % 28), 10, i % 60), me: i % 2 === 0, text: "Loved “lol”" }, { reaction: 2000 });
    for (let i = 0; i < 20; i++) {
      const m = { t: at(8, 1 + i, 10), me: false, text: "Laughed at “dishes”" };
      put(routes.Roomies[0], m, { sender: phone.Dev });
      expect.push({ ...m, who: full("Dev"), chat: "Roomies", chatId: "Roomies", group: true });
    }
    for (let i = 0; i < 20; i++)
      put(routes.Roomies[0], { t: at(9, 1 + i, 10), me: false, text: null }, { item: 1, bodyOnly: false });
    for (let i = 0; i < 500; i++)
      put(routes.Leo[0], { t: new Date(year - 1, i % 12, 1 + (i % 28), 12).getTime(), me: i % 2 === 0, text: "happy new year" });
  }
  // Deleted: a whole conversation with somebody who has no other, and some texts out of one that is still there, with
  // reactions, read times and stickers. Nothing of it may count.
  if (!only) {
    deleted = true;
    const t = (i) => new Date(year, i % 11, 2 + (i % 25), 13, i % 60).getTime();
    const gone = [
      db
        .prepare(
          "INSERT INTO chat (guid, style, chat_identifier, service_name) VALUES ('iMessage;-;+14165550177', 45, '+14165550177', 'iMessage')",
        )
        .run().lastInsertRowid,
      db.prepare("INSERT INTO handle (id, service) VALUES ('+14165550177', 'iMessage')").run().lastInsertRowid,
    ];
    for (let i = 0; i < 6000; i++) {
      const route = i % 10 ? gone : routes.Maya[0];
      const m = {
        t: t(i),
        me: i % 3 > 0,
        text: "deleteme",
        read: i % 2 ? t(i) + 9000 : undefined,
        re: i % 4 ? undefined : [{ k: "heart", me: i % 3 === 0, who: "Dev" }],
      };
      reactTo(route, put(route, m), m);
    }
    const file = join(dir, "sticker-gone.png");
    writeFileSync(file, png([250, 10, 200], 3));
    for (let i = 0; i < 40; i++) {
      const guid = put(gone, { t: t(i), me: true, text: null }, { files: true, bodyOnly: false });
      db.prepare("INSERT INTO message_attachment_join VALUES (?, ?)").run(
        db.prepare("SELECT ROWID FROM message WHERE guid = ?").get(guid).ROWID,
        db
          .prepare(
            "INSERT INTO attachment (guid, filename, mime_type, transfer_name, is_sticker) VALUES (?, ?, 'image/png', 'sticker.png', 1)",
          )
          .run(`gone-${i}`, file).lastInsertRowid,
      );
    }
    deleted = false;
  }
  db.exec("COMMIT");
  db.close();
  contacts.close();
  return {
    db: join(dir, "chat.db"),
    contacts: join(dir, "AddressBook"),
    messages: expect,
    year,
    stickers: only
      ? []
      : [
          {
            n: 9,
            to: [
              { id: `p:${full("Maya")}`, n: 6 },
              { id: "Roomies", n: 3 },
            ],
          },
        ],
  };
}

if (process.argv[1]?.endsWith("fixture.mjs")) {
  const f = makeFixture(process.argv[2], { times: Number(process.argv[3] || 1) });
  console.log(f.db, f.messages.length, "messages in", f.year);
}
