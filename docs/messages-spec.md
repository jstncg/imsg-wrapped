# Messages, measured

What `src/thread.js` draws, and where each value comes from.

- **Measured**: read off the real Messages app on an iPhone 17 simulator (iOS 27.2, 402 x 874 pt, 3x). Frames come from the
  accessibility tree, colors and shapes from stills, motion from a screen recording. A dozen sample slides were said in
  the real app, in light and dark, and laid over ours.
- **Asked**: the value that Messages itself gives on that simulator.
- **Estimated**: not visible there. Drawn from memory of the app.

Points on a 402 x 874 screen. Light / dark where they differ.

## Layout

| What | Value | |
| --- | --- | --- |
| Back button | 44 x 44 at 16, 62 | measured |
| Picture | 60 x 60, centered, top 62; #a7c1e1 to #7580b9 / #565268 to #312749 | measured |
| Name | bold 17 in a 32.3 high pill at top 117; text plus 34.5 wide | measured |
| Photo and name | the photo stands in front: its lowest 5 points cover the upper edge of the name | measured in 22 stills |
| First line of the thread | top 170.67 when the thread is short; else the last row ends 16.67 above the field | measured |
| Input field | 294 x 40.33 at 80, 805.67; plus 40 x 40 at 28 | measured |
| Bubble | one line 40.33 high, 20 per extra line; text 14 from the edge; 16 from the screen edge; never narrower than 48 | measured |
| Widest line | 252.5 fits, 252.75 breaks | measured |
| Where an answer breaks | before a last sentence of up to 28 characters that fits on a line, never inside it, and never between a number and its word (`whole`) | own rule: that sentence is the joke |
| Gap, same sender | 4 inside a minute, 10 after it (then the older bubble keeps its tail) | measured |
| Gap, other sender | 10; plus 27.67 when the lower bubble has a reaction | measured |
| Date line | 13.67 above, 7 below, 13.33 high; under the service line 14.67 | measured |
| Delivered, Replay | 6 above and below, 13.33 high; right edge 20 in from the bubble | measured |
| One emoji alone | 72 pt font, no bubble, row 86; two or three: 48 pt, row 57.33 | measured |
| Shared contact | 230 x 58.67; the name semibold 14 at 14, one line of 139.33 and then "…"; the photo 38 round at 163.33; a gray arrow 9.67 wide at 206.33 | asked; 230 is our width, Messages takes at least 187 |
| Reactions in a list | a sign of 30 every 37, 11 from the edge, its number 10 beside it | own design, Messages has nothing like it |
| Status bar, bar at the bottom | drawn at the same places; the clock is the reader's | measured |

## Type and color

| What | Value | |
| --- | --- | --- |
| Message | SF 17 regular; bold in a message is weight 590 | measured |
| Date line | SF 11, day 590, rest 400, thin space before AM and PM | measured |
| Delivered | SF 11, 590, #8a8a8e / #8d8d93; Replay #0088ff / #0091ff, 510 | measured |
| Background | #ffffff / #000000 | measured |
| Gray bubble | #e9e9eb / #262629 | measured |
| Blue bubble | belongs to the screen, not the bubble. At 0, 53, 70, 87 and 100% of the height: 90,199,250 · 47,164,252 · 30,152,254 · 9,140,255 · 0,131,255 / 67,157,255 · 33,149,255 · 21,148,255 · 5,145,255 · 0,143,255 | measured, first and last extended |
| Corner | Apple's continuous corner, radius 20; the tail is a contour read row by row | measured |
| Under the header | the message fades to 17% and blurs up to 3.7 pt toward the top, under a 28 pt wide haze of its color | fitted to 12 stills, about 2 of 255 off |
| Glass | soft copy of what is under it plus its own tone, see `glassBody` | fitted; no lens bending at the rim |
| Caret | 2 x 22, 9 below the top of the field, #0088ff | measured |
| Reactions | heart, thumbs up and down, !!, HAHA and ?, drawn by hand at the same size and tone | measured size, own drawing |
| An emoji as a reaction | Apple's emoji, 21 at its longer side, in the same small bubble | estimated |
| Contact without a photo | initials in white on the gradient of the picture above; with names hidden a white head on #a8adb9 to #878b96 / #6f727b to #4b4d55 | estimated |

## Motion

