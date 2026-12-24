# Security

Please report a problem in private: open the [Security tab](https://github.com/jstncg/imsg-wrapped/security) and click **Report a vulnerability**. Only I see it. You get an answer within a few days.

These are the worst things that could go wrong. If you find one, I want to know today:

- A text, a name or a number leaves the Mac without a click of yours.
- A picture or a video shows a name or a text while names are hidden.
- Another program gets to your messages through imsg wrapped.
- imsg wrapped writes to the database of Messages or to your contacts.
- A text that somebody sent you makes imsg wrapped run something, open something or go online.

## What you should know before you trust it

- **Full Disk Access is a big permission.** It opens more than your texts. Up to macOS 27.2 the app asks for it, and from 27.3 on only for the Messages folder and Contacts. You need it only to see your year, so turn it off in System Settings when you are done.
- **The app has no code that calls the internet.** Its window shows a small web page, which is a part of the program. That page may load only what is in the app, and it can open no other address (`Files` in `mac/main.swift`).
- **It shares only when you click.** Then macOS opens its share menu, AirDrop or Photos, and you choose who gets the picture. "Copy link" puts the card on the clipboard, with a line of text that has the address of the download. The app may add to Photos, for "Save photo", and has no code that reads your library. If Photos does not take the card, the app puts it into your Downloads folder and says so.
- **It copies itself into Applications,** after a click of yours, when you open it from its disk image or from Downloads. It takes the mark of a download off that copy, ends an older one that is still open, and puts it into the Trash.
- **It starts itself anew** when it has moved, or when macOS gave it the permission while it ran. It also opens System Settings for you, and Finder when it cannot move.
- **It looks where the window of System Settings stands** while you give it access, to put a small blue hint beside it. macOS tells every app where the windows of others are, not what is in them.
- **It reads files whose form Apple does not document:** the database of Messages, those of Contacts, the photos that people share in Messages, and the photo of your Apple Account that System Settings keeps. To find that photo it looks at the names of the folders in `~/Library/Containers` and `~/Library/Caches`. A new macOS can change them. Then a number can be missing or wrong.

## How other programs are kept out

macOS lets this app read your texts, so every program that could steer it would be a way to them. [`mac/doors.sh`](mac/doors.sh) tries what such a program would try, on made-up chats, and it has to come to nothing.

| What is closed | Where |
| --- | --- |
| A copy that was changed after it was signed does not start. When somebody signs it anew, macOS takes it for another app, and it has no permission | `Seal.check` in [`mac/Seal.swift`](mac/Seal.swift) |
| The page is a part of the signed program, so nobody can put another one in its place | `Seal.page` |
| It takes no variable, no setting on its command line and no home folder from whoever starts it. It knows one word, `--can-read-messages`, which only answers yes or no | `Seal.check`, and the end of `mac/main.swift` |
| It starts two programs in the background, itself for that answer and `tccutil` of macOS (see below), and neither gets a permission from it | `Seal.run` |
| The first versions had another app id. This one gives the Full Disk Access of that id back, so that no such version can read the texts any more. macOS does that only as long as it finds the old app. When it does not, the app says how you take the old one out of the list | `Moved` in `mac/main.swift` |
| In a folder where every program can write, it reads no file that is a link. In the temporary folder it also writes and deletes through none | `Seal.read`, and for the temporary folder `Seal.temporary`, `Seal.open`, `Seal.clear` |
| It opens databases for reading only, and only in the folders of Messages and Contacts. What SQLite sorts stays in memory | `ChatDB.open` in [`mac/ChatDB.swift`](mac/ChatDB.swift) |

## What it keeps, only on this Mac

| What | Where |
| --- | --- |
| The names, phone numbers or mail addresses of the people that you turned off | In the download: a folder in `~/Library/Group Containers` whose name ends with `co.ryulabs.imsgwrapped`. From macOS 15 on, macOS asks you before another program may look in there. The first versions, with their old id, kept them in the storage of the page. The first start of this one deletes that storage without reading it, and tells you to turn them off again |
| A copy of your own photo | The same folder |
| Which questions you left out, and that you have opened your year. No name is in there | The storage of its page, in `~/Library/WebKit` |
| Where its window stood | `~/Library/Preferences` |
| A picture or a video that you share | The temporary folder, until you quit the app. After a crash, until you open it again |

It reads your texts into memory each time you open it, and forgets them when you quit. It writes no text into a file, a setting, a cache or the log of your Mac. Only what you share or save has them.

**To remove it:** turn it off under Full Disk Access, or Files & Folders and Contacts. Put the app into the Trash. Then delete what has `co.ryulabs.imsgwrapped` in its name in `Group Containers`, `Application Support`, `WebKit`, `Caches`, `HTTPStorages` and `Preferences`, all in `~/Library`. macOS keeps folders with that name in `/private/var/folders` too, for its own caches. No text is in them.

## What is not closed

I know of these, and I have no good answer to them yet:

- **Nobody from outside has checked all of this.** The table above has what I found and closed, and `mac/doors.sh` tries it each time. My own last search for more places like these was not finished. If you find one, please [tell me](https://github.com/jstncg/imsg-wrapped/security).
- **Photos of others are read in the program that may read your texts.** They are the photos of your contacts, those that people share in Messages, stickers, and what stands where macOS keeps the photo of your Apple Account. Every program can put a file there. macOS itself opens the photos for the app, so keep macOS up to date. A broken photo that takes over the app could read your texts.
- **An old version has the same permission as the new one.** macOS knows an app by its signature, not by its age. If a hole is found in a version that I signed, a program on your Mac could bring that old version along and use it. The first downloads do not have the protections above, but they had another app id. They can read nothing once their Full Disk Access is gone.
- **From macOS 27.3 on, the first versions keep the folder that you picked for them.** Their app id was another one, and this version cannot take that folder back. It matters only when you used one of them on macOS 27.3 or newer.
- **Whoever can use my signing key can make a program that macOS takes for this app.** The same is true for your own certificate, when you build the app with it.
- **What you share or save is open to every program on your Mac:** in the temporary folder until you quit the app, and in Downloads or Photos for good.
- **macOS 14 guards no such folder.** There, every program can read your photo and the names of the people that you turned off. It cannot read your texts.
- **A build without an Apple certificate has no guarded folder** on any macOS. It keeps your photo and the names of the people that you turned off in `~/Library/Application Support/co.ryulabs.imsgwrapped`, where every program can read them.
- **Rules guess what may be shown.** They keep texts with a code, a password, an illness or a death out of the story, as far as they can tell. A sad or private text in unusual words can slip through on your own screen. In pictures and videos of the story, texts are hidden until you turn them on. The card shows your top word.
