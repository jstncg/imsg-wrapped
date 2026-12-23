# How it counts

Every number in the story is counted in [`src/stats.js`](../src/stats.js), from your texts alone. Only the stickers are compared in [`mac/Year.swift`](../mac/Year.swift), where their pictures are. [`src/story.js`](../src/story.js) turns the numbers into sentences. Two answers need more than counting: the kind of texter you are, and where you stand next to other people. Both are estimates.

## What kind of texter you are

[`src/type.js`](../src/type.js). Each type is a habit. A habit has a usual value and a bar, which is meant to be a height that about one person in six gets over. The habit that comes closest to its own bar, or furthest over it, wins. It has to come 80% of the way. So somebody who texts little can have a type too, but a few habits need a minimum: 20 answers, 20 texts with ugh, 50 questions, or texting again 60 times.

| Type | Habit | Usual | Bar |
| --- | --- | --- | --- |
| the ghost | answers late, writes short texts, says sorry for answering late: at least two of the three | 8 min, 6 words, 0.2% of the texts | 60 min, under 5 words, 1% |
| the hater | texts with ugh, wtf, annoying or ??? | 0.6% | 2.5% |
| the golden retriever | texts with !, yay, love, thank you | 8% | 25% |
| the project manager | texts with a time, or "what time", "works for me", "reschedule" | 2.5% | 7.5% |
| the yapper | words in a text | 6 | 11 |
| the therapist | questions you asked for each one you got, and how many of your texts ask | 1, and 15% | 1.6, and 25% |
| the mayor | texts sent to groups, two groups at least | 20% | 60% |
| the ipad kid | the usual time until you answer | 8 min | 1.5 min |
| the spammer | how often you text again, five minutes or more after your last text, before an answer comes | 6% | 15% |
| the insomniac | texts sent from midnight to 5 a.m. | 2% | 6% |
| the npc | nothing stands out, and your top emoji and top word are everybody's | | |
| the undercover cop | nothing stands out | | |

The ghost is a mix: two of its three habits have to be there, and they count from a lower height than the bar. With fewer than 200 texts there is no type.

**How sure.** The bars are my estimates, because nobody publishes such numbers for iMessage. I compared the words, the questions, the exclamation marks and the times with the [NUS SMS Corpus](https://github.com/kite1988/nus-sms-corpus): `node scripts/type.mjs FILE` prints it. That corpus has no answers, no groups and no usable clock, so those habits rest on judgment alone.

## Where you stand

[`src/rank.js`](../src/rank.js). The app compares the texts that you sent a day with a curve.

| When | Line | Compared with |
| --- | --- | --- |
| Your own card in Contacts has your birthday, with the year | "about top 3% for age 30" | people in the US of that age who text |
| It does not | "about top 1%" | everybody in the world with a phone |
| More than half of them text more than you | "about 91% of 30-year-olds text more than you" | the same, turned around |

It never says "top 0%". It does not ask for your age, and it does not guess it from your texts.

**The formula.** x is the texts you sent in the year, divided by the days of the year so far. The share of people who text more is 1 − Φ(ln(x / m) / s). That is a log-normal curve: m is what the person in the middle sends a day, and s is how wide the curve is.

**By age.** The values for seven age groups come from phone bills, phone logs and surveys. [Texts per person, by age](rank.md) has each source, step and check. Between the middles of two groups both values move evenly, so that no birthday is a jump.

**Worldwide.** The value comes from large totals:

| Number | Value | Source |
| --- | --- | --- |
| SMS in the world | 16 million a minute, 23.0 billion a day | [Domo, Data Never Sleeps 10](https://www.domo.com/data-never-sleeps), 2022 |
| Those from companies | 1.26 trillion a year, 3.5 billion a day | [Mobilesquared](https://www.mobilesquared.co.uk/services/buy-data/mobilesquared-a2p-sms-messaging-research), 2024 |
| iMessage | 12 million a minute, 17.3 billion a day | [Domo, Data Never Sleeps 9](https://www.domo.com/data-never-sleeps), 2021 |
| People with a phone | 5.8 billion | [GSMA, The Mobile Economy 2026](https://www.gsma.com/solutions-and-impact/connectivity-for-good/mobile-economy/) |

I took these four from summaries, not from the reports themselves. Together they give 6.4 texts a day for each person with a phone, with 4.1 as the low and 7.0 as the high estimate. The low one takes an older total, 6.8 trillion SMS a year, and half of the iMessage number.

**The app takes the kind end of each estimate.** So a rank is rather too good than too bad:

| Sent in 355 days | Age 30, as the app says it | Worldwide, as the app says it | Worldwide, the middle |
| --- | --- | --- | --- |
| 24,000 | top 3% | top 1% | top 1% |
| 6,000 | top 28% | top 4% | top 8% |
| 700 | 91% text more | top 43% | 55% text more |

**How sure.** Rough. Nobody has counted texts by age since 2012. Worldwide it is rougher still, because most of the world writes in WhatsApp and other apps, and those texts are not in here.
