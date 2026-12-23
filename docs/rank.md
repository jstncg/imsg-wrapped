# Texts sent per person in the US, by age: 2026 estimate

From December 2026. The numbers in the source table are printed on the linked pages. All other numbers come from [`scripts/rank.mjs`](../scripts/rank.mjs): `node scripts/rank.mjs` prints them. A value that is my own judgment is marked "my choice". [How it counts](how-it-counts.md) says how the app uses this: it shows the kind end of the range, not the best guess in this table.

## Result

23,897 texts sent in a year (65.5 a day) is about the top 7% of people in the US who text, and the top 23% of ages 18 to 24.

| Age | People who text (M) | Median a day | Mean a day | Sigma |
| --- | --- | --- | --- | --- |
| 13 to 17 | 19.9 | 17.3 | 39.7 | 1.29 |
| 18 to 24 | 30.4 | 28.2 | 53.2 | 1.13 |
| 25 to 34 | 44.3 | 16.1 | 29.2 | 1.09 |
| 35 to 44 | 43.1 | 8.1 | 17.5 | 1.24 |
| 45 to 54 | 37.0 | 5.3 | 10.5 | 1.17 |
| 55 to 64 | 36.7 | 3.8 | 8.0 | 1.21 |
| 65 and up | 50.0 | 2.8 | 5.6 | 1.18 |
| Everybody (sum) | 261.4 | 7.7 | 20.7 | none |

**Formula.** Share above x = 1 - Phi((ln x - mu) / sigma), with x = texts in the year / 365 and mu = ln(mean) - sigma² / 2. Everybody = sum of (people × share above x) / sum of people.

## Sources

