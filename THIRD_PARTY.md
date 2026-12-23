# What is not mine

imsg wrapped itself is under the [GPL-3.0](LICENSE). These parts come from other people.

| Part | Where | By | License |
| --- | --- | --- | --- |
| Four photos of the made-up year | `src/faces`, and the pictures in the README | From Wikimedia Commons, cut to a square: [the beach](https://commons.wikimedia.org/wiki/File:Ginowan_Tropical_Beach.JPG), [the cat](https://commons.wikimedia.org/wiki/File:Tabby_cat_with_blue_eyes-3336579.jpg), [the dog](https://commons.wikimedia.org/wiki/File:Golden_Retriever_puppy_(3813393).jpg) and [the toy car](https://commons.wikimedia.org/wiki/File:Red_car_toy.jpg) | Public domain (the beach) and CC0 (the others) |
| The sign on the button "Instagram" | `index.html` | The sign belongs to Instagram | A trademark, only to say where the button leads |
| Common phrases that are nobody's own | `src/stats.js` | Collected with the help of the [NUS SMS Corpus](https://github.com/kite1988/nus-sms-corpus): Tao Chen and Min-Yen Kan (2013), Creating a Live, Public Short Message Service Corpus, Language Resources and Evaluation 47(2), 299–355 | No text of the corpus is in here, only phrases such as "just woke up" |
| How much other people text | `src/rank.js`, `docs/rank.md`, `docs/how-it-counts.md` | Pew, the US Census, Experian, Nielsen, Domo and others, each with its link | Only their numbers |

The app has no library, no font and no sound of anybody else. The letters and the emoji come from macOS. The bubbles, the signs for reactions and the effects are drawn by the code in `src/thread.js`, to look like those of Messages.

Only for building and checking, and not in the app: [Prettier](https://github.com/prettier/prettier) (MIT) and [Playwright](https://github.com/microsoft/playwright) (Apache 2.0). `npm ci` loads them.

No real message is in this repository. All chats are made up.