| What | Value | |
| --- | --- | --- |
| Something comes in | the thread rolls up in 0.3 s, slow at both ends | measured |
| Typing bubble | small circles at 0.10 and 0.16 s, bubble at 0.21 s from 80%, 5 pt high, down by 0.46 s; breathes 4% every 1.85 s | measured |
| Typing dots | one after the other, 0.26 s apart, once a second; black at 19.5 to 46% | measured in light; dark uses white |
| Typing to message | cross-fade in 0.14 s, all three dots halfway dark, no change of size | measured |
| Send | the field empties at once; a pale bubble as wide as the field narrows to the right for 0.18 s, flies up after 0.055 s (spring 0.52 s, damping 0.74, 3% too far), and is 78% of its size on the way | measured |
| Delivered | the old one stays until the new text has arrived, then goes in 0.08 s while the gap closes in 0.22 s; the new one grows out of its middle in 0.32 s | measured |
| Loud | keyframes read off recordings, see `LOUD` | measured |
| Gentle | grows from 30% to 126.5% in 0.38 s, stays for 0.7 s with text at 64%, sinks back over 2.3 s, see `GENTLE_S` | measured |
| Invisible ink | about two dots a point, 0.7 to 1.6 s each; no Replay under it | measured; ours wipes itself off, the app waits for a finger |
| Reaction lands | spring 0.4 s, damping 0.58; "!!" comes dot, stroke, dot, stroke in 0.6 s | measured; the others land finished |
| Echo, Love, Confetti | see `drawEcho`, `drawLove`, `drawConfetti` | estimated: the simulator did not play them |
| Effects on an answer | the same as on a text of one's own, out of the lower left corner, where the dots were. Never wider than the screen | own choice |

## Who writes when

The chat starts empty. The reader's question types itself into the field and stands there until a click sends it (blue). A friend answers
(gray), and then the next question types itself. Seconds as the app shows them; a video with a faster `pace` shortens them all.

| What | Seconds |
| --- | --- |
| Question (`ask`) | types itself in 0.45 to 1.1: 0.25 plus 0.02 for each character, then the time stands still (`type1`). Sent 0.12 after the click |
| Field | 20 higher for every further line, within 0.16; back in 0.24 when the question leaves |
| Arrow | grows by 10% for 0.5 every 2.4 while a question waits. "click anywhere to send" stands above the field where there is room |
| Dots after a question | 1.0 to 2.4: 1 plus 0.01 for each character |
| Dots between two answers | 0.8 to 1.6: 0.8 plus 0.005 for each character; half of it with `quick`; `think` sets them by hand |
| Pause after an answer | 0.32 plus 0.0026 for each character: people read while the next one is typed |
| Pause before the next question | 0.25 more |
| Reaction that is the answer (`tapAfter`) | 1.4 after the question was sent |
| Texts that fly in (`spam`) | one every 0.17, all of the run or the last 14, readable on the reader's own screen. In a picture or a video that leaves, those that may not be quoted are covered with ink (`leaving` in `src/share.js`) |
| Effects (`SHOW` in `src/story.js`) | play by themselves with the answer, only where one makes the joke stronger; the next dots wait for `dur` in `FX` |
| Reactions | the friend reacts to a blue question or a blue text, never to its own gray one |
| The end | the last line stands alone for 0.9. Then the card comes, with the room for "Replay" under it, so the thread moves up once; the word fades in 0.85 later |
| Card | opens large by itself 1.6 after it has landed, once. Closed, it goes back into its place in 0.34 (`cubic-bezier(.32,.72,0,1)`) while its buttons fade in 0.12, over a thread that stands still. Then it moves once after 2, and every click opens it again |

The whole sample with one click for each question takes about two and a half minutes until the card has landed. Half of it is dots.

What a click does (`advance` and `serve` in `src/player.js`):

- It cuts nothing. While something moves it is remembered, once.
- At a question that stands in the field: it sends it.
- While the question types itself: the rest comes within 0.45 seconds, and it is sent.
- Before the question begins, also in the first moment of the empty chat: it brings the question at once. That question takes a click of its
  own, because nobody has read it yet.
- During the dots: a friend types as long as it takes. The click leaves out the pause after that answer.
- Two quick clicks never send two questions. With Reduce Motion a click shows the question and its answers at once, and the next question
  stands in the field; there a second click within 0.3 seconds is not counted.

## Different on purpose

- No Slam. In Messages it starts from the effect menu over a dimmed screen; without that, a bubble eight times too large covers
  the thread within one frame.
- The contact is "imsg wrapped", or you, and the service line says where the counting happens.
- The reader's question types itself and waits in the field for a click. In Messages nobody types for you.
- When there is something to press (open System Settings, play it again), it waits in the field as a typed reply.
- The stamps in a slide are the real dates of the texts it quotes, so they can run backwards.
- No keyboard, no Dynamic Island, and the field only shows what the story types.
- What sharing hides is covered with ink that does not follow the letters.