| Source | Numbers taken |
| --- | --- |
| [Pew 2011](https://www.pewresearch.org/internet/2011/09/19/how-americans-use-text-messaging/), [PDF](https://www.pewinternet.org/wp-content/uploads/sites/9/media/Files/Reports/2011/Americans-and-Text-Messaging.pdf) | Sent + received a day, mean / median: all 41.5 / 10; 18-24 109.5 / 50; 25-34 41.8 / 20; 35-44 25.9 / 10; 45-54 14 / 6; 55-64 9.8 / 2; 65+ 4.7 / 2. Smartphone owners 52.0. Cell owners 18-24 who text: 97%. All adults: 0 7%, 1-10 43%, 11-20 15%, 21-50 19%, 51-100 9%, 101-200 3%, over 200 4%. Ages 18-24: 23% over 100, 12% over 200. |
| Pew 2011: [ownership](https://www.pewresearch.org/internet/2011/07/11/overview-of-smartphone-adoption/), [use](https://www.pewresearch.org/wp-content/uploads/sites/9/media/Files/Reports/2011/Cell-Phones-2011.pdf) | No cell phone, six ages: 5, 7, 11, 14, 19, 44%. Smartphone: 22% (55-64), 11% (65+). Cell owners who text: 95% (18-29), 85% (30-49), 58% (50-64), 24% (65+). |
| Pew teens [2012](https://www.pewresearch.org/wp-content/uploads/sites/9/media/Files/Reports/2012/PIP_Teens_Smartphones_and_Texting.pdf), [2015](https://www.pewresearch.org/internet/2015/04/09/mobile-access-shifts-social-media-use-and-other-online-activities/) | Ages 12-17 in 2011: mean 167, median 60; 0 1%, 1-10 19%, 11-20 12%, 21-50 20%, 51-100 18%, 101-200 12%, over 200 18%. Ages 13-17 in 2014-15: 67 and 30. |
| Experian panel, 1,485 smartphone owners, 2012: [Experian](https://stg1.experian.com/blogs/marketing-forward/category/marketing-across-channels/page/8/), [Marketing Dive](https://www.marketingdive.com/ex/mobilemarketer/cms/news/research/14392.html) | Sent / received a month: 18-24 2,022 / 1,831; 25-34 1,110 / 1,130; 55+ 247 / 244. Each older bracket "drops by roughly 40%". |
| [Nielsen bills, Q3 2011](https://www.nielsen.com/insights/2011/new-mobile-obsession-u-s-teens-triple-data-usage/) | Ages 13-17: 3,417 sent + received a month. |
| [Gold 2015](https://pmc.ncbi.nlm.nih.gov/articles/PMC4397870/) | Bills of 87 US students, 18-24, in 2012. Sent a day: mean 57.7, SD 59.2; 14 people at 0-10, then 12, 21, 27, 9, 4 (201-300). |
| [Harari 2020](https://par.nsf.gov/servlets/purl/10189361) | 152 US students, Android logs, a day: 13.51 sent (SD 18.35), 18.45 received. |
| [WhatsApp logs](https://arxiv.org/pdf/1802.03393), paper from Israel | 111 people aged 18-34, a day: 38.47 sent, 106.75 received. No spread given. |
| [UT Austin 2026](https://users.ece.utexas.edu/~ethomaz/papers/j27.pdf) | 21 people, mean age 75.8, iPhone logs, a day: 8.13 sent, 14.40 received. |
| [Informate 2015](https://www.prnewswire.com/news-releases/no-time-to-talk-americans-sendingreceiving-five-times-as-many-texts-compared-to-phone-calls-each-day-according-to-new-report-300056023.html) | US Android panel: 32 sent + received a day. |
| Carriers [2011-12](https://www.computerworld.com/article/1397734/us-mobile-data-growing-while-sms-falls-ctia-reports.html), [2024](https://api.ctia.org/wp-content/uploads/2025/09/2025-Annual-Survey-Highlights.pdf); [Google](https://blog.google/products/android/billion-rcs-messages/) | SMS 2.3 T in 2011; MMS 74.5 B in 2012, up 41%; both 2.2 T in 2024. RCS in the US: over 1 B sent a day (2025). |
| Census [2025](https://www2.census.gov/programs-surveys/popest/datasets/2020-2025/national/asrh/nc-est2025-agesex-res.csv), [2011](https://www2.census.gov/programs-surveys/popest/datasets/2010-2020/national/asrh/nc-est2020-agesex-res.csv); Pew [2026](https://www.pewresearch.org/internet/fact-sheet/mobile/), [teens 2024](https://www.pewresearch.org/internet/2024/12/12/teens-social-media-and-technology-2024/); [YouGov 2026](https://yougov.com/en-us/articles/54176-how-americans-communicate-in-2026-the-rise-of-messaging-ai-trends) | Population by age. Smartphone: 97% (18-49), 91% (50-64), 79% (65+), teens 95%. Messaging does not apply to 2%. |

## Steps and factors

| Step | Low | Best | High | Reason |
| --- | --- | --- | --- | --- |
| Self-reports to logs | 0.56 | 0.70 | 1.00 | Not used for the level: Experian and Nielsen count from phones and bills. Used in check 4. |
| Own share (teens only) | 0.45 | 0.50 | 0.53 | Experian: 0.52, 0.50, 0.50. Newer logs: 0.26 to 0.42, because groups add received texts, not sent ones. Do not halve a 2026 count. |
| 2012 smartphone owners to everybody | 0.65 | 0.80 | 1.00 | Early owners texted more: 41.5 / 52.0 in Pew 2011. |
| Change since 2011-12 | 0.7 | 1.0 | 1.5 | My choice. No source counts it, and the newer logs disagree (check 5). |
| Extra change, teens and 65+ | none | half way | full | Teens: 60 to 30, half way is × 0.71. Age 76: 8.13 against 3.8, half way is × 1.46. Half way is my choice: the second teen survey also counts apps, and 21 people are few. |
| Spread (sigma) | 0.8 | 0.9 | 1.0 | Times Pew's sqrt(2 ln(mean / median)). For 18-24, Pew gives 1.25 and two student logs give 0.85 and 1.02. |

**Joined groups.** People = Census 2025 × smartphone share × 0.98. 35-44 and 45-54 follow Experian's 40% rule (666 and 400 sent a month). 55+ is split by Pew's means, 9.8 to 4.7. A group across two Pew bands gets their average. 13-17 takes its spread from Pew's 12-17. 55-64 takes the average sigma of 35-44 and 45-54, because its own rests on a median of 2.

## Checks

1. **2011 sum of the ages.** Mean 41.2, Pew 41.5 (1% low). Median 12.3, Pew 10 (23% high).
2. **Log-normal against the tables.** Pew 2011 has a full table for all adults only, and two shares for 18-24. The curve holds at the top, and × 0.9 is the smallest correction that helps. In the middle it is too low for the students: 33% above 50 a day, measured 46%. No table goes beyond the top 4%, so show nothing finer than "top 1%".

| Table | Measured | Pew's spread | Spread × 0.9 |
| --- | --- | --- | --- |
| Adults 2011, a day at top 25 / 10 / 5% | 33 / 80 / 159 | 37 / 95 / 164 | 34 / 83 / 139 |
| Ages 18-24, share above 100 / 200 | 23 / 12% | 28.9 / 13.4% | 26.8 / 10.9% |
| Teens, share above 100 / 200 | 30 / 18% | 35.9 / 20.0% | 34.4 / 17.4% |
| Student bills, sent a day at top 25 / 10 / 5% | 80 / 140 / 195 | 61 / 131 / 207 | 65 / 130 / 195 |

3. **Self-reports.** In 2011 people reported 9.13 B texts a day and carriers counted 6.45 B: 0.71. Logs against self-reports: Norway 0.64 (from two papers that cite it), US teens 0.67, US students 0.56.
4. **Level for 18-24.** Model 53.2 sent a day, student bills 57.7, half of Pew 54.8. Half of Pew × 0.70 is 38.3.
5. **Newer logs, sent a day.** Ages 18-34: model 39.0, WhatsApp 38.5. 65+: model 5.6, iPhone 8.13. All ages: model 20.7, Android panel 16. **One is far below:** US students on Android 13.5, model 53.2. At 13.5, the rank of 23,897 for 18-24 would be the top 2.5%, outside my low case.
6. **Totals.** Carriers in 2011: 19.6 sent a day per person who texts. Model for 2026: 20.7, or 5.4 B a day in the US (low 3.1, high 9.9).

## How sure

Rough. Say "about top 7%", not "6.7%". Low and high put own share, panel and change at one end together.

| Sent in a year | Everybody: low / best / high | Ages 18 to 24: low / best / high |
| --- | --- | --- |
| 3,000 | 33.5 / 48.2 / 64.8% | 72.3 / 86.3 / 95.1% |
| 12,000 | 8.1 / 15.7 / 28.2% | 26.2 / 44.6 / 66.3% |
| 23,897 | 2.8 / 6.7 / 14.4% | 10.6 / 22.7 / 42.5% |

**The weakest step is the change since 2011-12.** Alone it moves 23,897 from 3.9% to 11.4% for everybody, and from 14.4% to 34.9% for 18-24. Apple does not publish iMessage totals. Pew 2026 covers phones, not texts. YouGov 2026 has no counts (29% message more than a year ago, 9% less). [CTIA 2026](https://api.ctia.org/wp-content/uploads/2026/09/2026-Annual-Survey-Highlights.pdf) gives no message total.

**What would make it better.** (1) US counts of sent texts by age, from phones, from 2024 or later. (2) Experian's exact values for 35 to 54: [MarketingCharts](https://www.marketingcharts.com/industries/telecom-industries-27993) has them. (3) A US total for iMessage.
