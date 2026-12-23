# imsg wrapped

**Your year in Messages, told by a friend.** You ask, and the answers are your own numbers.

<img src="docs/story.png" width="860" alt="Three windows of the app. In the first one a friend answers who you text the most. In the second one a row of double texts flies in. The third one is the card of the year.">

A free Mac app that reads your texts on your Mac and nowhere else.

**[Download it](https://imsgwrapped.com)**, or [build it yourself](#build-it) with one line. It runs on macOS 14 or newer, with Apple silicon or Intel.

## What it tells you

<img src="docs/story.webp" width="402" alt="A short film: a question types itself into the field, a click sends it, and the answers come in like texts. At the end the card of the year opens.">

- **How much, and who.** How many texts you sent, who got the most, and who you answer the fastest.
- **Who waited.** Who you left on delivered, who left you, and your longest streak of double texts.
- **How you write.** Your word, your phrase, your emoji, your sticker, your typo, your go-to reply.
- **The story of it.** Your longest talking stage, who fell off, and your year in a few chapters.
- **Where you stand.** What kind of texter you are, and how you compare to other people. Both are [rough estimates](docs/how-it-counts.md), and the rank takes the kind end.

It asks only what your year can answer. Simple word rules on your Mac look for a death or a breakup. After a death the story jokes less. After a breakup it names that person only where it counts who you text the most, and you can turn them off. At the end there is a card to post.

**Good to know:** It counts the texts that are on this Mac. If most of yours are on your iPhone, turn on Messages in iCloud first, and let it sync. In November and December it tells this year, in all other months the last one. The story is in English.

All people and texts in the pictures are made up.

## What leaves your Mac

**Nothing, until you share something.** There is no account, no tracking and no server. The app has no code that calls the internet. Turn off Wi-Fi, and it works the same.

**You see a picture before it goes out,** and you choose where it goes: Photos, the clipboard, AirDrop or the share menu of macOS. With "Every slide" you see one of the pictures first. If you use iCloud Photos, a card that you save there goes to your iCloud too. If Photos does not take the card, it goes into your Downloads folder, and the app says so.

- A picture or a video of the story hides all names, and all texts but harmless words like "lol", until you turn them on. Your numbers stay, and so does your age, when the story compares you with people of your age.
- The card has your photo, the names and photos of the three people you text the most, your top word, and who your longest streak is with. One click takes the names and photos off.
- The texts under "do i double text?" appear as you wrote them. Those that might be private are covered in all that you share, even with names on. A text that seems to have a code, a password or money in it is not shown at all. These are guesses by rules, so look at a picture before you send it.

## What it reads

| What | What for |
| --- | --- |
| Your texts, reactions, read times and stickers, and the photos that people share, in `~/Library/Messages` | To count them. The app only reads, and never sends or changes a message |
| The names, numbers, emails and photos of your contacts | To say "Maya" and not a number |
| Your own name and photo, and your birthday if your own contact card has it | You are in the story too, and your age tells whom to compare you with |

macOS keeps your texts locked until you allow it. Up to macOS 27.2 the app asks for **Full Disk Access**, which opens more than it needs. From macOS 27.3 you allow only the Messages folder, and then Contacts. You can take both back when you have seen your year.

[SECURITY.md](SECURITY.md) has the details: what the app keeps, what is not solved yet, and how to remove everything.

## Build it

You need Xcode 27 and nothing else. This makes the app in about a minute:

```sh
git clone https://github.com/jstncg/imsg-wrapped && bash imsg-wrapped/mac/build.sh
```

Drag `imsg-wrapped/mac/build/imsg wrapped.app` into Applications and open it. It shows you where to click, so that macOS lets it read your texts.

The script signs the app with your own Apple certificate, if you have one. Without one, macOS forgets the permission each time you build again.

To look at the made-up year without the app, with [Node](https://nodejs.org) 22.13 or newer: `npm run dev` in the folder `imsg-wrapped`, then open http://localhost:5178.

## Check it yourself

The download is signed by my company, Ryu Labs, Inc., and notarized by Apple. It does not update itself: a new version is on [imsgwrapped.com](https://imsgwrapped.com).

You do not have to believe me. In the folder `imsg-wrapped`, with Node 22.13 or newer and `brew install ffmpeg`:

| Run or read | What it shows |
| --- | --- |
| `bash mac/doors.sh` | What another program could try, to read your texts through the app, and that it fails. It also looks into the finished program: no code that calls the internet. About a minute |
| `bash scripts/check.sh` | All checks, on made-up chats: every number, every sentence, the page in two browsers, the app itself, and the one above. About ten minutes. It downloads two test browsers |
| `bash scripts/same.sh` | That the app you downloaded was made from this source. It builds the source and compares every file. It needs the same Xcode, and the source of the same version |
| [`mac/Year.swift`](mac/Year.swift) | The code that reads your texts. [`mac/ChatDB.swift`](mac/ChatDB.swift) opens the database for it, for reading only |
| [`src/share.js`](src/share.js) | What a picture and a video hide |

## How it works

- [`mac/Year.swift`](mac/Year.swift) reads one year out of the database of Messages, in one pass. [`mac/People.swift`](mac/People.swift) finds the names and photos.
- The rest is a small web page inside the program. It cannot load anything from outside. [`src/stats.js`](src/stats.js) counts the year.
- [`src/story.js`](src/story.js) turns the numbers into questions and answers.
- [`src/thread.js`](src/thread.js) draws the chat on a canvas. The sizes, colors and springs are mostly [measured on the real Messages app](docs/messages-spec.md). A frame depends on the time and nothing else, so the screen, the pictures and the video always match.
- [`src/player.js`](src/player.js) plays it: time, clicks, keys, scrolling, Reduce Motion, and a text for VoiceOver.
- [`src/card.js`](src/card.js) draws the card, and [`src/share.js`](src/share.js) makes the pictures and the video.

## Help

Something is wrong? [Open an issue](https://github.com/jstncg/imsg-wrapped/issues), without real names or texts in it. A security problem goes [the private way](SECURITY.md). To change something, see [CONTRIBUTING.md](CONTRIBUTING.md).

## License

[GPL-3.0](LICENSE). You can use imsg wrapped, read it, change it and share it. If you share your own version, its code has to be open too. The code is mine, so I may also use it in a version that is not open. The parts by other people are in [THIRD_PARTY.md](THIRD_PARTY.md).

© 2026 Justin Cheng. imsg wrapped is not made by Apple, and iMessage is a trademark of Apple Inc. All other names and logos belong to their owners.
