// The numbers of the story are counted here, from the messages. The type and the rank are estimates (docs/how-it-counts.md).
// No text leaves this file except the few short quotes that the story shows on screen (marked `quote`).
import { CJK, DISCREET, RUDE_EMOJI, TOPIC, hush, noMarks } from "./never-said.js";
import { rankOf } from "./rank.js";
import { typeOf } from "./type.js";
import { SLIPS, SPELLED, written } from "./typo.js";
const DAY = 86400000;
const HOUR = 3600000;
const DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const NEW_CONVO_GAP = 6 * HOUR;

// ---------- words ----------
// Filler is skipped when looking for the most used word: grammar, numbers, time and the verbs everybody uses.
const FILLER = new Set(
  `a an the and or but if so as at by for from in into of off on onto out over to up with without about after again against all also am any are arent be been before being below between both can cant cannot could couldnt did didnt do does doesnt doing dont down during each few further get gets getting got gotten gonna gotta had hadnt has hasnt have havent having he hed her here heres hers herself hes him himself his how hows i id ill im is isnt it itd itll its itself ive just let lets like me more most much must my myself no nor not now once only other our ours ourselves own she shes should shouldnt some such than that thatd thatll thats their theirs them themselves then there theres these they theyd theyll theyre theyve this those through till too u ur r n under until us very was wasnt we weve were werent what whatd whats whatever when whens where wheres which while who whom whos whose why whys will wont would wouldnt you youd youll your youre yours yourself youve
able already always another anything anyone anyway anyways around ask asked asking away back bad because cause cuz bc better best big bit both bring brought call called calling came come comes coming day days different done early easy either else end enough even ever every everyone everything far feel feels few find finish finished first full gave give given go goes goin going gone good great guess guy guys happen happened hard hear heard help high hope hour hours keep kind kinda know knew knows last late later least leave leaving left less little live long look looked looking looks lot lots made make makes making many may maybe mean means meant meet might min mins minute minutes mine month months morning need needed needs never new next night none nothing number old one ones open others part past people person pick place play point pretty probably put quite ready real really reason remember rest right round run said same saw say saying says second see seen seem seems send sending sent set shall show side since small somebody someone something sometimes somewhere soon sort sounds start started starting stay still stop stuff suppose supposed sure take taken takes taking talk talking tell telling text texted than thank thing things think thinking thought three tho though time times to today together told tomorrow tonight took tried try trying turn two use used using usually via wanna want wanted wants watch way week weekend weeks went whether whole wish won wonder word words work working works worth write wrong year years yesterday yet yall
four five six seven eight nine ten hundred half pm am th st nd rd http https www com
tmr tmrw tmrow tmw tmo tml tomo tomoro 2moro abt bout wat wats wht wut wad wen whn whr wif dat dats dis dem den da dun dnt dont wan wna gna tryna finna imma ima lemme gimme hafta shld shud wld cld hv hav nvr evry bcz bcos becoz becos coz cos cus juz jus nw nxt nid tink thk oso ppl sth smth smt alot rn frm jst wknd hrs mins msg msgs txt txts sms
点 點 人 找 事 多 少 一 两 兩 三 几 幾 发 發 问 問 等 回 买 買 带 帶 叫 打 用 帮 幫 见 見 开 開 拿 走 放 弄 干 号 號 小 大 太 快 别 別 哪 啥 么 麼 只 更 最 比 从 從 为 為 与 或 而 您 咱 天 月 年 时 時 后 後 前 真 刚 剛 先 已 请 請 哈 呃 哎 诶 欸
我在 你在 他在 在哪 你的 我的 他的 她的 就是 还是 還是 不是 也是 都是 是不是 那个 那個 这个 這個 哪个 哪個 那么 那麼 这么 這麼 这样 這樣 那样 那樣 怎么样 怎麼樣 为什么 為什麼 什么时候 什麼時候 多少 多久 几点 幾點 时间 時間 自己 大家 一起 一样 一樣 一下 一点 一點 一些 一直 一定 有点 有點 有没有 有沒有 要不要 能不能 可不可以 不过 不過 而且 然后 然後 如果 虽然 雖然 或者 应该 應該 可能 觉得 覺得 感觉 感覺 已经 已經 刚刚 剛剛 刚才 剛才 以后 以後 以前 之后 之後 之前 后来 後來 最近 早上 上午 中午 下午 晚上 今晚 明晚 昨天 昨晚 后天 後天 星期 周末 週末 分钟 分鐘 小时 小時 里面 裡面 外面 上面 下面 这里 這裡 那里 那裡 哪里 哪裡 这边 這邊 那边 那邊 不要 不会 不會 不用 不能 不到 不想 我去 我要 我想 我是 你是 你要 他是 还有 還有 去了 来了 來了 到了 有了 回来 回來 回去 过来 過來 过去 過去 出来 出來 出去 起来 起來 东西 東西 问题 問題 真的 其实 其實 只是 只有 只要 比较 比較 特别 特別 非常
的 了 我 你 是 不 在 吗 嗎 就 都 也 有 啊 吧 他 她 它 们 們 我们 我們 你们 你們 这 這 那 个 個 呢 和 去 要 会 會 说 說 很 还 還 没 沒 没有 沒有 到 什么 什麼 可以 一个 一個 今天 明天 现在 現在 怎么 怎麼 因为 因為 所以 但是 知道 时候 時候 想 看 来 來 做 给 給 跟 吃 上 下 里 再 又 才 对 對 能 得 过 過 着 把 被 让 讓 係 唔 嘅 咗 喺 佢 哋 冇 啲 嗰 乜 點 呀 喎 囉 啦 嘛
は が を に の で と も た だ て な い か よ ね ます です した する これ それ あれ この その`.split(/\s+/),
);
// Filler in other languages, used only when somebody writes in them: "die" and "sin" are not filler in English.
const OTHER = {
  es: [
    "que de la el por para está pero muy porque los las una estoy",
    "vamos vengo vienes viene ven voy hora horas llego llegué llegas salgo sales sale dices dice digo haces cosas gente momento lado luego casi hacia desde cual cuál cuanto cuánto cuantos cada todas otros otras alguna algún ningún ninguna sino pues que de no a la el es y en lo un por qué me una te los se con para mi está si bien pero yo eso las sí su tu aquí del al como le más esto ya todo esta muy hay ahora algo estoy tengo nos tú nada cuando ha este sé estás así puedo cómo quiero sólo solo soy tiene o él fue ser hacer son todos era eres vez tienes creo ella he ese voy puede sabes sus porque quién nunca dónde quieres esa dos tan estaba mejor están va mucho hace entonces tenemos puedes ahí ti ver alguien hasta sin mí sobre decir uno siempre ir también antes has ni mis día estar estamos noche nadie otra quiere parece poco vas sea les donde mismo hecho dijo pasa otro mañana tarde noches tardes próxima próximo hoy hola q xq tmb pues cosa",
  ],
  fr: [
    "je est pas les des une pour dans avec mais suis c'est",
    "quel quelle quels quelles vu vois voit fais font allez vais va viens vient dois doit faut avais avait étais étaient déjà juste rentre arrive j'arrive passe prends prend mets donne j'avais j'étais j'en y'a c'était qu'il qu'elle qu'on d'un d'une l'autre l'heure heure heures soir matin journée semaine besoin envie moment truc chose choses gens je de est pas le vous la tu que un il et à a ne les ce en on ça une ai pour des moi qui nous mais y me dans du bien elle si tout plus non mon suis te au avec va oui toi fait ils as être faire se était sur quoi ici sais lui ma rien dire où pourquoi quand par son sont cette alors comme avoir ta peut êtes ont veux jamais votre notre aussi même encore très trop deux aller voir peux sans était chose ton dit deux jour demain aujourd'hui là cest jai jsuis quil quand après avant leur leurs sa ses mes tes ces",
  ],
  pt: [
    "não você uma para com está isso mas são também",
    "que não o de a é você e eu um se me para do uma está isso com ele por te na no em os mas da ela vai as bem aqui ser estou tem como foi meu minha isto tudo ter já nos mais seu sua então quando muito quem lá só ao vou agora sim pode dos era tenho sabe tá pra pro das onde porque nada estava também pq vc tb hoje amanhã depois",
  ],
  de: [
    "ich nicht und das ist ein der auch wir aber",
    "ich sie das ist du nicht die es und der wir was zu er ein in mir mit ja wie den auf mich dass so hier eine wenn hat all sind von dich war haben für an habe da nein bin noch dir uns sich nur einen kann dem auch als hast sein ihn aus ihr nichts hab hatte gibt geht wäre werden aber mein jetzt wird denn schon doch wo warum etwas mehr oder immer im bist einfach am nach um wer weiß morgen heute dann muss mal",
  ],
  it: [
    "che non di sono per una con anche questo perché",
    "che non di e la il un a per in sono mi si ho lo ma ti ha cosa le una è con da se io come ci no questo hai del bene tu mio al qui solo me mia della te più era gli lui sei perché so dei tutto quello su questa c'è chi quando fare essere fatto ora voglio nel suo sta puoi anche ne detto ancora va dove siamo sempre niente abbiamo devo molto allora oggi domani",
  ],
  ar: [
    "انا ما في من على شو مش",
    "انا أنا انت أنت انتي إنت انتو هو هي احنا نحن هم ما لا مش مو ليس في من على عن مع الى إلى لـ ب و يا او أو بس لكن شو ايش إيش ماذا وش ليش ليه لماذا كيف وين فين اين أين متى ايمتى امتى مين هل هذا هذه هاد هاي هيك ذا ده دي هون هنا هناك هلا هلق الحين دلوقتي الان الآن كان كنت كانت يكون رح راح عم بدي بدك ابي ابغى عايز عاوز عندي عندك عنده كل كلها شي شيء حاجة كتير كثير شوي اكثر أكثر لسا لسه بعد قبل اليوم بكرا بكرة امبارح أمس الساعة كم اذا إذا لو ان أن إن انه أنه اني اللي الي لي لك له لها معي معك فيك فيي فيه فيها منك منه عشان علشان لان لأن قد لقد ثم جدا ايضا غير نفس واحد يعني جاي بالبيت",
  ],
  tl: [
    "ako naman lang mga hindi yung kasi ikaw",
    "ako ang ng na sa ko mo ka ba lang naman yung kasi hindi mga po siya ikaw ito yan dito may wala pa din rin si ni kung para pero at o nga na-na tayo kami nila niya sya di pag kay",
  ],
};
const DRY = new Set(
  "k kk kay ok okay okk oki lol yeah yea ya yep yup yes no nah nope sure fine cool nice mhm mm hm hmm idk same bet true haha hah word aight alright np ty thx whatever".split(
    " ",
  ),
);
/** Words nobody minds a stranger reading. Any other word is hidden in what is shared, like names are. */
const HARMLESS = new Set([
  ...DRY,
  ...`lmao lmfao rofl hehe jaja jeje kkkk хаха 哈哈 呵呵 ㅋㅋ ㅎㅎ 嗯 好 好的 hey hi hello yo bro bruh dude omg omfg wow oh ah ooh ugh eh sorry thanks please pls plz welcome congrats yay woo damn dang gosh crazy insane wild literally honestly basically actually seriously exactly totally obviously amazing awesome perfect funny weird cute happy excited tired hungry bored busy early sleep nap morning
lmk man wait shot fr ngl tbh tbf imo bet vibe vibes mood swear legit lowkey deadass smh btw omw wyd hbu wbu gn gm home free food eat eating cook cooking sleeping asleep awake outside downstairs upstairs hello sup chill chilling watching playing buy shopping store weather hot cold warm guys girl dog cat
rent dishes laundry groceries dinner lunch breakfast brunch coffee pizza sushi tacos ramen burger burgers beer wine snack snacks cake gym run hike bike ski skiing snow snowing rain raining beach pool sun summer winter spring fall autumn christmas thanksgiving halloween easter birthday wedding party concert tickets ticket movie show game games playoffs league soccer hockey football basketball tennis golf flight flights airport plane train bus uber car parking drive driving trip vacation hotel airbnb packing moving boxes couch keys door school class classes exam exams midterm midterms finals essay homework thesis lecture library meeting meetings deadline office laptop wifi charger`.split(
    /\s+/,
  ),
]);
/**
 * Not to be quoted: a text with a word that nobody wants to see (hush), or with a number that can be a code, a card, an
 * address or a price.
 */
const secret = (t) =>
  /\d{4}|\d[\s-]\d{3}\b|[$€£¥₹]\s?\d|\d\s?[$€£¥₹]|\b\d+[a-z]? (\p{L}+ ){1,2}(st|street|ave|avenue|rd|road|blvd|dr|drive|lane|ln)\b/iu.test(
    t,
  ) || wordsIn(t).some(hush);
const LANGS = Object.values(OTHER).map(([marks, all]) => [
  new Set(marks.replace(/'/g, "").split(" ")),
  new Set(all.replace(/'/g, "").split(" ")),
]);
/** A reaction that arrived as text, the way phones without iMessage send it: Loved “see you there”. */
const REACTION =
  /^(liked|loved|disliked|laughed at|emphasized|questioned|reacted .{1,12} to|removed an? .{1,20} from) (["“«].*["”»]|an? (image|photo|video|movie|attachment|link|sticker|gif))\s*$/is;
const KINDS = [
  [/^loved/i, "heart"],
  [/^liked/i, "like"],
  [/^disliked/i, "dislike"],
  [/^laughed at/i, "haha"],
  [/^emphasized/i, "bang"],
  [/^questioned/i, "what"],
  [/^reacted (😂|🤣)/iu, "haha"],
  [/^reacted/i, "other"],
];
/** Takes the reactions that arrived as text out of the list and pins each to the text it quotes: the newest one in that
 *  chat, by somebody else, that starts with the quoted words. One per person and text, the last one counts. */
function pinReactions(list) {
  const out = [];
  const chats = new Map();
  for (const m of list) {
    const id = m.chatId || m.chat;
    const said = chats.get(id) || chats.set(id, []).get(id);
    if (!m.text || !REACTION.test(m.text)) {
      out.push(m);
      said.push(m);
      if (m.pinned) {
        m.re = m.re.filter((r) => !r.text);
        m.pinned = false;
      }
      continue;
    }
    const quote = m.text.match(/["“«](.*)["”»]\s*$/s)?.[1].replace(/(…|\.\.\.)$/, "");
    const k = KINDS.find(([re]) => re.test(m.text))?.[1];
    const gone = /^removed/i.test(m.text);
    if (!quote || (!k && !gone)) continue;
    for (let i = said.length - 1; i >= Math.max(0, said.length - 500); i--) {
      const x = said[i];
      if ((x.me === m.me && (m.me || !m.group || x.who === m.who)) || !x.text?.startsWith(quote)) continue;
      x.re = (x.re || []).filter((r) => r.me !== m.me || (!m.me && r.who !== m.who));
      x.pinned = true;
      if (!gone) x.re.push({ k, me: m.me, who: m.who, text: true });
      break;
    }
  }
  return out;
}
const DOUBLES =
  /^(good|cool|food|too|soon|mood|noon|need|see|seen|free|week|sleep|all|well|will|tell|still|miss|kiss|guess|class|happy|really|ass|egg|bookk?)$/;
const KIN =
  "mom mum mommy mummy mama mami mamma momma mother ma dad daddy papa papi pops pa father baba abba appa umma eomma amma grandma grandpa grandmother grandfather granny gran grammy gramps nana nanna nonna nonno opa oma abuela abuelo abuelita aunt auntie aunty uncle tia tio sis sister brother cousin wife wifey husband hubby son daughter parents stepmom stepdad stepmother stepfather 妈 妈妈 媽媽 爸 爸爸 奶奶 爷爷 爺爺 外婆 外公 姐姐 哥哥 妹妹 弟弟 老婆 老公 엄마 아빠 언니 오빠 누나 할머니 할아버지".split(
    " ",
  );
const MORE_KIN =
  "madre padre mamita papito abuelita abuelito tía tío hermana hermano hija hijo esposa esposo suegra suegro maman mère père mamie papy tante tonton oncle soeur sœur frère fille fils cousine épouse mamãe papai filha filho irmão avó vovó marido mutti vati mutter vater bruder schwester tochter sohn onkel mamma babbo sorella fratello nonni zia zio moglie moeder vader broer мама папа мамочка папочка мамуля бабушка дедушка сестра брат тётя дядя сын дочь муж жена ماما بابا امي أمي ابي أبي ابوي اختي أختي اخوي أخي جدتي جدي تيتا خالتي خالي عمتي عمي زوجي زوجتي אמא אבא סבתא סבא אחותי אחי مامان مادر پدر nanay tatay ammi abbu annem babam mẹ お母さん お父さん ママ パパ 母 父 お姉ちゃん お兄ちゃん おばあちゃん おじいちゃん 老妈 老爸 媽咪 爹地 老媽".split(
    " ",
  );
/** Also a name somewhere, like Mae, Irma or Lola: kept out of the jokes, and not called family out loud. */
const MAYBE_KIN =
  "mae pai irma lola lolo ate kuya tita tito didi bhai maa mor far anne avo familia família famille familie fam".split(" ");
const FAMILY = new Set([...KIN, ...MORE_KIN].map((w) => w.normalize("NFD").replace(/\p{M}/gu, "").normalize("NFC")));
const KINDRED = new Set([...FAMILY, ...MAYBE_KIN]);
const KIN_FIRST = /^(aunt|auntie|aunty|uncle|grandma|grandpa|granny|cousin)$/;
const nameParts = (name) =>
  noMarks(name)
    .toLowerCase()
    .split(/[^\p{L}\p{N}]+/u)
    .filter(Boolean);

/**
 * The same sign three times in a row. A regular expression for that is the slowest thing in WebKit. letters: only a letter
 * counts, large or small.
 */
function thrice(s, letters = false) {
  if (letters) s = s.toLowerCase();
  for (let i = 2; i < s.length; i++) {
    const c = s.charCodeAt(i);
    if (c === s.charCodeAt(i - 1) && c === s.charCodeAt(i - 2) && (!letters || /\p{L}/u.test(s[i]))) return true;
  }
  return false;
}
/**
 * One spelling for a word that is typed in many ways. A year has a million words and some ten thousand different ones, so
 * each is worked out once.
 */
const spelled = new Map();
function normal(raw) {
  let w = spelled.get(raw);
  if (w === undefined) {
    if (spelled.size > 200000) spelled.clear();
    spelled.set(raw, (w = spell(raw)));
  }
  return w;
}
function spell(raw) {
  let w = raw.replace(/'/g, "");
  if (/^(哈{2,}|呵{2,}|ㅋ{2,}|ㅎ{2,}|笑{2,})$/.test(w)) return w.slice(0, 2);
  if (w.length > 3) {
    if (/^[ah]+$/.test(w) && w.includes("ha")) return "haha";
    if (/^[he]+$/.test(w) && w.includes("eh")) return "hehe";
    if (/^(ja|je|ji){2,}j?$/.test(w)) return w.slice(0, 4);
    if (/^[ах]+$/.test(w) && w.includes("ха")) return "хаха";
    if (/^k{4,}$/.test(w)) return "kkkk"; // how Brazil laughs
    if (/^(l+o+)+l+[sz]*$/.test(w)) return "lol";
    if (/^l+m+a+o+$/.test(w)) return "lmao";
    if (/^l+m+f+a+o+$/.test(w)) return "lmfao";
    if (/^[χα]+$/.test(w) && w.includes("χα")) return "χαχα";
    if (/^(hi){2,}h?$/.test(w)) return "hihi";
  }
  if (/^(ه[اه]*ه[اه]*|ح{3,}|خ{3,}|ח{2,}|x+d+|m+d+r+|p+t+d+r+)$/.test(w))
    return /^m/.test(w) ? "mdr" : /^p/.test(w) ? "ptdr" : /^x/.test(w) ? "xd" : w[0].repeat(3);
  if (thrice(w)) {
    const two = w.replace(/(.)\1{2,}/g, "$1$1");
    w = DOUBLES.test(two) ? two : w.replace(/(.)\1{2,}/g, "$1");
  }
  return w;
}
const segmenter = typeof Intl !== "undefined" && Intl.Segmenter ? new Intl.Segmenter("zh", { granularity: "word" }) : null;

export function wordsIn(text) {
  const out = [];
  if (!text) return out;
  let clean = text.toLowerCase();
  if (/[@/.]/.test(clean))
    clean = clean.replace(
      /\S+@\S+|\b[a-z]+:\/\/\S+|\bwww\.\S+|\b[\w-]+(\.[\w-]+)*\.(com|ca|org|net|io|co|app|gg|be|me|ly|tv|uk|us|edu|gov|cn|to|fm|link)\b(\/\S*)?/g,
      " ",
    );
  if (/\d/.test(clean)) clean = clean.replace(/\S*\d\S*/g, " ");
  if (/[\u2018\u2019\u02bc]/.test(clean)) clean = clean.replace(/[\u2018\u2019\u02bc]/g, "'");
  for (const m of clean.matchAll(/[\p{L}\p{M}][\p{L}\p{M}']*/gu)) {
    if (segmenter && CJK.test(m[0])) {
      for (const s of segmenter.segment(m[0].replace(/(.)\1{2,}/gu, "$1$1"))) if (s.isWordLike) out.push(normal(s.segment));
    } else out.push(normal(m[0]));
  }
  return out;
}

// ---------- helpers ----------
const localDay = (t) => {
  const d = new Date(t);
  return Math.round(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / DAY);
};
const dayDate = (n) => {
  const d = new Date(n * DAY);
  return new Date(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate());
};
const top = (map, n) => [...map.entries()].sort((a, b) => b[1] - a[1]).slice(0, n);
const quoteOf = (text, max = 90) => {
  const s = String(text || "")
    .replace(/\s+/g, " ")
    .trim();
  return s && s.length <= max && !/https?:\/\//.test(s) ? s : null;
};

/** Wrapped season is November and December. In any other month the year to tell is the one that finished. */
export const seasonYear = (now = new Date()) => (now.getMonth() >= 10 ? now.getFullYear() : now.getFullYear() - 1);

/** The season's year, or the newest one with enough in it (mac/Year.swift has the same rule). */
export function pickYear(messages, now = new Date()) {
  const counts = new Map();
  const wanted = seasonYear(now);
  for (const m of messages) {
    const y = new Date(m.t).getFullYear();
    counts.set(y, (counts.get(y) || 0) + 1);
  }
  if ((counts.get(wanted) || 0) >= 50) return wanted;
  const past = [...counts].filter(([y]) => y <= now.getFullYear());
  const best =
    past.filter(([, n]) => n >= 50).sort((a, b) => b[0] - a[0])[0] || past.sort((a, b) => b[1] - a[1] || b[0] - a[0])[0];
  return best ? best[0] : wanted;
}

/** A chat with your own number: every note shows up twice, once from each side. */
function isSelf(c, owner) {
  if (c.group) return false;
  if (owner && c.name.trim().toLowerCase() === owner.trim().toLowerCase()) return true;
  let twice = 0;
  for (let i = 1; i < c.list.length; i++) {
    const a = c.list[i - 1];
    const b = c.list[i];
    if (a.me !== b.me && a.text && a.text === b.text && b.t - a.t < 10000) twice++;
  }
  return c.n >= 6 && twice / c.n > 0.3;
}
/** Machines that text you: short codes, business ids, and numbers you never answered. */
const isCode = (c) =>
  /^\+?\d{3,6}$/.test(c.name.replace(/[\s-]/g, "")) ||
  (/^urn:biz|^[A-Z0-9-]{3,11}$/.test(c.handle || "") && !/\d{7}/.test(c.handle));
const isRobot = (c) => isCode(c) || c.mine < 3 || c.n - c.mine < 3;

// ---------- names ----------
const TITLE =
  /^(dr|mr|mrs|ms|miss|mx|prof|professor|coach|sir|rev|father|sister|brother|aunt|auntie|aunty|uncle|tia|tio|grandma|grandpa|cousin|big|lil|little|old|the|my|dj|st|saint|ah|hinge|tinder|bumble|work|gym|school|uni|uber|neighbor|neighbour|roommate)$/;
const OF =
  // OF: "Omars mom" is not Omar
  /^(mom|mum|mama|mother|dad|papa|father|parents|sister|sis|brother|bro|wife|husband|gf|bf|girlfriend|boyfriend|friend|roommate|cousin|aunt|uncle|grandma|grandpa|nanny|teacher|coach)$/;
const NUMBER = /^\+?[\d\s().-]{7,}$/;
const wide = (s) => [...s].reduce((n, x) => n + (CJK.test(x) ? 2 : 1), 0);
/**
 * A name as a sentence says it, one line at most: whole words of a long one, and the "…" only inside a long word. A number
 * does not break after "+1", and a mail address is what stands before the "@".
 */
const cut = (s) => {
  if (NUMBER.test(s)) return s.replace(/ /g, "\u00a0");
  const said = /^\S+@\S+$/.test(s) ? s.split("@")[0] : s;
  const words = said.split(/\s+/);
  if (wide(said) <= 24) return said;
  let out = words[0];
  for (const w of words.slice(1)) {
    if (wide(`${out} ${w}`) > 24) break;
    out += ` ${w}`;
  }
  if (wide(out) < 6) out = said; // "The" and then one very long word
  if (wide(out) <= 24) {
    for (let was = ""; was !== out; ) {
      was = out;
      out = out
        .replace(/[\s,;:&(+–-]+$/u, "")
        .replace(/ (the|a|an|of|with|and|or|to|for|in|on|at|by|my|our|y|de|del|la|el|et|du|und|der|die)$/i, "");
    }
    return out;
  }
  let short = "";
  for (const x of out) {
    if (wide(short + x) > 21) break;
    short += x;
  }
  return `${short}…`;
};
/** The first name, if it can stand alone: "Dr. Sarah Lee", "My Love" and "💕 Alex" stay whole. */
function firstName(c) {
  const full = c.name.trim();
  const first = (c.first || full.split(/\s+/)[0]).trim();
  if (
    NUMBER.test(full) ||
    full.includes("@") ||
    (!c.first && full.split(/\s+/).length > 3) ||
    OF.test(
      nameParts(full)
        .slice(1)
        .find((w) => w !== "s") ?? "",
    )
  )
    return full;
  return /['\u2019]s$/i.test(first) ||
    TITLE.test(first.toLowerCase().replace(/\.$/, "")) ||
    !/^\p{L}[\p{L}\p{M}'’. -]+$/u.test(first)
    ? full
    : first;
}
/** What the story calls each chat: a first name when nobody else has it, a group's own name, or two of its members. */
function setLabels(chats, hidden) {
  const people = chats.filter((c) => !c.group);
  const count = new Map();
  const gone = new Set(
    hidden.flatMap((c) => nameParts(c.name)).filter((w) => w.length > 2 || CJK.test(w) || (w.length === 2 && !FILLER.has(w))),
  );
  for (const c of people) {
    const f = firstName(c).toLowerCase();
    count.set(f, (count.get(f) || 0) + 1);
  }
  for (const c of people) {
    const only = count.get(firstName(c).toLowerCase()) === 1;
    const end = c.name.trim().split(/\s+/).slice(1).at(-1);
    c.label = only
      ? cut(firstName(c))
      : wide(c.name.trim()) <= 24 || !end
        ? cut(c.name.trim())
        : `${firstName(c)} ${[...end][0].toUpperCase()}.`;
    // for the card: "Maya C." when there are two of them
    c.short = only || !end || firstName(c) === c.name.trim() ? c.label : `${firstName(c)} ${[...end][0].toUpperCase()}.`;
  }
  // still alike: then the whole name
  for (const c of people) if (people.some((x) => x.label === c.label && x.name.trim() !== c.name.trim())) c.long = true;
  for (const c of people) if (c.long) c.label = c.short = c.name.trim();
  for (const c of chats)
    if (c.group) {
      const members = c.name.split(/, | \+\d+$/).filter(Boolean);
      const unnamed = c.unnamed ?? /, .| \+\d+$/.test(c.name);
      if (!c.name.trim() || (unnamed && (hidden.length || !members.length)) || nameParts(c.name).some((w) => gone.has(w)))
        c.label = "a group chat";
      else
        c.label = unnamed
          ? `${members.slice(0, 2).map(cut).join(", ")}${members.length > 2 || /\+\d+$/.test(c.name) ? " & co" : ""}`
          : cut(c.name.trim());
      c.unnamed = c.label === "a group chat" || unnamed;
    }
}

// ---------- the year ----------
/**
 * all: [{ t, me, who, chat, chatId, group, text?, handle?, first?, saved?, unnamed?, re?: [{ k: "haha" | "heart" | ...,
 * me, who }] }]
 * opts: { year, now, hide: chat ids to leave out by name, pick: { a question: chat id or "skip" },
 * owner: full name of the person whose texts these are, earlier: true if there are messages from before this year }
 * stickers: the ones you sent, see findSticker, first: called with the counts that the first answer needs, long before the
 * rest is there } A text may carry `read`, the time it was opened, and `dl`: true when Messages says "Delivered" under it.
 */
export function computeWrap(all, opts = {}) {
  const now = opts.now ?? new Date();
  const year = opts.year ?? pickYear(all, now);
  const y0 = new Date(year, 0, 1).getTime();
  const y1 = Math.min(new Date(year + 1, 0, 1).getTime(), now.getTime() + DAY);
  const ofYear = all.filter((m) => m.t >= y0 && m.t < y1).sort((a, b) => a.t - b.t);
  const msgs = pinReactions(ofYear);
  const chats = new Map();
  const sameGroup = new Map(); // Messages can keep one group in two rows, one for iMessage and one for SMS
  let hasText = 0;
  let sent = 0;
  let quarter = null;
  let h = 0;
  let day = 0;
  for (const m of msgs) {
    const q = Math.floor(m.t / 900000);
    if (q !== quarter) {
      quarter = q;
      h = new Date(m.t).getHours();
      day = localDay(m.t);
    } // in order of time, so all texts of a quarter of an hour share one Date
    m.h = h;
    m.day = day;
    if (m.group && m.chat && m.chatId) {
      const g = sameGroup.get(m.chat);
      if (!g) sameGroup.set(m.chat, m.chatId);
      else m.chatId = g;
    }
    const id = m.chatId || m.chat;
    let c = chats.get(id);
    if (!c)
      chats.set(
        id,
        (c = {
          id,
          name: String(m.chat || (m.group ? "" : "Unknown")),
          handle: m.handle,
          group: !!m.group,
          first: m.first,
          saved: m.saved,
          unnamed: m.unnamed,
          n: 0,
          mine: 0,
          days: new Map(),
          list: [],
        }),
      );
    c.n++;
    if (m.me) {
      c.mine++;
      sent++;
    }
    c.days.set(m.day, (c.days.get(m.day) || 0) + 1);
    c.list.push(m);
    if (m.text) hasText++;
  }
  const hide = opts.hide instanceof Set ? opts.hide : new Set(opts.hide || []);
  const lastName = (opts.owner || "").trim().split(/\s+/).slice(1).at(-1) || "";
  const every = [...chats.values()].sort((a, b) => b.n - a.n);
  const hidden = every.filter((c) => hide.has(c.id) || hide.has(`who:${c.name}`));
  // somebody who is only in groups
  for (const id of hide)
    if (id.startsWith("who:") && !hidden.some((c) => c.name === id.slice(4))) hidden.push({ name: id.slice(4) });
  setLabels(every, hidden);
  // Conversations: people who write back and groups you write in. Not shops, codes or notes to yourself.
  const real = every.filter((c) => (c.group ? c.mine > 0 : !isRobot(c) && !isSelf(c, opts.owner)));
  const counted = real.length ? real : every;
  const shown = real.filter((c) => !hidden.includes(c));
  const people = shown.filter((c) => !c.group);

  // A bare number never answers "who", unless there are no saved people at all.
  const isNumber = (name) => NUMBER.test(name) || String(name).includes("@");
  const isSaved = (c) => c.saved ?? !isNumber(c.name);
  const some = people.some(isSaved);
  const numbers = new Set(some ? people.filter((c) => !isSaved(c)).map((c) => c.id) : []);
  const bare = (x) => numbers.has(x.id);

  // Who starts, and what was sent: from conversations only, hidden people included, so totals never move.
  let received = 0;
  let starts = 0;
  let startsMine = 0;
  for (const c of counted) {
    received += c.n - c.mine;
    let prev = -Infinity;
    for (const m of c.list) {
      if (m.t - prev > NEW_CONVO_GAP) {
        starts++;
        if (m.me) startsMine++;
      }
      prev = m.t;
    }
  }
  // a courier who wrote once: the texts to them are in the number on the first slide too
  for (const c of every)
    if (!counted.includes(c) && !c.group && c.mine && !isCode(c) && !isSelf(c, opts.owner)) received += c.n - c.mine;
  let streak = { name: "", days: 0 };
  for (const c of people) {
    const sorted = [...c.days.keys()].sort((a, b) => a - b);
    let run = 1;
    let best = 1;
    for (let i = 1; i < sorted.length; i++) {
      run = sorted[i] - sorted[i - 1] === 1 ? run + 1 : 1;
      if (run > best) best = run;
    }
    if (best > streak.days) streak = { id: c.id, name: c.name, label: c.label, days: best };
  }
  // The year starts on January 1, or at the first text when there is nothing older: a new phone is not a quiet spring.
  const earlier = opts.earlier ?? all.some((m) => m.t < y0);
  const last = msgs.length ? msgs.at(-1).day : localDay(new Date(year, 11, 31).getTime());
  const first = earlier || !msgs.length ? localDay(y0) : msgs[0].day;
  const spanDays = Math.max(1, last - first + 1);
  const today = Math.min(localDay(now.getTime()), localDay(new Date(year, 11, 31).getTime()));
  // one text on January 4 is not one every four days. With more, the year ends where the texts do: the file can be old
  const days = msgs.length < 300 ? Math.max(spanDays, today - first + 1) : spanDays;
  const wrap = {
    owner: opts.owner || "",
    year,
    // on a Mac that has got no texts for weeks nobody knows what is so today: the answer can be on the iPhone
    current: year === now.getFullYear() && localDay(now.getTime()) - last <= 14,
    total: msgs.length,
    sent,
    received,
    perDay: Math.round(sent / days),
    days,
    topChats: shown.slice(0, 5).map((c) => ({ ...tag(c), n: c.n, group: c.group })),
    startShare: starts ? Math.round((startsMine / starts) * 100) : 0,
    streak,
  };
  // The first answer needs nothing else, and the rest takes fifteen times as long: whoever plays the story can begin with it.
  opts.first?.({ ...wrap, rank: opts.pick?.rank === "skip" || !ranked(wrap) ? null : rankOf(wrap, opts.age) });
  // What you say to somebody who never answers is said too: "all of them to Ben" is wrong when half of them went there.
  const talk = new Set(
    [...counted, ...every.filter((c) => !c.group && c.mine && !isCode(c) && !isSelf(c, opts.owner))].map((c) => c.id),
  );
  const ctx = {
    bare,
    isNumber: (name) => some && isNumber(name),
    earlier,
    today: localDay(now.getTime()),
    msgs: msgs.filter((m) => talk.has(m.chatId || m.chat)),
    people,
    everybody: real.filter((c) => !c.group),
    shown,
    first,
    last,
    spanDays,
    now,
    text: hasText > msgs.length * 0.3,
    pick: opts.pick || {},
    owner: lastName,
    candidates: {},
    habits: opts.habits,
    everyName: new Set(every.flatMap((c) => nameWords(c))),
    anyName: new Set(
      every.flatMap((c) => [c.name, ...(c.group ? new Set(c.list.map((m) => m.who || "")) : [])]).flatMap(nameParts),
    ),
    /* without the names of chats: "climbing" is nobody's name because a group is called "Climbing crew" */ someone: new Set(
      every.flatMap((c) => (c.group ? [...new Set(c.list.map((m) => m.who || ""))] : [c.name])).flatMap(nameParts),
    ),
    current: wrap.current,
    hiddenName: new Set(
      hidden.flatMap((c) => [...nameWords(c), ...nameParts(c.name).filter((w) => w.length === 2 && !FILLER.has(w))]),
    ),
  };
  partings(ctx, msgs);
  ctx.losses = lossesIn(msgs);
  ctx.tender = tenderPeople(ctx);
  ctx.apart = apartPeople(ctx);
  wrap.loss = ctx.losses.length > 0; // somebody close to the reader died: the story jokes less
  // two months after a death nobody hears that somebody waited
  ctx.waited = (from, to) => ctx.losses.some((x) => x > from - 60 * DAY && x < to + 7 * DAY);
  // the days before and after it: no date, no hour and no habit from them
  ctx.mourns = (t) => ctx.losses.some((x) => t > x - 3 * DAY && t < x + 21 * DAY);
  ctx.split = (id) => {
    const c = people.find((c) => c.id === id);
    return !!c && parted(c);
  };
  // Somebody the story may name by itself in something that can be about anybody: not turned off, saved, and no words of a
  // death or a breakup.
  ctx.may = (c) => people.includes(c) && !bare(c) && !ctx.apart.has(c.id) && !parted(c);
  // A slide about nobody in particular is offered as on or off. False when there is nothing to say or the reader left it out.
  ctx.offer = (id, ok) => {
    if (ok) ctx.candidates[id] = [{ id: "on", name: "On" }];
    return ok && ctx.pick[id] !== "skip";
  };
  ctx.made = all.made === true; // the year of the page: we wrote every text in it
  ctx.shy = (text) => {
    const x = say({ text });
    return (
      GRIM.test(x) ||
      CLOSE.test(x) ||
      PRIVY.test(x) ||
      OVER.test(x) ||
      PLEAD.test(x) ||
      secret(x) ||
      (ctx.hiddenName.size && wordsIn(x).some(ctx.isHidden))
    );
  }; // nobody jokes about it, and nobody quotes it
  ctx.quote = (text, max, to) => {
    const q = quoteOf(text, max);
    const own = to ? nameParts(to.name) : [];
    return q &&
      (ctx.made || kindOf(q)) &&
      !ctx.shy(q) &&
      !ODD.test(q) &&
      wordsIn(q).every((w) => (FILLER.has(w) || HARMLESS.has(w) || DAILY.has(w) || own.includes(w)) && !LOADED.has(w))
      ? q
      : null;
  }; // to: whose chat it is, so that "theo??" may be said
  ctx.isHidden = (w) => ctx.hiddenName.has(w) || (w.endsWith("s") && ctx.hiddenName.has(w.slice(0, -1))); // "theo's"
  if (ctx.apart.has(wrap.streak.id) || bare(wrap.streak))
    Object.assign(wrap.streak, { id: "", name: "one person", label: "one person" }); // the longest stays the longest
  wrap.most = findMost(ctx, wrap);
  wrap.rank = findRank(ctx, wrap, opts.age);
  if (ctx.text) Object.assign(wrap, { word: findWord(ctx), left: findLeft(ctx, false), leftMe: findLeft(ctx, true) });
  wrap.quick = findQuick(ctx);
  wrap.slow = findSlow(ctx, wrap.quick);
  wrap.sticker = findSticker(ctx, opts.stickers);
  wrap.emoji = findEmoji(ctx);
  wrap.double = findDouble(ctx);
  wrap.talking = findTalking(ctx);
  wrap.fell = findFell(ctx, wrap.talking);
  wrap.arcs = findArcs(ctx, wrap);
  wrap.reacted = findReacted(ctx);
  wrap.reacts = findReacts(ctx, hidden);
  wrap.group = findGroup(ctx, hidden);
  wrap.first = findFirst(ctx);
  if (ctx.text) Object.assign(wrap, { phrase: findPhrase(ctx, wrap), ours: findOurs(ctx, wrap) });
  if (ctx.text) Object.assign(wrap, { reply: findReply(ctx), typo: findTypo(ctx), type: findType(ctx, wrap) });
  wrap.candidates = ctx.candidates;
  wrap.people = real
    .slice(0, 40)
    .map((c) => ({ id: c.id, name: c.name.trim() || c.label, n: c.n, group: c.group, hidden: hide.has(c.id) }));
  // People you share a group with and nothing else can be named in it, so they can be turned off too.
  const alone = new Map();
  const known = new Set(real.filter((c) => !c.group).map((c) => c.name));
  for (const c of real)
    if (c.group) for (const m of c.list) if (!m.me && m.who && !known.has(m.who)) alone.set(m.who, (alone.get(m.who) || 0) + 1);
  for (const [name, n] of top(alone, 25))
    if (n >= 40 || hide.has(`who:${name}`))
      wrap.people.push({ id: `who:${name}`, name, n, group: false, hidden: hide.has(`who:${name}`) });
  return wrap;
}

const tag = (c) => ({ id: c.id, name: c.name, label: c.label, short: c.short ?? c.label });
/** Words of a chat's name that point at somebody. */
const nameWords = (c) => wordsIn(c.name).filter((w) => w.length > 2 || CJK.test(w));

/**
 * How many others together have fewer texts with you than `c`, both ways: 2 to 10, "all" when it is more than all the rest
 * of the year, or 0.
 * Those with the most texts are taken first, also a number or somebody turned off, so that it is true in whatever order
 * they are listed.
 */
function beaten(c, everybody, all) {
  if (all > c.n && c.n > all - c.n) return "all";
  let k = 0;
  let sum = 0;
  for (const x of everybody
    .filter((x) => x !== c)
    .sort((a, b) => b.n - a.n)
    .slice(0, 10)) {
    sum += x.n;
    if (sum >= c.n) break;
    k++;
  }
  return k > 1 ? k : 0;
}
/** Who you text the most: the texts from you, because the card says the same names and numbers, however much or little came back.
 *  Nobody who never wrote back: isRobot has taken them out. Shares are of all that you sent, the number on the first slide. */
function findMost({ people, everybody, bare, apart, last }, { sent, received }) {
  const both = [...people].sort((a, b) => b.mine - a.mine || b.n - a.n);
  const list = both.filter((c) => !bare(c));
  const c = list[0];
  if (!c) return null;
  const others = both.filter((x) => x !== c);
  const next = others.slice(0, 2).reduce((a, x) => a + x.mine, 0);
  const ahead = both[0] !== c ? both[0].mine : 0;
  // a number that was never saved can still have more. One that went silent can be an ex whose card is deleted: "who is
  // that" is not asked
  const quiet = !!ahead && (apart.has(both[0].id) || parted(both[0]));
  return {
    ...tag(c),
    n: c.n,
    mine: c.mine,
    share: c.mine / sent,
    beats: beaten(c, everybody, sent + received),
    family: saysFamily(c),
    ahead,
    quiet,
    near:
      !apart.has(c.id) &&
      !parted(c) &&
      !NUMBER.test(c.name) &&
      !c.name.includes("@") &&
      // may "Maya needs to see this" be said: not of somebody who is gone, in any sense
      last - c.list.findLast((m) => !m.me).day <= 14,
    list: list.slice(1, 4).map((x) => ({ ...tag(x), n: x.n, mine: x.mine })),
    place: both.indexOf(c) + 1,
    rows: both
      .slice(both.indexOf(c) + 1)
      .slice(0, 3)
      .map((x) => (bare(x) ? { number: true, mine: x.mine } : { ...tag(x), mine: x.mine }))
      // as the story lists them: a number that was never saved keeps its place before somebody with a name
      .filter((x, i, all) => !x.number || all.slice(i).some((y) => !y.number)),
  };
}

/** Where the year stands next to other people. Direct messages are not texts, and a few days are not a year. */
const ranked = (wrap) => wrap.sent >= 50 && wrap.days >= 14;
function findRank(ctx, wrap, age) {
  return ctx.offer("rank", ranked(wrap)) ? rankOf(wrap, age) : null;
}

/**
 * The habits that say what kind of texter somebody is: src/type.js weighs them. The words are fixed lists, so nothing
 * private can come up.
 */
const LATE =
  /\b(just (saw|seeing|seen) (this|these|your (text|message|msg|call)s?)(?=\s*($|[.!?,]|sorry|my bad|lol|haha))|(sorry|omg),? (i )?(just woke up|fell asleep|passed out|was (asleep|sleeping|driving|busy|in (a|the) (meeting|shower)|at (work|the gym)))|sorry for the (late|slow)|(late|slow) (reply|response)|forgot to (reply|respond|answer|text (you )?back))\b/i;
const CROSS = /\b(u+g+h+|a+r+g+h+|wtf|ffs|smh|istg|stfu|annoying|annoyed|pissed)\b|\?{3,}/gi;
const YAY = /\b(ya+y+|woo+(hoo+)?|love|excited|amazing|can't wait|thank you|congrats)\b/gi;
const PLAN =
  /\b(what time|what day|works for me|works for you|let's (?:book|schedule|plan)|are you free|are you available|i'm free|reschedule|calendar|schedule|confirm|appointment|meeting|deadline|booked|reservation)\b/gi;
const CLOCK = /\b(at|by|around|until|from) \d{1,2}(:\d\d)?\b|\b\d{1,2}(:\d\d)? ?[ap]\.?m\b/i;
const ASKS =
  /\?|^(who|what|when|where|why|how|which) (you|u|we|it|he|she|they|that|this|the|did|do|are|is|was|time|one|happened)\b|^(are|did|do|does|is|can|could|will|would) (you|u|we|he|she|they)\b/i;
function findType(ctx, wrap) {
  const h = {
    n: 0,
    words: 0,
    total: 0,
    late: 0,
    night: 0,
    inGroups: 0,
    asked: 0,
    got: 0,
    again: 0,
    turns: 0,
    record: 0,
    // "the insomniac" says the same as the slide about the hours, or nothing
    elsewhere: elsewhere(ctx) || lateShare(ctx.msgs) < 0.03,
    emoji: wrap.emoji?.n >= 10 ? wrap.emoji.emoji : undefined,
    word: wrap.word?.word,
  };
  const cross = { n: 0, words: new Map(), days: new Array(7).fill(0) };
  const yay = { n: 0, marks: 0, words: new Map() };
  const plan = { n: 0, words: new Map() };
  const groups = new Set();
  const gaps = [];
  const up = (map, k) => map.set(k, (map.get(k) || 0) + 1);
  const all = (re, text, map, as = (w) => w) => {
    const hit = text.match(re);
    if (hit) for (const w of hit) up(map, as(w.toLowerCase()));
    return !!hit;
  };
  const plain = (w) =>
    /^\?/.test(w)
      ? "???"
      : /^u+g/.test(w)
        ? "ugh"
        : /^a+r+g/.test(w)
          ? "argh"
          : /^ya+y/.test(w)
            ? "yay"
            : /^woo/.test(w)
              ? "woohoo"
              : w;
  for (const m of ctx.msgs) {
    if (m.me && m.h < 5) h.night++; // photos too: they are in the number on the first slide
    if (!m.text) continue;
    const asks = !m.group && ASKS.test(m.text);
    if (!m.me) {
      if (asks) h.got++;
      continue;
    }
    const text = m.text.replace(/[\u2018\u2019]/g, "'");
    const marks = text.length - text.replaceAll("!", "").length;
    h.n++;
    h.total += m.words?.length ?? 0;
    if (asks) h.asked++;
    if (m.group) {
      h.inGroups++;
      groups.add(m.chatId || m.chat);
    }
    if (LATE.test(text)) h.late++;
    if (all(CROSS, text, cross.words, plain)) {
      cross.n++;
      cross.days[new Date(m.t).getDay()]++;
    }
    if (all(YAY, text, yay.words, plain) || marks) yay.n++;
    yay.marks += marks;
    if (all(PLAN, text, plan.words) || CLOCK.test(text)) plan.n++;
  }
  for (const c of ctx.people) {
    if (ctx.tender.has(c.id)) continue; // somebody who is gone never answers
    let ask = null;
    let prev = null;
    let run = [];
    const close = () => {
      if (run.length) {
        h.turns++;
        if (run.some((m, i) => i && m.t - run[i - 1].t >= 5 * 60000)) h.again++;
        if (run.length > h.record) h.record = run.length;
        run = [];
      }
    };
    for (const m of c.list) {
      // an answer to a text that comes after half an hour of quiet, by day
      if (m.me) {
        run.push(m);
        if (ask) gaps.push(m.t - ask.t);
        ask = null;
      } else {
        close();
        if (!prev || m.t - prev.t >= HOUR / 2) ask = m.h >= 8 && m.h < 23 ? m : null;
      }
      prev = m;
    }
  }
  const best = (map, n = 3) =>
    top(map, n)
      .filter(([, k]) => k >= 5)
      .map(([word, k]) => ({ word, n: k }));
  Object.assign(h, {
    words: h.total / Math.max(1, h.n),
    groups: groups.size,
    answers: gaps.length,
    ms: median(gaps),
    under: gaps.filter((g) => g < 60000).length,
    cross: {
      n: cross.n,
      top: best(cross.words),
      day: Math.max(...cross.days) >= (cross.n / 7) * 1.4 ? DAYS[cross.days.indexOf(Math.max(...cross.days))] : null,
    },
    yay: { n: yay.n, marks: yay.marks, top: best(yay.words) },
    plan: { n: plan.n, top: best(plan.words) },
  });
  // whoever answers in nine minutes is no ghost, however often they say sorry
  if (h.answers < 20 || h.ms < 22 * 60000) h.late = 0;
  if (h.again < 60) h.again = 0; // and twenty second texts in a year are no spam
  if (ctx.habits) ctx.habits(h); // scripts/type.mjs looks at them
  // nobody is a hater in a hard year
  if (wrap.loss || ctx.hard || ctx.people.some(parted)) h.cross = { n: 0, top: [], day: null };
  // awake at night and slow to answer, and everybody knows why
  if (wrap.loss) Object.assign(h, { elsewhere: true, late: 0, answers: 0 });
  return ctx.offer("type", h.n >= 200) ? typeOf(h) : null;
}

/** Family, said out loud only when the whole name says so: "Mom", "Aunt Linda". "Tia Johnson" is just somebody's name. */
const saysFamily = (c) => {
  const w = nameParts(c.name).filter((x) => x !== "my");
  return w.length > 0 && (w.every((x) => FAMILY.has(x)) || (w.length > 1 && KIN_FIRST.test(w[0])));
};
/** Family in the widest sense, to keep them out of the slides that would be wrong or unkind about them. */
const isFamily = (c, owner) =>
  nameParts(c.name).some((w) => KINDRED.has(w)) ||
  /[妈媽爸爷爺奶姐哥弟妹叔姨舅姑伯婶嬸嫂]/.test(c.name) ||
  (!!owner && c.name.trim().toLowerCase().endsWith(` ${owner.toLowerCase()}`));

/** The best candidate for a slide, unless the reader chose another one or skipped it. Keeps the runners-up for swapping.
 *  Somebody in ctx.apart or `held`, or a bare number when there are saved people, is only ever a choice in the details. */
/** They say "the most" or "the fastest": when that one may not be named, the next one is no answer. */
const TOPMOST = new Set(["quick", "talking"]);
/** An unsaved number that is ahead is said, and the story goes on with the people who are saved. */
const SAVED = new Set(["quick"]);
/** Somebody who went silent is what these two are about. After a death, a breakup or private words they still say nothing. */
const SILENCE = new Set(["fell", "talking"]);
function choose(ctx, slide, list, held = () => false) {
  const seen = new Set();
  const wanted = ctx.pick[slide];
  const wait = (x) =>
    (ctx.apart.has(x.id) && !(SILENCE.has(slide) && ctx.apart.get(x.id) === "quiet")) ||
    ctx.bare(x) ||
    ctx.split(x.id) ||
    held(x);
  const each = list.filter((x) => !seen.has(x.id) && seen.add(x.id));
  const free = each.filter((x) => !wait(x));
  const rest = each.filter(wait);
  ctx.candidates[slide] = [...free.slice(0, 6), ...rest.slice(0, 4)].map((x) => ({ id: x.id, name: x.name }));
  if (wanted === "skip") return null;
  const asked = list.find((x) => x.id === wanted);
  const number = each[0] && ctx.bare(each[0]) && !ctx.apart.has(each[0].id);
  const first = number ? each.find((x) => !ctx.bare(x)) : each[0];
  if (asked || !TOPMOST.has(slide)) return asked || free[0] || null;
  if (!first || wait(first) || (number && !SAVED.has(slide))) return null;
  // an unsaved number is ahead: then the story says that it is about the people who are saved
  return number ? { ...first, saved: true } : first;
}

/** Your most used word, how often, and who hears it most. Filler does not count, in any language you write in. */
function findWord(ctx) {
  const { msgs, shown } = ctx;
  const counts = new Map();
  const alone = new Map();
  const ok = new Set(shown.map((c) => c.id));
  const mine = msgs.filter((m) => m.me && m.text);
  let total = 0;
  let filler = 0;
  for (const m of mine) {
    m.words = wordsIn(m.text);
    for (const w of m.words) {
      counts.set(w, (counts.get(w) || 0) + 1);
      total++;
      if (m.words.length <= 2) alone.set(w, (alone.get(w) || 0) + 1);
    }
  }
  const skip = [FILLER];
  for (const [marks, all] of LANGS) {
    let n = 0;
    for (const w of marks) n += counts.get(w) || 0;
    if (n > total * 0.02) skip.push(all);
  }
  const isFiller = (w) => skip.some((s) => s.has(w));
  for (const [w, n] of counts) if (isFiller(w)) filler += n;
  // In a language with no list here, filler is what never stands alone: a real answer often does ("lol", "ok").
  const known = filler > total * 0.2;
  ctx.common = (w) =>
    isFiller(w) || (w.length < 2 && !CJK.test(w)) || (!known && (alone.get(w) || 0) < (counts.get(w) || 0) * 0.15);
  const list = [...counts].filter(([w, n]) => n >= 5 && !ctx.common(w)).sort((a, b) => b[1] - a[1]);
  const isName = (w) => ctx.isHidden(w) || FAMILY.has(noMarks(w)) || (ctx.someone.has(w) && !HARMLESS.has(w));
  const best = list.filter(([w]) => !hush(w) && !isName(w)).slice(0, 5);
  const told = new Set(best.map(([w]) => w));
  const out = list.filter(([w, n]) => !told.has(w) && n > (best.at(-1)?.[1] ?? 0));
  // What is left out and has more uses is told, without the word: "that i can say out loud", or "names don't count" when
  // it is only names. gap: one of them stands between the others, so they have no places.
  const more = out.filter(([, n]) => n > best[0]?.[1]);
  const over = !more.length
    ? null
    : more.some(([w]) => hush(w) && !DISCREET.test(noMarks(w)) && !TOPIC.test(w))
      ? "word"
      : more.some(([w]) => hush(w))
        ? "private"
        : "name";
  const gap = out.length > more.length;
  if (!best.length || best[0][1] < Math.max(10, mine.length * 0.002)) return null; // six times in a year is no word of the year
  const [word, n] = best[0];
  const who = new Map();
  const safe = (w) => HARMLESS.has(w) && !ctx.anyName.has(w); // "summer" and "ty" can be friends
  for (const m of mine) {
    const id = m.chatId || m.chat;
    if (!ok.has(id)) continue;
    const k = m.words.filter((w) => w === word).length;
    if (k) who.set(id, (who.get(id) || 0) + k);
  }
  const hit = top(who, 1)[0];
  const share = hit ? hit[1] / n : 0;
  const to = hit && shown.find((c) => c.id === hit[0]);
  // "d'accord" and "ma'am" are counted without the sign and shown with it.
  const typed = (w) => {
    const as = new Map();
    for (const m of mine)
      if (m.words.includes(w))
        for (const [x] of m.text
          .toLowerCase()
          .replace(/[\u2018\u2019\u02bc]/g, "'")
          .matchAll(/[\p{L}\p{M}][\p{L}\p{M}']*[\p{L}\p{M}]/gu))
          if (x.includes("'") && x.replaceAll("'", "") === w) as.set(x, (as.get(x) || 0) + 1);
    const [x, k] = top(as, 1)[0] ?? [];
    return k > counts.get(w) / 2 ? x : w;
  };
  return {
    word: typed(word),
    n,
    over,
    gap,
    safe: safe(word),
    next: best
      .slice(1)
      .filter(([, k]) => k >= 5)
      .map(([w, k]) => ({ word: typed(w), n: k, safe: safe(w) })),
    who:
      share >= 0.15 && hit[1] >= 5 && !ctx.apart.has(to.id) && (to.group || ctx.may(to))
        ? { ...tag(to), n: hit[1], share }
        : null,
  };
}

/**
 * A year lived in another time zone: its clock says nothing about nights and mornings. The six hours with the fewest texts
 * are the sleep. The clock is another one when their middle is between 11 a.m. and 9 p.m. and no six hours of the night
 * are nearly as quiet: a bartender sleeps until noon and is at home, and somebody without a phone at work sleeps at night
 * as well.
 */
const elsewhere = (ctx) =>
  (ctx.abroad ??= (() => {
    const hours = new Array(24).fill(0);
    for (const m of ctx.msgs) hours[m.h]++;
    let night = Infinity;
    let day = Infinity;
    for (let h = 0; h < 24; h++) {
      let n = 0;
      for (let i = 0; i < 6; i++) n += hours[(h + i) % 24];
      const middle = (h + 3) % 24;
      if (middle >= 11 && middle < 21) day = Math.min(day, n);
      else night = Math.min(night, n);
    }
    return night > ctx.msgs.length * 0.03 && day * 3 < night;
  })());

/**
 * How much of what you send is from the nights, for "the insomniac". Ten different nights at least: one New Year's Eve is
 * no habit. A text after four is still that night only within an hour of the one before it, because four is also where
 * getting up starts.
 */
function lateShare(msgs) {
  const nights = new Set();
  let all = 0;
  let late = 0;
  let before = -Infinity;
  for (const m of msgs)
    if (m.me) {
      all++;
      if (m.h < 4 || (m.h < 5 && m.t - before <= HOUR)) {
        late++;
        before = m.t;
        nights.add(localDay(m.t - 5 * HOUR));
      }
    }
  return nights.size >= 10 ? late / all : 0;
}

const EMOJI = /\p{Extended_Pictographic}|\p{Regional_Indicator}/u;
const PLAIN = /^[\d#*\u00a9\u00ae\u2122]/;
const graphemes = typeof Intl !== "undefined" && Intl.Segmenter ? new Intl.Segmenter("en", { granularity: "grapheme" }) : null;
/** Who clearly gets the most of something (id, count): 15 or more, and a fifth more than the next one. */
const clearly = (got) => {
  const [first, next] = top(got, 2);
  return first?.[1] >= 15 && first[1] >= (next?.[1] ?? 0) * 1.2 ? { id: first[0], n: first[1] } : null;
};
/**
 * That one by name. Everybody was counted, also who is turned off or only a number: when the first one may not be named
 * nobody is, because the next one does not get the most.
 */
const named = (ctx, x) => {
  const c = x && ctx.everybody.find((p) => p.id === x.id);
  return ctx.may(c) ? { ...tag(c), n: x.n } : null;
};
/**
 * The honest answer "none": these questions come also when somebody hardly has any. ok: false when that is not known. Not
 * in a year with almost no texts, or it would be a story of nothing.
 */
const nothing = (ctx, id, ok) => (ctx.offer(id, !!ok && ctx.msgs.length >= 300) ? { none: true } : null);
/** The emoji in the texts you sent, each one counted, not the reactions. Skin tones of one emoji count together, and the
 *  one you use most is shown, with the person who gets the most of it. In a group it goes to nobody in particular. */
function findEmoji(ctx) {
  const kinds = new Map();
  if (graphemes)
    for (const m of ctx.msgs)
      if (m.me && m.text && EMOJI.test(m.text))
        for (const { segment: e } of graphemes.segment(m.text)) {
          if (!EMOJI.test(e) || PLAIN.test(e)) continue;
          const base = e.replace(/[\u{1F3FB}-\u{1F3FF}\uFE0F]/gu, "");
          const k = kinds.get(base) || kinds.set(base, { n: 0, as: new Map(), to: new Map() }).get(base);
          const id = m.chatId || m.chat;
          k.n++;
          k.as.set(e, (k.as.get(e) || 0) + 1);
          if (!m.group) k.to.set(id, (k.to.get(id) || 0) + 1);
        }
  const used = [...kinds.values()].sort((a, b) => b.n - a.n).slice(0, 5);
  const five = used.map((k) => ({ emoji: top(k.as, 1)[0][0], n: k.n }));
  const end = five.findIndex((x) => RUDE_EMOJI.test(x.emoji)); // the next one would be called the most used, and it is not
  const best = end < 0 ? five : five.slice(0, end);
  if (!used.length) return nothing(ctx, "emoji", ctx.text && graphemes);
  return ctx.offer("emoji", best.length > 0)
    ? {
        ...best[0],
        next: best.slice(1).filter((x) => x.n >= 3),
        who: named(ctx, clearly(used[0].to)),
        one: (top(used[0].to, 1)[0]?.[1] ?? 0) >= used[0].n / 2,
      }
    : null; // one: half of them or more go to one person, also when that one is not named
}

const median = (list) => {
  const s = [...list].sort((a, b) => a - b);
  return s.length ? (s[(s.length - 1) >> 1] + s[s.length >> 1]) / 2 : 0;
};
/**
 * How long somebody waited for each answer. Only a text that comes after half an hour of quiet counts: inside a
 * conversation everybody is quick. It has to arrive between 8 a.m. and 11 p.m. Every answer within a week counts, also one
 * of the next day: with a limit of three hours the number comes out far too small.
 */
function waits(c) {
  const gaps = [];
  let ask = null;
  let prev = -Infinity;
  for (const m of c.list) {
    if (m.me) {
      if (ask && m.t - ask.t <= 7 * DAY) gaps.push(m.t - ask.t);
      ask = null;
    } else if (m.t - prev >= HOUR / 2) ask = m.h >= 8 && m.h < 23 ? m : null;
    prev = m.t;
  }
  return { ...tag(c), gaps };
}
/** Who you reply to the quickest. */
function findQuick(ctx) {
  const all = ctx.people.map(waits);
  ctx.waits = all;
  const list = all
    .filter((x) => x.gaps.length >= 15)
    .map(({ gaps, ...x }) => ({
      ...x,
      n: gaps.length,
      ms: median(gaps),
      rest: median(all.filter((y) => y.id !== x.id).flatMap((y) => y.gaps)),
      family: saysFamily(ctx.people.find((c) => c.id === x.id)),
    }));
  return choose(
    ctx,
    "quick",
    list.sort((a, b) => a.ms - b.ms),
    (x) => x.rest <= x.ms * 1.2,
  ); // the fastest one, or nobody: the next one is not the fastest
}

/**
 * Who waits the longest for you, by the same count: three times as long as all the others, or more, and those have to be
 * 15 answers as well.
 * Never when a text to them, or one with their name in it, has words of a death, an illness or a breakup. When the slowest
 * one may not be named nobody is.
 */
function findSlow(ctx, quick) {
  if (!ctx.text) return null; // without words nothing says that somebody was ill
  const all = [...ctx.waits, ...ctx.everybody.filter((c) => !ctx.people.includes(c)).map(waits)];
  const [slow] = all
    .filter((x) => x.gaps.length >= 15)
    .map((x) => ({ x, ms: median(x.gaps) }))
    .sort((a, b) => b.ms - a.ms);
  if (!slow || slow.x.id === quick?.id) return null;
  const { x, ms } = slow;
  const others = all.filter((y) => y !== x).flatMap((y) => y.gaps);
  const rest = median(others);
  const c = ctx.everybody.find((y) => y.id === x.id);
  if (others.length < 15 || ms <= rest || ms < rest * 3 || !ctx.may(c)) return null;
  const names = [
    firstName(c).toLowerCase(),
    ...nameParts(c.name)
      .filter((w) => !TITLE.test(w))
      .slice(0, 1),
  ];
  const about = (m) => (m.chatId || m.chat) === c.id || names.some((w) => m.text.toLowerCase().includes(w));
  return ctx.offer("slow", !ctx.msgs.some((m) => m.text && about(m) && sad(say(m)))) ? { ...tag(c), ms } : null;
}

/** The sticker you sent the most, on its own or put on a bubble. stickers: [{ n, to: [{ id, n }], png or emoji }], the same
 *  picture counted together (mac/Year.swift compares the pictures). */
function findSticker(ctx, stickers) {
  if (!stickers?.length) return nothing(ctx, "sticker", stickers); // no list: this app or this Mac cannot see them
  const best = [...stickers].sort((a, b) => b.n - a.n)[0];
  if (!ctx.offer("sticker", true)) return null;
  const chats = new Map(ctx.shown.map((c) => [c.id, c]));
  const to = [...best.to].sort((a, b) => b.n - a.n)[0];
  const c = to && chats.get(to.id);
  return {
    n: best.n,
    png: best.png,
    emoji: best.emoji,
    to: c && !ctx.apart.has(c.id) && (c.group || ctx.may(c)) ? { ...tag(c), n: to.n } : null,
  };
}

/**
 * What you say back the most: a whole text that follows somebody else's within twelve hours, or the reaction you put on
 * it. "ok" and "okay" are the same answer, "k" is another one.
 */
const TAPS = {
  heart: "\u2764\uFE0F",
  like: "\u{1F44D}",
  dislike: "\u{1F44E}",
  haha: "\u{1F602}",
  bang: "\u203C\uFE0F",
  what: "\u2753",
};
const SAME = { okay: "ok", okey: "ok", okie: "ok", okk: "ok", yea: "yeah", yeh: "yeah", ye: "yeah", hah: "haha", hahah: "haha" };
function findReply(ctx) {
  const said = new Map();
  const last = new Map();
  const shown = new Map(ctx.shown.map((c) => [c.id, c]));
  let all = 0;
  const add = (key, as) => {
    const x = said.get(key) || said.set(key, { n: 0, as: new Map() }).get(key);
    x.n++;
    x.as.set(as, (x.as.get(as) || 0) + 1);
  };
  for (const m of ctx.msgs) {
    const id = m.chatId || m.chat;
    const p = last.get(id);
    last.set(id, m);
    if (!shown.has(id)) continue;
    if (!m.me) continue;
    if (!m.text || !p || p.me || m.t - p.t > 12 * HOUR) continue;
    all++;
    const t = m.text
      .replace(/[\u2018\u2019\u02bc]/g, "'")
      .trim()
      .toLowerCase()
      .replace(/[\s.!?,~\u2026]+$/u, "");
    if (t.length > 24 || !t) continue;
    if (graphemes && EMOJI.test(t) && !/[\p{L}\d]/u.test(t)) {
      const e = new Set(
        [...graphemes.segment(t)].map((x) => x.segment.replace(/[\u{1F3FB}-\u{1F3FF}\uFE0F]/gu, "")).filter((x) => x.trim()),
      );
      const one = [...e][0];
      if (e.size === 1)
        add(
          Object.values(TAPS).find((x) => x.replace("\uFE0F", "") === one) ?? one,
          t.slice(0, [...graphemes.segment(t)][0].segment.length),
        );
      continue;
    }
    const w = /^[\p{L}\p{M}' ]+$/u.test(t) ? wordsIn(t) : [];
    if (w.length && w.length <= 4) add(w.map((x) => SAME[x] ?? x).join(" "), w.length === 1 ? (SAME[w[0]] ? t : w[0]) : t);
  }
  // The list ends before the first answer that should not be shown: the next one would be called the most, and it is not.
  const ok = (key) => {
    const w = wordsIn(key);
    const laugh = /^im (dead|dying|crying)$/.test(key);
    return laugh || (!w.some((x) => ctx.isHidden(x) || hush(x) || PRIVATE.test(x)) && !RUDE_EMOJI.test(key) && !GRIM.test(key));
  };
  const all5 = [...said]
    .filter(([, x]) => x.n >= 10)
    .sort((a, b) => b[1].n - a[1].n)
    .slice(0, 5);
  const end = all5.findIndex(([key]) => !ok(key));
  const best = (end < 0 ? all5 : all5.slice(0, end)).map(([key, x]) => ({
    word: top(x.as, 1)[0][0],
    n: x.n,
    emoji: !/[\p{L}\d]/u.test(key),
    safe: wordsIn(key).every((y) => HARMLESS.has(y) && !ctx.anyName.has(y)),
  }));
  if (!ctx.offer("reply", best[0]?.n >= Math.max(10, all * 0.01))) return null;
  return { ...best[0], share: best[0].n / all };
}

/**
 * The slip of the fingers you sent the most: src/typo.js knows which words are one. A form that the others write as well
 * is not a slip.
 */
function findTypo(ctx) {
  const n = new Map();
  const meant = new Set(SLIPS.values());
  for (const m of ctx.msgs) {
    if (!m.me || !m.text) continue;
    if (!thrice(m.text, true)) for (const w of m.words ?? []) if (SLIPS.has(w) || meant.has(w)) n.set(w, (n.get(w) || 0) + 1);
  }
  let list = [...n]
    .filter(
      ([w, k]) =>
        k >= 3 &&
        SLIPS.has(w) &&
        !ctx.anyName.has(w) &&
        !ctx.isHidden(w) &&
        (SPELLED.has(w) || (n.get(SLIPS.get(w)) || 0) >= k * 4),
    )
    .sort((a, b) => b[1] - a[1])
    .slice(0, 12);
  if (list.length) {
    const theirs = new Map();
    const any = new RegExp(`\\b(${list.map(([w]) => w).join("|")})\\b`, "gi");
    for (const m of ctx.msgs)
      if (!m.me && m.text)
        for (const [w] of m.text.matchAll(any)) theirs.set(w.toLowerCase(), (theirs.get(w.toLowerCase()) || 0) + 1);
    list = list.filter(([w, k]) => (theirs.get(w) || 0) <= k / 2);
  }
  if (!ctx.offer("typo", list[0]?.[1] >= 5)) return null;
  const [best, ...next] = list.slice(0, 5).map(([word, k]) => ({ word, meant: written(SLIPS.get(word)), n: k }));
  return { ...best, next };
}

/** Swearing: rude, but nobody minds it on their own screen. */
const SWEAR =
  /^(fu+c*k\w*|f+k+n*|fck\w*|motherf\w*|(bull)?shit\w*|bitch\w*|biatch|bastards?|(ass|dumbass|jackass)(es|hole\w*)?|dipshit\w*|dumbf\w*|af|mfs?|hell|damn|hate|drunk|high|sick)$/;
/**
 * Codes and money: such a text is left out of the reader's own spam. Everything else that is private, such as an illness
 * or a fear, stops the whole run.
 */
const PURSE =
  /^((pin|code|username|secret|debt|loan)s?|otp|login|ssn|cvv|iban|deleted?|passw\w*|passcodes?|contrasena|clave|senha|motdepasse|money|cash|broke|salary|owe[sd]?|balance|bank\w*|overdue|overdraft|paychecks?|dinero|plata|geld|soldi|argent|fric|etransfers?|venmo|zelle|interac|paypal|refund)$/;
/**
 * The most you texted someone in a row before a text came back. Typing in bursts is not chasing, so runs are ranked by
 * tries: a text sent five minutes or more after the one before it. A run nobody ever answered counts only when it is fresh
 * and not to family: the older ones can be about somebody who is gone. A run with words of a death, a breakup, an illness,
 * a fight or begging is not taken at all.
 * texts: { t, quote }, all of them in the reader's own words, because it is their own screen. cover, 1 to 3, how long it
 * is: that one is not plainly harmless, or was sent at night, so it is covered in everything that goes out. Left out, and
 * counted in n: photos, links, and a text with a code, a password, money, sex or a name that is turned off.
 */
function findDouble(ctx) {
  const { people, owner, now, current } = ctx;
  const list = [];
  const size = (x) => (x.length > 40 ? 3 : x.length > 12 ? 2 : 1);
  const hard = (x) =>
    GRIM.test(x) ||
    OVER.test(x) ||
    PLEAD.test(x) ||
    PRIVY.test(x) ||
    (CLOSE.test(x) && /\b(wife|husband|girlfriend|boyfriend|gf|bf|delete)\b/i.test(x)) ||
    wordsIn(x).some((w) => DISCREET.test(noMarks(w)) && !PURSE.test(noMarks(w)) && !SWEAR.test(w)) ||
    (ctx.losses.length && /\bcry(ing)?\b|[😭😢💔]/u.test(x));
  const closed = (x) =>
    CLOSE.test(x) ||
    RUDE_EMOJI.test(x) ||
    secret(x.replace(/[\p{L}']+/gu, (w) => (SWEAR.test(w.toLowerCase()) ? "" : w))) ||
    (ctx.hiddenName.size && wordsIn(x).some(ctx.isHidden));
  for (const c of people) {
    let best = null;
    let run = [];
    const said = (m) => {
      // the text as the reader sees it, or null
      if (m.said !== undefined) return m.said;
      const x = say(m)
        .replace(/https?:\/\/\S+|\ufffc/g, " ")
        .replace(/\s+/g, " ")
        .trim();
      const safe = (ctx.made || m.h >= 6) && ctx.quote(x, 60, c);
      return (m.said =
        !x || (!safe && closed(x))
          ? null
          : safe
            ? { t: m.t, quote: safe }
            : { t: m.t, quote: x.length > 160 ? `${x.slice(0, 157).trimEnd()}\u2026` : x, cover: size(x) });
    };
    // open: how many of them can be read. Four are enough
    const open = (r) => (r.open ??= Math.min(4, r.slice(-14).filter(said).length));
    const close = (reply) => {
      const tries = 1 + run.filter((m, i) => i && m.t - run[i - 1].t >= 5 * 60000).length;
      // an answer may have come after the year was over
      const lost = !reply && run.length && (!current || isFamily(c, owner) || now - run.at(-1).t > 30 * DAY);
      if (
        run.length >= 4 &&
        tries >= 3 &&
        !lost &&
        (!best || open(run) > open(best.run) || (open(run) === open(best.run) && tries > best.tries)) &&
        !run.some((m) => m.text && hard(say(m))) &&
        !heavy(reply) &&
        !ctx.mourns(run[0].t)
      )
        best = { n: run.length, tries, run, reply };
      run = [];
    };
    for (const m of c.list) {
      if (m.me) run.push(m);
      else {
        close(m);
      }
    }
    close(null);
    if (best)
      list.push({
        ...tag(c),
        n: best.n,
        tries: best.tries,
        start: best.run[0].t,
        end: best.run.at(-1).t,
        texts: best.run.map(said).filter(Boolean),
        open: open(best.run),
        reply: best.reply && {
          t: best.reply.t,
          quote: ctx.quote(best.reply.text, 60, c),
          after: best.reply.t - best.run.at(-1).t,
        },
      });
  }
  return choose(
    ctx,
    "double",
    list.sort((a, b) => b.open - a.open || b.tries - a.tries || b.n - a.n),
  ); // first those that can be read
}

/**
 * Day after day with somebody: [first day, last day, days with texts] of each stretch. A quiet day does not end it, but
 * takes back three others, so that five days a week, or a friend for the weekends, is none. A quiet week always ends it.
 */
function stretches(days, last) {
  const out = [];
  for (let s = 0, end; s < days.length; s = end + 1) {
    let sum = 1;
    let best = 1;
    let i = s + 1;
    end = s;
    for (; i < days.length; i++) {
      const quiet = days[i] - days[i - 1] - 1;
      sum += 1 - 3 * quiet;
      if (quiet > 6 || sum <= 0) break;
      if (sum >= best) {
        best = sum;
        end = i;
      }
    }
    if (i === days.length && last - days.at(-1) <= 2) end = i - 1; // it goes on, also when yesterday was quiet
    out.push([days[s], days[end], end - s + 1]);
  }
  return out;
}
/**
 * The longest time of texting day after day with one person that began during the year. No family, no groups, and nobody
 * you only write to by day. Somebody who was not there in the first week of the year comes before a friend from before,
 * then somebody who is still there after more than a hundred days, and less than ten days only when there is nothing else.
 * end: "over", "slower", "lately" (too short ago to say that it is over) or "on".
 */
function findTalking(ctx) {
  const { people, first, last, owner } = ctx;
  const list = [];
  // held: somebody was one and is not told, or the texts begin in the middle of the year. Then "none" would not be true
  let held = dayDate(first).getMonth() > 0 || dayDate(first).getDate() > 7;
  for (const c of ctx.everybody) {
    // "Mom" is none, and nobody misses her here. A name that only may be family holds the question back
    if (saysFamily(c)) continue;
    const out = isFamily(c, owner) || !people.includes(c);
    const all = [...c.days.keys()].sort((x, y) => x - y);
    const texts = (from, to) => {
      let n = 0;
      for (let d = Math.max(from, first); d <= Math.min(to, last); d++) n += c.days.get(d) || 0;
      return n;
    };
    for (const [a, b, on] of stretches(all, last)) {
      const days = b - a + 1;
      if (days < 5) continue;
      const n = texts(a, b);
      const rate = n / days;
      const before = texts(first, a - 1);
      const rest = last - b;
      const after = texts(b + 1, last);
      const left = rest ? after / rest / rate : 0;
      const lately = (w) => texts(a - w, a - 1) / w;
      const young = a - first < 7; // left: how much of it goes on after its last day
      const end =
        rest <= 2 ? "on" : left > 0.4 ? "still" : rest < 21 && !after ? "lately" : left <= 0.1 && rest > 20 ? "over" : "slower";
      if (
        rate < 4 ||
        Math.max(before / Math.max(1, a - first), days < 10 ? lately(7) : Math.min(lately(7), lately(28))) > rate * 0.35 ||
        (days < 10 && (left > 0.4 || (end === "slower" && rest > 20)))
      )
        continue; // it has a beginning, and it does not just go on
      const inRun = c.list.filter((m) => m.day >= a && m.day <= b);
      const mine = inRun.filter((m) => m.me).length / n;
      const evening = inRun.filter((m) => m.h >= 18 || m.h < 4).length;
      if (mine < 0.2 || mine > 0.8 || evening < n * 0.3) continue; // all of it in office hours: a project, not a talking stage
      if (out || young) {
        held ||= !young || (end !== "on" && end !== "still");
        continue;
      } // nobody knows how long the one of New Year has been going on
      list.push({
        ...tag(c),
        days,
        quiet: days - on,
        n,
        start: dayDate(a),
        last: dayDate(b),
        end,
        long: last - a > 100 && (end === "on" || end === "still"),
        known: all[0] - first < 7 && before > n * 0.25,
        new: before <= n * 0.25,
        since: last - c.list.at(-1).day <= 30 ? texts(b + 1, last) : 0,
      }); // new: "out of nowhere" is not said of an old friend
    }
  }
  const place = (x) => (x.days < 10 ? 3 : x.long ? 2 : x.known ? 1 : 0);
  return list.length
    ? choose(
        ctx,
        "talking",
        list.sort((x, y) => place(x) - place(y) || y.days - x.days || y.n - x.n),
        (x) => ctx.split(x.id),
      )
    : nothing(ctx, "talking", people.length && ctx.spanDays >= 60 && !held);
}

/** The biggest drop: the busiest four weeks with someone against the last eight. Never family: that can be a death. */
function findFell(ctx, talking) {
  const { first, last, owner } = ctx;
  const people = ctx.people.filter((c) => !isFamily(c, owner));
  if (last - first < 100) return null;
  const list = people
    .map((c) => {
      const at = (d) => c.days.get(d) || 0;
      let sum = 0;
      let best = 0;
      let end = 0;
      for (let d = first; d <= last - 56; d++) {
        sum += at(d) - (d - first >= 28 ? at(d - 28) : 0);
        if (d - first >= 27 && sum > best) {
          best = sum;
          end = d;
        }
      }
      let recent = 0;
      for (let d = last - 55; d <= last; d++) recent += at(d);
      return {
        ...tag(c),
        until: dayDate(last),
        peak: Math.round(best / 28),
        peakMonth: dayDate(end - 13),
        now: recent / 56,
        recent,
      };
    })
    .filter((x) => x.peak >= 4 && x.now <= x.peak * 0.15)
    .sort((a, b) => b.peak - b.now - (a.peak - a.now));
  const others = list.filter((x) => x.id !== talking?.id);
  // the one of the talking stage only when nobody else fell off: both questions are always told
  return choose(ctx, "fell", [...others, ...list], (x) => ctx.split(x.id));
}

/** Splits the year into 2 to 6 chapters by who was unusually loud in each, compared with their own average. */
function findArcs({ bare, apart, owner, msgs, shown, first, spanDays, everyName, anyName, common = (w) => FILLER.has(w) }, wrap) {
  const MIN = 14;
  if (spanDays < 60 || msgs.length < 300 || msgs.length < spanDays * 3 || wrap.loss) return []; // "the era of Mom, 0 a day"
  const cand = shown.filter((c) => !bare(c) && c.n >= Math.max(40, msgs.length * 0.008)).slice(0, 14);
  if (!cand.length) return [];
  const D = spanDays;
  const total = new Float64Array(D + 1);
  const daily = new Float64Array(D);
  for (const m of msgs) daily[m.day - first]++;
  for (let d = 0; d < D; d++) total[d + 1] = total[d] + daily[d];
  const mean = msgs.length / D;
  const pre = cand.map((c) => {
    const p = new Float64Array(D + 1);
    const avg = c.n / D;
    for (let d = 0; d < D; d++) p[d + 1] = p[d] + (c.days.get(first + d) || 0) - avg;
    return p;
  });
  // Quiet weeks are a chapter too: the days you texted well under your own average.
  const quiet = new Float64Array(D + 1);
  for (let d = 0; d < D; d++) quiet[d + 1] = quiet[d] + (mean * 0.72 - daily[d]) * 0.9;
  const lines = [...pre, quiet];
  const Q = pre.length;
  const gain = (s, e) => {
    let g = -Infinity;
    let k = 0;
    for (let i = 0; i < lines.length; i++) {
      const v = lines[i][e] - lines[i][s];
      if (v > g) {
        g = v;
        k = i;
      }
    }
    return [g, k];
  };
  const K = Math.min(6, Math.floor(D / MIN));
  if (K < 3) return [];
  const best = Array.from({ length: K + 1 }, () => new Float64Array(D + 1).fill(-Infinity));
  const from = Array.from({ length: K + 1 }, () => new Int32Array(D + 1));
  best[0][0] = 0;
  for (let e = MIN; e <= D; e++)
    for (let s = 0; s <= e - MIN; s++) {
      const g = gain(s, e)[0];
      for (let k = 1; k <= K; k++) {
        const v = best[k - 1][s] + g;
        if (v > best[k][e]) {
          best[k][e] = v;
          from[k][e] = s;
        }
      }
    }
  let k = 3;
  for (let i = 4; i <= K; i++) if (best[i][D] - best[k][D] > msgs.length * 0.012 * (i - k)) k = i;
  const found = [];
  const cuts = [];
  for (let e = D, i = k; i > 0; e = from[i][e], i--) found.unshift([from[i][e], e]);
  // A cut in the middle of one person's run says nothing. Two people make two chapters, not three.
  for (const [s, e] of found) {
    const who = gain(s, e)[1];
    const p = cuts.at(-1);
    if (p && gain(p[0], p[1])[1] === who) p[1] = e;
    else cuts.push([s, e]);
  }

  // Words you used in one chapter and hardly anywhere else.
  const all = new Map();
  const seen = cuts.map(() => new Map());
  for (const m of msgs) {
    if (!m.words) continue;
    const i = cuts.findIndex(([s, e]) => m.day - first >= s && m.day - first < e);
    for (const w of m.words)
      if (w.length > (CJK.test(w) ? 1 : 2) && !common(w) && !DRY.has(w) && !everyName.has(w)) {
        all.set(w, (all.get(w) || 0) + 1);
        seen[i].set(w, (seen[i].get(w) || 0) + 1);
      }
  }
  const arcs = cuts.map(([s, e], i) => {
    const [, who] = gain(s, e);
    const c = who === Q ? null : cand[who];
    const days = e - s;
    const n = total[e] - total[s];
    const inside = c ? c.list.filter((m) => m.day - first >= s && m.day - first < e) : [];
    // A chapter is somebody's only if they were well above their own average and a real share of it.
    const above = c ? inside.length / days / (c.n / D) : 0;
    const share = inside.length / n;
    const strong = c && ((above >= 1.5 && share >= 0.15) || (above >= 1.15 && share >= 0.35));
    let word = null;
    let here = seen[i]; // in the era of a person or a group only what was said there counts
    if (strong) {
      here = new Map();
      for (const m of inside) for (const w of m.words ?? []) if (seen[i].has(w)) here.set(w, (here.get(w) || 0) + 1);
    }
    for (const [w, v] of here) {
      const only = v / all.get(w);
      if (v >= 15 && only >= 0.7 && (!word || v * only > word.n * word.only) && !hush(w) && !GRIM.test(w))
        word = { word: w, n: v, only, safe: HARMLESS.has(w) && !anyName.has(w) };
    }
    const quietOne = !c && n / days <= mean * 0.6;
    return {
      kind: !c
        ? quietOne
          ? "quiet"
          : "plain"
        : !strong && !word
          ? "plain"
          : c.group
            ? "group"
            : c.id === wrap.talking?.id && inside.length > wrap.talking.n * 0.6
              ? "talking"
              : c.id === wrap.most?.id
                ? "most"
                : "person",
      ...(c ? { ...tag(c), unnamed: c.unnamed, strong, share } : {}),
      start: dayDate(first + s),
      end: dayDate(first + e - 1),
      days,
      n: c ? inside.length : n,
      perDay: Math.round((c ? inside.length : n) / days),
      allPerDay: Math.round(n / days),
      usual: Math.round(mean),
      word,
    };
  });
  // Nothing stood out twice in a row is one chapter. One chapter, or a year of nothing standing out, is no slide at all.
  const out = [];
  for (const a of arcs) {
    const p = out.at(-1);
    if (p && p.kind === "plain" && a.kind === "plain") {
      p.end = a.end;
      p.allPerDay = Math.round((p.allPerDay * p.days + a.allPerDay * a.days) / (p.days + a.days));
      p.days += a.days;
    } else out.push(a);
  }
  const over = (c) =>
    parted(c) || (apart.has(c.id) && (apart.get(c.id) !== "quiet" || isFamily(c, owner) || c.id === wrap.most?.id));
  if (out.some((a) => ["most", "person", "talking", "group"].includes(a.kind) && over(shown.find((c) => c.id === a.id))))
    return []; // no era of somebody who is gone, and no "quiet part" after it
  return out.length < 2 || out.filter((a) => a.kind === "plain").length > out.length / 3 ? [] : out;
}

// ---------- the slides that are not about everybody's year ----------
// Each of these answers null unless the number is good enough to say out loud. Nobody in ctx.apart is in them by itself.
/** Phones type a curly apostrophe. Every pattern below is written with the straight one. */
const say = (m) => (m.text ? m.text.replace(/[\u2018\u2019\u02bc]/g, "'") : "");
const KINFOLK =
  "mom|mum|dad|grandma|grandpa|gran|nana|my (mom|dad|brother|sister|uncle|aunt|friend|dog|cat|wife|husband|son|daughter)|him|her|them";
/** Somebody died, or it is about to happen. */
const LOSS = new RegExp(
  `\\b(sorry for your loss|pass(ed|ing) away|passed (last|this|on|peacefully)|funeral|condolences|rest in peace|hospice|memorial|celebration of life|obituary|burial|cremat\\w+|wake for|we lost (${KINFOLK})|lost (my|her|his) (mom|dad|brother|sister|grandma|grandpa|baby|friend)|(${KINFOLK}) (just )?(died|has died|is gone))\\b`,
  "i",
);
/** Of the reader's own family or friend, in their words, and what others say to them then. */
const NEAREST = "mom|mum|mommy|dad|daddy|mama|papa|grandma|grandpa|granny|gran|nana|gramps";
// no pet: people grieve for one, but a year is not a year of mourning for it
const CLOSEST = `${NEAREST}|(step)?(mother|father|brother|sister|son|daughter)|wife|husband|partner|fianc\\w+|grandmother|grandfather|uncle|aunt|auntie|cousin|nephew|niece|best friend|friend|roommate|baby`;
const OWN_LOSS = new RegExp(
  `(\\bmy (${CLOSEST})|(?<!\\b(her|his|their|your|ur|whose|the|a|\\w+'s) )\\b(${NEAREST})) (just |has |had |suddenly |sadly |actually )*(died(?! (laughing|inside|of laugh\\w+))|passed away|passed(?= (on|last|this|peacefully|yesterday|today)\\b| ?[.,]| ?$))|\\b(i|we) (just )?lost (my (${CLOSEST})|(${NEAREST}))\\b(?! (at|in the)\\b)|\\bmy (${CLOSEST})'?s funeral\\b|mi (mam[aá]|pap[aá]|madre|padre|herman[oa]|abuel[oa]) (falleci[oó]|muri[oó])|(mon|ma) (p[eè]re|m[eè]re|fr[eè]re|s(oe|œ)ur) est (mort|d[eé]c[eé]d[eé])`,
  "i",
);
const YOUR_LOSS = new RegExp(
  `\\bsorry (for|about|to hear about|to hear of|for the loss of) (your|ur) (loss|${CLOSEST})\\b(?!'?s\\b)|\\bcondolences\\b|mi m[aá]s sentido p[eé]same|condol[eé]ances|节哀|節哀|البقاء لله|الله يرحم`,
  "i",
);
/**
 * When somebody close to the reader died. The reader says it in clear words of their own, or others say it: two people, or
 * two different texts, within five days. One single "sorry for your loss" can be about a lost game, and takes no jokes out
 * of a whole year. Nor is it one with a laugh, or a death in a series.
 */
const lossesIn = (msgs) => {
  const real = msgs.filter((m) => {
    if (!m.text || !/died|passed|lost|funeral|falle|muri|mort|c[eé]d|sorry|condol|sentido|哀|البقاء|يرحم/i.test(m.text))
      return false;
    const x = say(m);
    /* the long expressions only where one of their words stands */ return (
      (m.me ? OWN_LOSS : YOUR_LOSS).test(x) &&
      !/\b(lol|lmf?ao+|(ha){2,}h?|show|series|episode|season|finale|movie|film|anime|spoilers?|character|game|phone|battery|laptop|car|plant)\b|[😂🤣]/iu.test(
        x,
      )
    );
  });
  const from = (m) => m.who || m.chat;
  const other = (a, b) => a !== b && Math.abs(a.t - b.t) <= 5 * DAY && (from(a) !== from(b) || a.text !== b.text);
  return real
    .filter((m) => m.me || real.some((x) => (x.me && Math.abs(x.t - m.t) <= 5 * DAY) || (!x.me && other(m, x))))
    .map((m) => m.t);
};
/** The same in words that are mostly said about a phone or an exam: counted only next to the name of the person. */
const MAYBE_LOSS = /\b(died|dead|rip|is gone|didn't make it)\b/i;
const GONE = (name) =>
  new RegExp(`(^|[^\\p{L}])(${name} (just |has |is |was )*(died|dead|gone|didn't make it)|rip ${name})(?!\\p{L})`, "iu");
const HEAVY =
  /\b(suicid\w*|kill (myself|yourself)|self harm|cancer|chemo|tumou?r|miscarriage|overdose[ds]?|icu|ambulance|stroke|divorce|custody|abuse[ds]?|assault\w*|rape[ds]?|hospital|surgery|rehab|relapse[ds]?)\b/i;
/** The end of the two of you, not gossip about others. */
const SPLIT =
  /\b((we|us|i think|should|want to|wanna|need to|going to|gonna) (just |should |need to )*(break|breaking|split) up|(break(ing)?|broke|split) up with (me|you)|can'?t do (this|us) any ?more|end (this|things) between|i'?(m| am|ve been) seeing someone else|see other people)\b/i;
/** Said about a game as well, so it counts only close to the last text of somebody who then went silent. */
const OVER =
  /\b(it'?s over|we'?re (over|done|through)|(don'?t|do not|never) loved? (you|u|me)|stop (texting|calling|messaging|contacting) me(?! (?!(please|pls|now|ok|and|or|at|when|so|every|all|again)\b)\w)|leave me alone|need (some )?(space|time apart)|(not|isn'?t) working (out|between us)|(don'?t|do not) (text|call|contact|message) me|cheated|goodbye forever|terminamos|cortamos|c'est fini)\b|分手/i;
const sad = (t) => LOSS.test(t) || HEAVY.test(t) || SPLIT.test(t);
/**
 * Somebody begs, worries, says sorry or wants to be left alone: nothing to laugh about, whoever it is and however often it
 * was sent.
 */
const PLEAD =
  /\b(please (talk|answer|respond|reply|call|text|come|don'?t|stop|forgive|just)|talk to me|(can|could) we (please |just )*talk|(need|have) to talk|holding up|thinking (of|about) (you|u)|here for (you|u)|heard about (your|ur)|praying for|did i do something|are (you|u) (ok|okay|alright|mad|upset|angry|alive|safe|there please)|i'?m (so |really |very )*(sorry|worried|scared)|worried about (you|u)|forgive me|i (still )?(love|miss) (you|u)|leave me alone|stop (texting|calling|messaging|contacting)|don'?t (text|call|contact|message) me|blocked|perd[oó]name|h[aá]blame|lo siento|te (extra[nñ]o|echo de menos)|r[eé]ponds[- ]moi|pardonne|tu me manques)(?!\p{L})|对不起|對不起|理我|求你|آسف|سامحني|اشتقت/iu;
const heavy = (m) => !!m?.text && (sad(say(m)) || PLEAD.test(say(m)));
/**
 * A breakup is told to a friend: "me and owen broke up", "owen moved out". OWN: it is the reader's own also without a name
 * ("we broke up", "he left me"), and not a call that broke up, somebody who left them on read, or two others.
 */
const TOLD =
  /\b(broke|broken|split) up\b|\b(he|she) (just )?(dumped|left) me\b|\bi (just )?(dumped|left) (him|her)\b|\bmoved out\b|\bsingle again\b|\b(getting|got) (divorced|a divorce)\b/i;
const OWN =
  /\b(we|i|me (and|n|&) (my )?\p{L}+|\p{L}+ (and|n|&) (me|i))('ve|'re)?( (?!(the|call|line|wifi)\b)\p{L}+){0,3} (broke|broken|split) up\b|^((so|just|omg|yeah|yea|i) )*(broke|split) up (with|w)\b|\b(broke|split) up (with|w) me\b|\b((he|she) (just )?(dumped|left) me|i (just )?(dumped|left) (him|her))\b(?! (on (read|seen|delivered|voicemail)|a|an|the|his|her|my|alone|hanging|out|waiting|at)\b)|\bsingle again\b|\b(i'?m|we'?re|we are|i am|we|i|\p{L}+ and i|me and (my )?\p{L}+) (getting|got) (divorced|a divorce)\b/iu;
/**
 * Nobody's business next to a joke, though each of its words is harmless: fear and harm, two people and the night, who is
 * with whom, bad news, and a fight.
 */
const PRIVY = new RegExp(
  `\\b(${[
    "(want|wants|wanna)( to)? (be here|exist|disappear|wake up)",
    "(hurt|harm|cut|kill)(ing)? (my|your|him|her|them)sel(f|ves)",
    "(hit|hits|hurt|hurts|slapped|punched|grabbed|threatened|followed|touched) (me|you|u|him|her|us)",
    "help me",
    "need (you|u|help)",
    "better place",
    "(something|it) happened",
    "happened again",
    "(he|she|they)('?s| is|'?re| are) gone",
    "not (ok|okay|good|well|great|doing|feeling)",
    "let (me|you|u|him|her|them|us) go",
    "any ?more",
    "(eating|sleeping|breathing|walking) again",
    "like this",
    "is it back",
    "(do|did|doing) (it|me)",
    "(someone|somebody|anyone) else",
    "with (someone|somebody|anyone)",
    "(go|going|went) down on",
    "coming on (my|your)",
    "still (here|alive)",
    "about us",
    "(sleep|sleeping|slept) with",
    "(make|made|making) out",
    "(turn|turns|turned|turning) (me|you|u) on",
    "(like|want|with) (him|her)",
    "is it (mine|yours|his|hers)",
    "(your|ur|my) half",
    "who('?s| is) (she|he|this girl|this guy|that girl|that guy)",
    "it'?s not you",
    "(don'?t|do not) (bother|lie|come|call|text|talk|speak|ever|say|do that)",
    "forget (it|this|me)",
    "(you|u) (promised|lied|never|always|said|forgot)",
    "answer me",
    "say (something|anything)",
    "can'?t do (this|it)",
    "where were (you|u)",
    "how could (you|u)",
    "wrong with (you|u|me)",
    "why (are|r) (you|u) (being|so|like)",
    "what did i do",
  ].join("|")})(?!\\p{L})|算了|不用回|别回|别烦|骗我|你说过|裁员|离职|流产|化验|手术|检查|吵架|[💔😢😞😔🥺]`,
  "iu",
);
/**
 * The few kinds of sentence that may be quoted, each from its first word to its last. All others are nobody's business: a
 * list of harmless words is not enough, because sad things are said in them too ("i wont be here tomorrow"). None of these
 * speaks of the writer, says "not", or asks how somebody is.
 */
const KINDS_OF = (() => {
  const you = "(you|u|ya|yall|you guys|everyone|anyone)";
  const are = `((are|r) ${you}|${you})`;
  const hey = "((hey+|hi+|hello+|yo+|ok|okay|so|wait|omg|lol|haha|btw) )?";
  const day =
    "(today|tonight|tomorrow|tmrw|tmr|(this|next) (morning|afternoon|evening|weekend|week|month)|(on |this |next )?(monday|tuesday|wednesday|thursday|friday|saturday|sunday)|(at |by |around )?(noon|midnight|\\d{1,2}(:\\d\\d)?( ?(am|pm|ish))?)|in \\d{1,2} (min|mins|minutes|hours|days)|later|rn|(before|after) (class|school|lunch|dinner|practice|the game|the movie))";
  const place =
    "(outside|downstairs|upstairs|nearby|(at |to |in |from |near )(the |my )?(gym|library|station|airport|mall|park|beach|pool|office|cafe|restaurant|store|school|campus|rink|arena|lobby|door|game|party|concert|movies|show|class|practice|meeting|kitchen|garage|parking lot|bus|train|subway))";
  const food =
    "(lunch|dinner|breakfast|brunch|coffee|tea|boba|pizza|sushi|ramen|tacos?|burgers?|fries|pho|dumplings|noodles|pasta|salad|soup|sandwich|sandwiches|bagels?|donuts?|cookies?|ice cream|cake|cupcakes|snacks?|milk|eggs|bread|cheese|rice|groceries|wings|nachos|burritos?|falafel|curry|poke|pancakes|waffles|smoothies?|popcorn|chips|matcha|lattes?)";
  const thing =
    "(keys?|charger|jacket|hoodie|umbrella|water bottle|headphones|airpods|laptop|tickets?|link|menu|table|chairs?|lamp|book|slides|remote|controller|car|bike|window|list|map|playlist|song|movie|game|show|episode|puzzle|printer|wifi|parking spot|bus|train|towels?|blanket|dishes|laundry|trash|recipe|score|moon|sunset)";
  return [
    `(hey+|hi+|hello+|yo+|sup|wassup|whats up|morning|gm|good ?(morning|afternoon|evening))( (you|there|stranger|bro|dude|man|yall|everyone|then|again))?`,
    `${hey}${are} (up|there|here|around|free|awake|ready|close|nearby|outside|downstairs|home|coming|in)( (yet|now|or what|${day}|${place}))*`,
    `${hey}(${are} (coming|going|driving|walking|biking) )?${place}( ${day})?`,
    `${hey}(see you|see u|meet( you| u| me)?|lets (go|meet|eat|play|watch it)|(can|should) we (play|eat|watch it)|should we (go|meet))( ${place})?( ${day})?`,
    `${hey}(what time|when|where)( (works|is it|are we (going|meeting|eating)|do we (go|meet|eat)|should we (go|meet)|does it (start|open|close)))?( ${place})?( ${day})?`,
    `${hey}${day}`,
    `${hey}(cya|see ya|ttyl)`,
    `${hey}(look|look at this|this one|this|see|check this( out)?)`,
    `(omw|on my way|almost there|(im|i'm) (here|outside|downstairs|on my way|almost there|${place}))( ${day})?`,
    `(im|i'm) up`,
    `(gn|good ?night)( (bro|dude|man|yall))?`,
    `${hey}(whats for|whats|who wants|hows the|hows|did ${you} (get|order|make|bring|buy) (the |any |some |more )?|do we have (any |more |the )?|do we need (any |more )?|can ${you} (get|grab|bring|buy|order) (the |some |more )?|we need (more |some )?|more|${food} (or|and))? ?${food}( ${place})?( ${day})?`,
    `${hey}(which( (one|color|size|page|bus|train|door|movie|show|game|side|floor))?|what (color|size|page|floor|song|movie|show|game|channel)( is it)?|whats the (score|link|wifi|song|plan)|who (won|is driving|drives|is bringing ${food}|has the ${thing}))`,
    `${hey}(where (is|did ${you} (park|put|buy|get|find))|did ${you} (see|get|find|bring|order|buy|watch|lock|charge|feed|water|fix)|do ${you} have|can ${you} (bring|grab|send|charge|fix|feed|water)|is|hows|whats) (the|my|your|that|this|a|an|our) ((new|blue|red|big|small|old|other|last) )?${thing}( (open|ready|working|on|here|yet|again|${place}|last night|${day}))?`,
    `where did ${you} park`,
    `((ok|okay|k|kk|yes|yeah|yep|yup|sure|bet|cool|nice|great|perfect|thanks|thank you|ty|np|lol|lmao|ha(ha)+|hehe|omg|wow|oh|same|true|got it|sounds good|good|deal|on it|yay|wait|what) ?)+`,
  ].map((x) => new RegExp(`^${x}$`, "iu"));
})();
/** Only small pictures, three at most. */
const PICTURES_ONLY = /^(\p{Extended_Pictographic}[\u{1F3FB}-\u{1F3FF}\uFE0F]?\s?){1,3}$/u;
const kindOf = (q) =>
  PICTURES_ONLY.test(q) ||
  KINDS_OF.some((re) =>
    re.test(
      q
        .toLowerCase()
        .replace(/[\u2018\u2019\u02bc]/g, "'")
        .replace(/'(?!m\b)/g, "")
        .replace(/[^\p{L}\p{N}:' ]+/gu, " ")
        .replace(/\s+/g, " ")
        .trim(),
    ),
  );
/** Beside its kind, each word of a quote has to be an everyday one: these, the filler above and the harmless ones. */
const DAILY = new Set(
  `everybody folks team crew roommate stranger neighbor afternoon noon midnight evening weeks monday tuesday wednesday thursday friday saturday sunday mon tues wed thurs fri sat sun january february march april june july august september october november december
house door kitchen store mall park corner library campus station airport cafe restaurant parking city town downtown room couch table chair window elevator lobby stairs floor map
tea bagel bagels boba milk eggs bread cheese rice noodles soup salad sandwich fries wings dumplings pho curry cookies cookie cream chocolate candy fruit apple apples banana sauce chips popcorn donut donuts pancakes toast leftovers grocery order ordered ordering menu
phone phones charger jacket hoodie shirt shoes socks hat umbrella backpack glasses sunglasses headphones airpods book books blanket lamp packages mail video videos song songs album playlist episode season ball card cards controller remote cable screen printer camera calendar list note notes folder file files link app
cats dogs puppy kitten bird birds tree trees flower flowers moon star stars sky cloud clouds storm wind lake river mountain island
drive drove walk walked walking ran running ride riding fly flew flying land landed landing wait waited waiting stayed staying picked picking dropped dropping brings bringing bought sell sold cooked bake baked baking clean cleaned cleaning fold fixed fix check checked checking plan plans planned planning invite invited join joined joining visit visited visiting hang hanging watched plays played listen listened listening read reading writing wrote sing singing dance danced dancing laugh laughed laughing smile reply replied typing type
hikes biking swim swimming climb climbing skate skating surf volleyball baseball match win winning score tie puzzle chess quiz practice project slides draft page pages chapter paper assignment assignments
blue red pink purple orange grey gray gold silver loud quiet empty light dark huge tiny giant tall deep slow slower fast faster quick quickly slowly earlier lately nearly almost probably definitely finally suddenly
service alive blink twice joke jokes jk kidding story stories news idea ideas trick tricks magic lucky luck fancy silly goofy dramatic epic legend classic nerd chef captain king queen
dessert picnic bbq potluck movies concerts festival museum zoo camping tent boat trips travel traveling hotels tour passport luggage suitcase customs gate delay delayed boarding seat seats row ferry subway metro streetcar cab taxi lyft
bye byee cya ciao hiya heya howdy yoo heyy sup wya hbu brb ttyl afk goodnight goodmorning yup yess yass nahh hehe hihi heh huh hmm ooo ahh ohh woah whoa yikes oops whoops yum yummy phew dibs ones dunno aight wassup
ate eaten dish onion onions garlic potato potatoes tomato tomatoes carrots mushrooms pepper peppers beans tofu shrimp fish salmon beef bacon turkey sausage lasagna nachos quesadilla burrito burritos pita hummus falafel kebab dumpling bowl bowls smoothie juice soda lemonade latte espresso matcha chai syrup jam butter cereal oatmeal yogurt muffin muffins croissant pie cake cakes cupcakes brownie brownies mango berries strawberries grapes lemon lime peach pineapple watermelon avocado guac salsa ketchup mayo spicy salty sour sweet crispy recipe recipes microwave oven stove fridge freezer pan pot plate plates fork spoon cup cups mug bottle water
soap towel towels sink bathroom toilet dishwasher vacuum broom trash garbage recycling bin plant plants candle candles curtains rug carpet wall walls shelf desk drawer closet mattress basement yard backyard fence driveway mailbox building dorm cabin roof ladder batteries battery bulb cord plug fan heater ac speaker speakers mic tv monitor keyboard mouse tablet ipad console xbox playstation nintendo switch tape scissors drill
costume dress pants jeans shorts sweater coat scarf gloves boots sneakers slippers outfit outfits jersey pajamas pjs laces button buttons
road highway exit traffic lights sign bridge tunnel hill trail trails field rink arena stadium track route tire tires tank
karaoke trivia bowling arcade comedy parade carnival fair market thrift sale deal deals lineup setlist dj drum drums guitar piano band
interview presentation spreadsheet email emails doc docs pdf zoom chat chats shift shifts schedule clock dorms course courses lab
nobody kid girls boys boy grab grabbed grabbing carry carried throw threw catch caught packed unpack loaded chop peel boil fried grill grilled mix mixed pour poured spill spilled build built draw drew paint painted print printed charge charged charging share shared sharing count counted counting forgot forgotten taste tastes offer offered answer answered ring rang ringing knock knocked bell moved remembers kept crossed showed
sticky messy stuck dry fresh frozen burnt cozy comfy soft noise mint batch dressed chewing nails tuesdays fridays saturdays sundays mondays
nvm wdym wdyt hmu ikr ik idek iykyk fyi asap eta yk ykw ofc obv obvi prob probs prolly def defo totes perf cmon hurry omfg jkjk ngl lowkey highkey fr frfr ong istg bestie besties twin gang bros unc goat goated valid mid sus cap nocap rizz delulu yap yapping cringe based slay slayed vibing drip fit fits ootd cooking plot side quest quests npc
insta ig tiktok snap snapchat facetime ft discord spotify youtube yt netflix google gmail whatsapp pinterest reddit twitch steam minecraft fortnite roblox valorant wordle nyt duolingo bereal amazon costco walmart ikea target sephora zara uniqlo starbucks tims timmies mcdonalds mcdo chipotle dominos wendys popeyes chick doordash ubereats airbnb presto
starving snacking munchies craving cravings delish bougie parked queue line lineups waitlist checkout cart return returns receipt tracking delivered delivery arrived arriving
rehearsal tryouts scrimmage playoffs overtime halftime kickoff goal goals points point refs umpire racket racquet paddle pickleball badminton squash bouldering yoga pilates cardio sets reps protein preworkout stretch stretching jog jogging marathon
sunset sunrise sunny rainy snowy cloudy windy humid freezing boiling degrees forecast puddle puddles
quizzes midterms lecture lectures tutorial tutorials seminar syllabus textbook rubric citation citations major minor electives residence roommates`.split(
    /\s+/,
  ),
);
/** Filler that can carry more than it seems to. */
const LOADED = new Set(
  "he she hes shes him her his hers they them theyre theyd want wants wanted wanna without live living late took take takes taking taken gone off big top ride riding into inside stuff girl girls boy boys mad low heart face taste tastes leave leaving left hard high mine used using use end done tell telling told talk talking feel feels bad alone together".split(
    " ",
  ),
);
/**
 * What wordsIn leaves out: a number that is no hour and no small count, an address, and a small picture that says more
 * than it seems to.
 */
const ODD =
  // of the small pictures only happy ones, and no hour of the night
  /\S@\S|\p{L}\.\p{L}{2,}|\b(69|420)\b|\d{3}|\p{L}\d|\d(?!(am|pm|ish|th|st|nd|rd|min|mins|h)\b)\p{L}|[🍆🍑💦🖕🔞👅🫦🥵😈👙🔫🔪💣🩸💉💊💸💰🤑🍼🤰🪦⚰🍺🍷🚬]|(?![😂🤣😄😁😆😊🙂😅😉😎🤩🥳😋🤔🎉👍👌🙌👏🍕🍣🍜🌮🍔🍟🍩🍰🎂🧋🥯🐶🌞⚽🏀🎮🎬🎵🚗🚌🚲✨])\p{Extended_Pictographic}|[;=]['-]?[(\[]|\bmidnight\b|\b(12|[1-5])(:\d\d)? ?am\b/iu;
/** Not to be quoted. "i died" is mostly laughter, but a quote with it is not worth being wrong about. */
const GRIM = {
  test: (t) => {
    const x = say({ text: t });
    return sad(x) || /\b(died|dying|death|dead|rip)\b/i.test(x);
  },
};

/**
 * People no slide picks by itself, when the words are clearly about them: somebody says in one text both their name and
 * that they are gone, their own last texts say it, somebody is sorry for your loss just after they went silent, or the two
 * of you broke up shortly before it went silent. They stay a choice in the details. Words of loss about somebody else hide
 * nobody.
 */
function tenderPeople({ people, msgs, last }) {
  const out = new Set();
  const said = [];
  for (const m of msgs) {
    if (!m.text) continue;
    const x = say(m);
    if (LOSS.test(x) || MAYBE_LOSS.test(x))
      said.push({
        t: m.t,
        x,
        mine: !m.me && /\b(your loss|condolences)\b/i.test(x),
        sure: LOSS.test(x),
        words: new Set(nameParts(x.replace(/'s\b/g, ""))),
      });
  }
  for (const c of people) {
    const end = c.list.at(-1);
    const theirs = c.list.findLast?.((m) => !m.me) ?? end;
    const near = (t) => Math.abs(t - theirs.t) < 45 * DAY;
    const silent = last - theirs.day;
    const names = nameParts(c.name)
      .filter((w) => !TITLE.test(w))
      .slice(0, 1)
      .filter((w) => w.length > 2 || CJK.test(w));
    if (
      silent >= 5 &&
      (said.some(
        (x) =>
          (x.mine && x.t > theirs.t && x.t - theirs.t < 21 * DAY) ||
          (near(x.t) && names.some((w) => (x.sure ? x.words.has(w) : GONE(w).test(noMarks(x.x))))),
      ) ||
        c.list.slice(-4).some((m) => !m.me && LOSS.test(say(m)) && /\b(he|she|they)\b/i.test(m.text)))
    )
      out.add(c.id);
    else if (silent >= 21 && c.list.some((m) => m.text && near(m.t) && (SPLIT.test(say(m)) || OVER.test(say(m))))) out.add(c.id);
  }
  return out;
}
/** A doctor, a bank, a landlord, a boss: by the name that the reader gave them. */
const OFFICE =
  /^(dr|dra|doc|doctor|doctora|docteur|doktor|dentist\w*|zahnarzt|therap\w*|psych\w*|psicolog\w*|psy|counsell?or|clinic\w*|clinique|klinik|hospital|hopital|pharmac\w*|farmacia|physio\w*|nurse|lawyer|attorney|avocat\w*|abogad\w*|advogad\w*|avvocato|anwalt|notary|bank|banco|banque|banca|credit|loan|loans|mortgage|insurance|tax|taxes|accountant|landlord|landlady|casero|casera|proprio|vermieter|realtor|rental|leasing|boss|jefe|jefa|chefe|patron|patronne|manager|supervisor|hr|recruiter|recruiting|office|reception\w*|principal|teacher|prof|professor|profe|maestra|maestro|school|daycare|church|pastor|priest|rabbi|imam|police|court|embassy|consulate|support|delivery|courier|driver|plumber|electrician|contractor|nanny|babysitter|doula|midwife|cleaner|cleaning|salon|barber|hotel|airbnb|store|shop|inc|llc|ltd|gmbh|طبيب\w*|دكتور|الدكتور|دكتوره|محامي|بنك|المدير|مدير)$|医生|醫生|大夫|医院|醫院|银行|銀行|房东|房東|律师|律師|老师|老師|老板|老闆|经理|經理|领导|領導|客服|中介|선생님|사장님|부장님|은행|병원/;
/** Texts about sex, or a chat that somebody must not see. */
const CLOSE =
  /\b(horny|nudes?|naked|sext\w*|blowjob|cum|cumming|orgasms?|fuck (me|you) (so|hard|now|tonight)|(want|wanna|going|gonna) (to )?(fuck|suck) (you|me)|suck (my|your)|spank\w*|(she|he|my (wife|husband|boyfriend|girlfriend|bf|gf)) (can'?t|cannot|must not|mustn'?t) (know|find out|see this)|(can'?t|cannot|don'?t|didn'?t) tell (my|your|her|his) (wife|husband|girlfriend|boyfriend|gf|bf)|delete these|delete (this|the|our) (texts?|messages?|chat|thread|convo))\b|🍆|💦/iu;
/**
 * "Chris (ex)", "do not answer", "weed guy", "grandpa's funeral": a name that says enough. Whole words only: Rich, Nazir,
 * Vergara and Daddy are people.
 */
const badName = (name) =>
  sad(say({ text: name })) ||
  /\b(do not|don'?t|never) (answer|text|reply|call|pick)|\baa (meeting|group|\w+day)\b/i.test(say({ text: name })) ||
  nameParts(name).some((w) =>
    /^(ex|asshole|bitch|bitches|hoe|hoes|sluts?|whores?|fuck\w*|shit|shitty|shithead|dickhead|cunts?|creep|stalker|scam|scammer|spam|weed|dealer|plug|rehab|chemo|cancer|hospice|hospital|funeral|memorial|grief|recovery|support|prayers?|gofundme|divorce|custody|sex|sexting|nudes?|porn|onlyfans|escort|hookers?)$/.test(
      w,
    ),
  );
/**
 * Whom no slide names by itself, in no joke, besides those above: somebody who wrote all the time and then no more, up to
 * the end, for three weeks or more and twice as long as any pause before, because nobody can know why; an office; and a
 * chat that is nobody's business. They are in every sum, and a choice in the details.
 */
function apartPeople({ people, tender, last, shown, losses }) {
  const out = new Map([...tender].map((id) => [id, "gone"]));
  const inGroups = new Map(); // and why
  // the newest one in any group
  for (const c of shown)
    if (c.group) for (const m of c.list) if (!m.me && m.who && !(inGroups.get(m.who) >= m.day)) inGroups.set(m.who, m.day);
  for (const c of people) {
    let before = null;
    let pause = 0;
    let close = 0;
    let end = 0;
    for (const m of c.list) {
      if (!m.me) {
        if (before != null && m.day - before > pause) pause = m.day - before;
        before = m.day;
        end = m.t;
      }
      if (m.text && CLOSE.test(m.text)) close++;
    }
    const silent = last - Math.max(before, inGroups.get(c.name) ?? -Infinity);
    if (out.has(c.id)) continue;
    if (
      close >= Math.max(5, c.n / 50) ||
      /🤫|🤐/u.test(c.name) ||
      badName(c.name) ||
      nameParts(c.name).some((w) => OFFICE.test(w))
    )
      out.set(c.id, "private");
    else if (silent >= 21 && silent > pause * 2)
      // "my mom died" two days after the last text of a Linda: she did not fall off
      out.set(c.id, losses.some((t) => t > end - 5 * DAY && t < end + 21 * DAY) ? "gone" : "quiet");
  }
  for (const c of shown)
    if (c.group && (badName(c.name) || c.list.filter((m) => m.text && sad(say(m))).length >= Math.max(5, c.n / 200)))
      out.set(c.id, "private"); // "Dad's cancer updates", or the family chat of such a year: nobody is the funniest there
  return out;
}
/** Words of a breakup between the two of you anywhere in the chat, or told to somebody else: no slide picks them by itself. */
const parted = (c) => (c.parted ??= !!c.told || c.list.some((m) => m.text && SPLIT.test(say(m))));
/**
 * Whom the reader broke up with, when it was told to a friend: the one named in that text, else the one they wrote to the
 * most until then and hardly any more after it.
 */
function partings(ctx, msgs) {
  const { people } = ctx;
  for (const m of msgs) {
    if (!m.me || !m.text || !TOLD.test(say(m))) continue;
    const own = OWN.test(say(m));
    if (own) ctx.hard = true;
    else if (!/moved out/i.test(m.text)) continue; // hard: a year with a breakup, whoever it was
    const words = new Set(nameParts(m.text));
    const named = people.filter((c) => {
      const n = nameParts(c.name).find((w) => !TITLE.test(w));
      return n?.length > 2 && words.has(n);
    });
    for (const c of named) c.told = true;
    if (named.length || !own) continue;
    const near = people
      .map((c) => {
        let before = 0;
        let after = 0;
        for (const x of c.list)
          if (x.t > m.t - 45 * DAY && x.t <= m.t) before++;
          else if (x.t > m.t && x.t < m.t + 45 * DAY) after++;
        return { c, before, after };
      })
      .filter((x) => x.before >= 60 && x.after < x.before * 0.4)
      .sort((a, b) => b.before - a.before)[0];
    if (near) near.c.told = true;
  }
}
/** For slides without a choice of person. */
const fair = (ctx) => ctx.people.filter((c) => !ctx.apart.has(c.id) && !ctx.bare(c) && !parted(c));

/** A word both of you use, with each other and with almost nobody else. Not a name, not from one evening, nothing sad. */
const EVERYDAY = new Set([
  ...SLIPS.values(),
  ..."loves loved miss missed kiss kisses hugs babe baby honey sweetie dear darling friend friends house kids family water music song video picture pictures photo photos story question".split(
    " ",
  ),
]); // the words that everybody uses
function findOurs(ctx, wrap) {
  const all = new Map();
  const two = ctx.people.filter((c) => !isFamily(c, ctx.owner));
  const chats = new Map(two.map((c) => [c.id, new Map()]));
  for (const m of ctx.msgs) {
    if (!m.text) continue;
    const mine = chats.get(m.chatId || m.chat);
    for (const w of new Set(m.words ?? wordsIn(m.text))) {
      if (w.length < (CJK.test(w) ? 2 : 4) || FILLER.has(w)) continue;
      all.set(w, (all.get(w) || 0) + 1);
      if (!mine) continue;
      let x = mine.get(w);
      if (!x) mine.set(w, (x = { me: 0, them: 0, days: new Set(), first: m }));
      x[m.me ? "me" : "them"]++;
      x.days.add(m.day);
    }
  }
  const list = [];
  for (const c of two) {
    let best = null;
    const others = ctx.msgs.length - c.list.length;
    for (const [w, x] of chats.get(c.id)) {
      const n = x.me + x.them;
      const rest = all.get(w) - n;
      if ((n / c.list.length) * others < 12 || EVERYDAY.has(w) || HARMLESS.has(w) || w === wrap.word?.word.replaceAll("'", ""))
        continue; // with so few texts to the others it would hardly come up there
      if (
        x.me < 6 ||
        x.them < 6 ||
        n < 16 ||
        x.days.size < 6 ||
        rest > n * 0.08 ||
        DRY.has(w) ||
        ctx.common?.(w) ||
        ctx.anyName.has(w) ||
        ctx.everyName.has(w) ||
        GRIM.test(w) ||
        hush(w) ||
        PRIVATE.test(w) ||
        FAMILY.has(noMarks(w)) ||
        ctx.isHidden(w) ||
        /^(gracias|please)$/.test(w)
      )
        continue;
      const score = n * (1 - rest / n) * Math.min(1, Math.min(x.me, x.them) / n / 0.25);
      if (!best || score > best.score) best = { word: w, n, rest, score, safe: HARMLESS.has(w) };
    }
    if (best) list.push({ ...tag(c), ...best });
  }
  return choose(
    ctx,
    "ours",
    list.sort((a, b) => b.score - a.score),
  );
}

// ---------- the phrase of the year ----------
/**
 * What everybody texts, from the NUS SMS Corpus and from today, without apostrophes. The phrase of the year is never one
 * of these, a piece of one, or one with only small words around it. Phrases of nothing but small words are out already and
 * not in this list.
 */
const EVERYBODY =
  `have no idea|dont care|dont mind|dont worry|dont forget|cant wait to see you|cant believe it|cant stop|just woke up|almost there|love you so much|love you too|love it|love this|i love how|miss you so much|miss you too|so sorry about that|sorry for the late reply|sorry just saw this|sorry i missed your call|so tired|so excited|so happy for you|so proud of you|so cute|so funny|so sad|so weird|so nice of you|so glad you|so sweet|so busy|so hungry|so jealous|very nice|im hungry|im tired|im free|im driving|im bored|im confused|let me check|let me ask|let me see|whats the plan|whats wrong|whats your address|are you free|are you okay|are you serious|are you hungry|are you awake|did you eat|have you eaten|do you mind|how much is it|what happened|take care of yourself|have fun|have a safe trip|have a safe flight|have a great time|get home safe|get some rest|get some sleep|drive safe|be careful|be safe|stay safe|good luck|good idea|good job|good point|good news|good question|sounds like a plan|sounds perfect|sounds fun|sounds amazing|no problem|no worries|no rush|no thanks|no pressure|youre welcome|youre amazing|happy birthday to you|happy new year|happy holidays|happy thanksgiving|happy easter|happy halloween|merry christmas|happy anniversary|all the best for your|oh my god|oh my gosh|wake up|hurry up|hang out|give up|set up|show up|wait for me|waiting for you|cant wait|wait what time|wait where|hold on|turn on|heading over|heading there|heading out|running late|running a bit behind|on the phone|my phone died|check it out|check this out|check your email|of course|at the moment|never mind|make sure|pretty sure|thats crazy|thats funny|thats awesome|thats amazing|thats perfect|thats weird|thats sad|thats cute|that would be great|thank you so much|thank you for everything|thanks for letting me know|thanks so much|thanks for the help|sweet dreams|sleep well|feel better soon|feel free to|wanna hang|wanna grab|want to grab|pick you up|pick me up|i agree|i promise|i wonder if|i heard|i bet|in case|by the way|super fun|same page|other side|group chat|credit card`.split(
    "|",
  );
const LONGHAND = {
  u: "you",
  ur: "your",
  wat: "what",
  luv: "love",
  okay: "ok",
  okie: "ok",
  thx: "thanks",
  thks: "thanks",
  tks: "thanks",
  dun: "dont",
  don: "dont",
  probs: "problem",
  prob: "problem",
  tysm: "thanks",
};
const longhand = (w) => LONGHAND[w] ?? w;
const SAID = new Set(
  EVERYBODY.flatMap((p) => {
    const w = p.split(" ").map(longhand);
    return w.flatMap((_, i) => w.slice(i + 1).map((_, j) => w.slice(i, i + j + 2).join(" ")));
  }),
);
/** Words that make no phrase alone: greetings, sounds, and where and when things are. */
const SMALL = new Set(
  "hey heyy hi hello yo hiya dear bye goodbye babe baby dunno sorry thanks thank please pls omg wow icic ll ve re home house outside bed sleep work class school college uni campus lecture gym practice office meeting shower bus train car station airport store mall phone food breakfast brunch lunch dinner coffee drinks movie party birthday monday tuesday wednesday thursday friday saturday sunday mon tue tues wed thu thurs fri sat sun weekday january february march april june july august september october november december eta asap lmk sec iphone".split(
    " ",
  ),
);
const SOUND =
  /^(o+h+|a+h+|a+w+|e+h+|u+h+|h+m+|u+m+|m+h*m+|h[ae]+(h[ae]*)*|l+o+l+s*|w+o+w+|x+d+|l+[ao]+h*|le+h?|lor|bro+|dude|man|girl)$/;
/** Where somebody lives, a password, money, a body: private in a phrase. */
const PRIVATE =
  /^(street|st|avenue|ave|road|rd|blvd|apt|apartment|unit|floor|buzzer|address|code|password|pin|email|account|bank|salary|loan|debt|sex\w*|nudes?|horny|naked|period|weed|coke|drunk|blood|pain|sick|test|results)$/;
/**
 * After a whole phrase the sentence ends, or one of these comes: a new sentence, or a last word. "in my defense i was
 * tired", "trust the process bro".
 */
const AFTER =
  "i im ive id ill it its he hes she shes they theyre we were you youre that thats this there and but so because cuz if when what how who why u lol lmao haha bro dude man girl tho though rn now today again too ok okay".split(
    " ",
  );

const HASH = new Int32Array(1026);
const FROM = new Int32Array(1026);
const TO = new Int32Array(1026);
/** What a character is: a letter in lower case, 3 an apostrophe, 2 a space, 1 a digit, 0 anything that ends a sentence. */
const LETTER = Uint16Array.from({ length: 0x3040 }, (_, c) => {
  const x = String.fromCharCode(c);
  return /[\p{L}\p{M}]/u.test(x)
    ? x.toLowerCase().charCodeAt(0)
    : "'`\u2018\u2019\u02bc".includes(x)
      ? 3
      : x === " " || x === "\u00a0"
        ? 2
        : /\d/.test(x)
          ? 1
          : 0;
});
/** The words of a text as numbers, in HASH: 0 where a sentence ends, 1 for a number or a link. Straight from the letters, because
 *  strings take a second in a large year. "Sooo" is "so" and "don’t" is "dont". */
function hashWords(text) {
  if (text.includes("/") || text.includes("@")) text = text.replace(/\S*(:\/\/|www\.|\w\/|@)\S*/g, (x) => "0".repeat(x.length));
  let k = 0;
  let h = 0;
  let one = 0;
  let run = 0;
  let before = 0;
  let digit = false;
  let from = 0;
  for (let i = 0, end = text.length; i <= end && k < 1024; i++) {
    const c = i < end ? text.charCodeAt(i) : 10;
    const x = c < 0x3040 ? LETTER[c] : c < 0xd800 || (c > 0xf8ff && c < 0xfe00) ? c : 0;
    if (x > 3) {
      if (!h) {
        h = -2128831035;
        before = 0;
        if (!digit) from = i;
      }
      if (x !== before) {
        h = one = Math.imul(h ^ x, 16777619);
        before = x;
        run = 1;
      } else h = ++run === 2 ? Math.imul(h ^ x, 16777619) : one;
    } else if (x === 1) {
      if (!h && !digit) from = i;
      digit = true;
    } else if (x !== 3) {
      if (h || digit) {
        HASH[k] = digit ? 1 : h;
        FROM[k] = from;
        TO[k++] = i;
        h = 0;
        digit = false;
      }
      if (!x && k && HASH[k - 1]) HASH[k++] = 0;
    }
  }
  return k;
}
/** Every run of two to four words inside one sentence: its number, and the places of its first and last word. */
function eachPhrase(text, f) {
  const k = hashWords(text);
  for (let i = 0; i < k; i++) {
    let g = HASH[i];
    if (g >>> 1)
      for (let j = i + 1; j < k && j < i + 4 && HASH[j] >>> 1; j++) {
        g = Math.imul(g, -1640531535) ^ HASH[j];
        f(g, i, j);
      }
  }
  return k;
}
/**
 * Two to four words that you text far more often than the people you text do, for each text. They have to be a saying, not
 * a piece of a sentence, and a habit everywhere: eight times or more, on many days, in three chats or more, never the same
 * text again and again.
 */
function findPhrase(ctx, wrap) {
  const mine = [];
  const theirs = [];
  // thirty times "that means a lot" in the week of a funeral is no saying
  for (const m of ctx.msgs) if (m.text && !(wrap.loss && ctx.mourns(m.t))) (m.me ? mine : theirs).push(m);
  if (mine.length < 300 || theirs.length < 300) return null;
  const min = Math.min(8, Math.max(5, Math.round(ctx.spanDays / 22)));
  const rate = theirs.length / mine.length; // eight uses from half a year on, five in two or three months
  // The letters are read once: every phrase of every text as a number, yours first. That needs little memory, also in a
  // large year.
  let all = new Int32Array(1 << 20);
  let k = 0;
  const add = (g) => {
    if (k === all.length) {
      const more = new Int32Array(k * 2);
      more.set(all);
      all = more;
    }
    all[k++] = g;
  };
  const ends = mine.map((m) => {
    eachPhrase(m.text, add);
    return k;
  });
  const own = k;
  for (const m of theirs) eachPhrase(m.text, add);
  // Weighed first: up for yours, down for theirs. Only what is clearly yours is then counted one by one.
  const gap = new Int32Array(1 << 21);
  const place = (g) => (g ^ (g >>> 11)) & 0x1fffff;
  const found = new Map();
  const low = min / 2;
  for (let i = 0; i < k; i++) gap[place(all[i])] += i < own ? 1 : -1;
  for (let i = 0, t = 0; i < own; i++) {
    const g = all[i];
    while (i >= ends[t]) t++;
    if (gap[place(g)] < low) continue;
    const x = found.get(g);
    const m = mine[t];
    if (!x) found.set(g, { g, texts: [m], them: 0 });
    else if (x.texts.at(-1) !== m) x.texts.push(m);
  }
  for (let i = own; i < k; i++)
    if (gap[place(all[i])] >= low) {
      const x = found.get(all[i]);
      if (x) x.them++;
    }
  const list = [];
  const after = new Set(AFTER.map((w) => (hashWords(w), HASH[0])));
  let best = null;
  for (const x of found.values()) {
    x.more = (x.texts.length * rate) / (x.them + 1);
    if (x.texts.length >= min && x.more >= (x.them ? 8 : min * 0.6) && x.them <= x.texts.length / 3) list.push(x);
  }
  const most = (x) => x.texts.length * Math.log2(x.more) * 1.5;
  for (const x of list.sort((a, b) => most(b) - most(a))) {
    if (best && most(x) <= best.score) break;
    const y = saying(ctx, x, after, min);
    if (y && y.score > (best?.score ?? 0)) best = y;
  }
  return ctx.offer("phrase", !!best) ? best : null;
}
/** One phrase looked at closely, or null when it is not a saying and a habit. */
function saying(ctx, x, after, min) {
  const when = new Set(x.texts.map((m) => m.day));
  const first = x.texts[0].day;
  const last = x.texts.at(-1).day; // cheap, and most of them end here
  if (
    when.size < Math.max(min * 0.75, x.texts.length / 4) ||
    last - first < 8 ||
    new Set(x.texts.map((m) => m.chatId || m.chat)).size < 3
  )
    return null;
  const days = new Map();
  const chats = new Map();
  const left = new Map();
  const right = new Map();
  const forms = new Map();
  const whole = new Map();
  const up = (map, k) => map.set(k, (map.get(k) || 0) + 1);
  const texts = x.texts.length;
  let n = 0;
  let proper = 0;
  let long = 0;
  for (const m of x.texts) {
    const at = [];
    const k = eachPhrase(m.text, (g, i, j) => {
      if (g === x.g) at.push([i, j]);
    });
    for (const [i, j] of at) {
      const raw = m.text
        .slice(FROM[i], TO[j])
        .replace(/[\u2018\u2019\u02bc`]/g, "'")
        .replace(/\s+/g, " ")
        .replace(/'$/, "");
      n++;
      up(days, m.day);
      up(chats, m.chatId || m.chat);
      up(left, i ? HASH[i - 1] : 0);
      up(right, j + 1 < k ? HASH[j + 1] : 0);
      up(forms, raw.toLowerCase());
      if (/\s(?!I\b)\p{Lu}\p{Ll}/u.test((i && HASH[i - 1] ? " " : "") + raw)) proper++; // "New York" is typed so, a saying is not
    }
    if (m.text.length > 160) long++;
    if (k > at[0][1] - at[0][0] + 3) up(whole, m.text.toLowerCase().trim());
  }
  const word = top(forms, 1)[0][0];
  const words = wordsIn(word);
  const full = words.map(longhand);
  const said = full.map(() => false);
  const small = (w) => ctx.common(w) || DRY.has(w) || SMALL.has(w) || SOUND.test(w);
  for (let i = 0; i < full.length; i++)
    for (let j = i + 2; j <= full.length; j++) if (SAID.has(full.slice(i, j).join(" "))) said.fill(true, i, j);
  if (
    full.every((w, i) => said[i] || small(w)) ||
    words.some(
      (w) =>
        ctx.isHidden(w) ||
        (!FILLER.has(w) && (ctx.anyName.has(w) || ctx.everyName.has(w))) ||
        hush(w) ||
        PRIVATE.test(w) ||
        FAMILY.has(w),
    ) ||
    GRIM.test(word)
  )
    return null;
  // Whole: no word that nearly always stands next to it, and it begins or closes a sentence.
  const next = (map) => Math.max(0, ...[...map].map(([h, v]) => (h ? v : 0))) / n;
  const edge = (map) => (map.get(0) || 0) / n;
  const open = [...right].reduce((a, [h, v]) => a + (after.has(h) ? v : 0), 0) / n;
  if (
    next(left) >= 0.7 ||
    next(right) >= 0.7 ||
    (edge(left) < 0.5 && !(edge(right) >= 0.7 && (!ctx.common(words[0]) || /^(and|or|but|no|not)$/.test(words[0])))) ||
    edge(right) + (ctx.common(words.at(-1)) ? 0 : open) < 0.5
  )
    return null;
  const [, inOne] = top(chats, 1)[0];
  const [day, onDay] = top(days, 1)[0];
  if (
    onDay > n / 3 ||
    inOne > n * 0.6 ||
    (top(whole, 1)[0]?.[1] ?? 0) > Math.max(2, texts / 3) ||
    long > texts / 2 ||
    proper > n * 0.4
  )
    return null;
  return {
    word,
    n,
    them: x.them,
    chats: chats.size,
    days: days.size,
    record: { n: onDay, t: dayDate(day) },
    safe: words.every((w) => HARMLESS.has(w)),
    score: Math.min(texts, days.size * 2) * Math.log2(x.more) * ([1, 1.3][words.length - 2] ?? 1.5),
  };
}

/** Who writes first after six quiet hours, with the people you talk to most. */
function findFirst(ctx) {
  const list = fair(ctx)
    .slice(0, 8)
    .map((c) => {
      let mine = 0;
      let n = 0;
      let prev = -Infinity;
      for (const m of c.list) {
        if (m.t - prev > NEW_CONVO_GAP) {
          n++;
          if (m.me) mine++;
        }
        prev = m.t;
      }
      return { ...tag(c), n, mine, share: n ? mine / n : 0 };
    })
    .filter((x) => x.n >= 20)
    .slice(0, 4);
  if (!ctx.offer("first", list.length >= 2)) return null;
  const all = list.reduce((a, x) => a + x.n, 0);
  const mine = list.reduce((a, x) => a + x.mine, 0);
  return { share: mine / all, list };
}

/**
 * The text of yours that got the most reactions, from how many people, when most of them laughed: five hearts can be pity
 * ("so i lost my job today").
 */
function findReacted(ctx) {
  const byId = new Map(ctx.shown.map((c) => [c.id, c]));
  let best = null;
  for (const m of ctx.msgs) {
    if (!m.re?.length) continue;
    const others = m.re.filter((r) => !r.me);
    const chat = byId.get(m.chatId || m.chat);
    if (!m.me) continue;
    if (others.length >= 3 && others.length > (best?.n ?? 0) && chat && !ctx.apart.has(chat.id) && !ctx.mourns(m.t)) {
      const whole = quoteOf(m.text, 600);
      const kinds = new Map();
      for (const r of others) kinds.set(r.k, (kinds.get(r.k) || 0) + 1);
      if (whole && top(kinds, 1)[0][0] === "haha" && !ctx.shy(whole))
        best = {
          n: others.length,
          quote: whole.length > 90 ? `${whole.slice(0, 86).replace(/\s+\S*$/, "")}…` : whole,
          t: m.t,
          in: tag(chat),
          kind: top(kinds, 1)[0],
        };
    }
  }
  return ctx.offer("reacted", !!best) ? { best } : null;
}

/**
 * How you react to the texts of others, one reaction for each text: how often, with what, and who gets the most, also in
 * groups. A reaction with an emoji of its own ("other") is not counted, because no badge shows it. Two people with one
 * name are not told apart in a group, so there it is neither.
 */
function findReacts(ctx, hidden) {
  const kinds = new Map();
  const got = new Map();
  const ids = new Map();
  const off = new Set(hidden.map((c) => c.name));
  let n = 0;
  let other = 0;
  for (const c of ctx.everybody) ids.set(c.name, ids.has(c.name) ? null : c.id);
  for (const m of ctx.msgs) {
    const k = !m.me && m.re?.find((r) => r.me)?.k;
    if (!k) continue;
    if (!TAPS[k]) {
      other++;
      continue;
    }
    const id = m.group ? (ids.get(m.who) ?? `who:${m.who ?? ""}`) : m.chatId || m.chat;
    n++;
    got.set(id, (got.get(id) || 0) + 1);
    kinds.set(k, (kinds.get(k) || 0) + 1);
  }
  // who reacts mostly with emoji of their own is not told about the few hearts
  if (!ctx.offer("reacts", n >= 20 && Math.max(...kinds.values()) >= other)) return null;
  const most = clearly(got);
  const name = String(most?.id).startsWith("who:") ? most.id.slice(4) : ""; // somebody who is only in groups
  const alone = name && !ids.has(name) && !off.has(name) && !ctx.isNumber(name) && !nameParts(name).some(ctx.isHidden);
  return {
    n,
    top: top(kinds, 5).map(([kind, n]) => ({ kind, n })),
    who: alone
      ? {
          ...tag({
            id: most.id,
            name,
            label: cut(ctx.everybody.some((p) => firstName(p) === firstName({ name })) ? name : firstName({ name })),
          }),
          n: most.n,
        }
      : named(ctx, most),
  };
}

/**
 * The group you wrote in the most: who texts the most in it, and who gets the most reactions of any kind in all. every:
 * how many of their texts it takes for one. kind: the reaction they get the most.
 */
function findGroup(ctx, hidden) {
  const groups = ctx.shown
    .filter((c) => c.group)
    .sort((a, b) => b.mine - a.mine)
    .filter((c) => c.mine >= 60);
  const off = new Set(hidden.map((c) => c.name));
  const away = new Set(ctx.people.filter((c) => ctx.apart.has(c.id)).map((c) => c.name));
  const held = new Set();
  // a Sam in the group beside another Sam in the story
  const twin = (name) => ctx.everybody.some((p) => p.name !== name && firstName(p) === firstName({ name }));
  const list = groups
    .map((c) => {
      const who = new Map();
      for (const m of c.list) {
        const name = m.me ? "" : m.who;
        if (name == null || (!m.me && !name)) continue;
        const x = who.get(name) || { name, me: m.me, n: 0, re: 0, kinds: new Map() };
        who.set(name, x);
        x.n++;
        for (const r of m.re || [])
          if (m.me ? !r.me : r.me || r.who !== name) {
            x.re++;
            if (r.k !== "other") x.kinds.set(r.k, (x.kinds.get(r.k) || 0) + 1);
          } // of everybody but the writer
      }
      const all = [...who.values()].sort((a, b) => b.n - a.n);
      const names = all.map((x) => firstName({ name: x.name }));
      // Somebody turned off is "somebody", so that the places stay true. A number is only a number.
      const call = (x) =>
        x.me
          ? { me: true }
          : off.has(x.name) || nameParts(x.name).some(ctx.isHidden) || ctx.everybody.filter((p) => p.name === x.name).length > 1
            ? { label: null }
            : ctx.isNumber(x.name)
              ? { label: null, number: true }
              : {
                  label: cut(
                    names.filter((n) => n === firstName({ name: x.name })).length === 1 && !twin(x.name)
                      ? firstName({ name: x.name })
                      : wide(x.name) <= 24
                        ? x.name
                        : `${firstName({ name: x.name })} ${[...x.name.trim().split(/\s+/).at(-1)][0].toUpperCase()}.`,
                  ),
                };
      if (all.slice(0, 3).some((x) => !x.me && away.has(x.name))) held.add(c.id); // "mute them", of somebody who is gone
      const [love, near] = [...all].sort((a, b) => b.re - a.re);
      const known = love && ctx.everybody.find((p) => p.name === love.name);
      const loved =
        love?.re >= 10 && love.re > (near?.re ?? 0) && (love.me || (call(love).label && (!known || ctx.may(known))))
          ? {
              ...call(love),
              n: love.re,
              every: Math.max(1, Math.round(love.n / love.re)),
              kind: top(love.kinds, 1)[0]?.[0] ?? "heart",
            }
          : null;
      return {
        ...tag(c),
        unnamed: c.unnamed,
        mine: c.mine,
        n: c.n,
        loved,
        top: all.slice(0, 3).map((x) => ({ ...call(x), n: x.n })),
      };
    })
    .filter((x) => x.top.length >= 2);
  // A group with a name of its own says more than two of its members do, when it has a third of the texts of the largest one.
  const big = Math.max(...list.map((x) => x.n));
  const named = list[0]?.unnamed ? list.findIndex((x) => !x.unnamed && x.n * 3 >= big) : 0;
  if (named > 0) list.unshift(...list.splice(named, 1));
  return choose(ctx, "group", list, (x) => held.has(x.id));
}

/** A text that wanted an answer. "ok see you" and then a quiet month is nobody left waiting. */
const WANTS =
  /\?|^(hello+|hey+|yo|wya|wyd|hbu|lmk|call me|text me|you up|u up|(are|can|could|do|did|will|would|have) (you|u|we)|when|where|what|who|why|how|should we|wanna|want to|let me know)\b/i;
/** Answered at the door or on the phone, not in the chat. */
const ANSWERED =
  /\b(outside|downstairs|(i'?m|am|we'?re) (here|there|down)|buzzer|buzz (me|us)|(open|at) the (door|gate)|lobby|parked|pull(ing|ed) up|omw|on my way|almost there|come (down|out|outside)|call(ing)? (me|you|u|us|him|her|back)|(can|could) (you|u|i|we) (just |please )?call|facetime|pick up|where (are|r) (you|u)|wya|(are|r) (you|u) (here|close|outside|nearby|downstairs))\b|^here[.!]*$/i;
/** The text itself is never told: it can be a sad one that no rule finds. The name and the days are enough.
 *  The longest a text said "Delivered". Yours to them (`toMe` false: theirs to you) until it was opened, else until the next
 *  text back. Only the last text of a run has that line under it, and only the newest text of an unread batch carries the
 *  time it was opened, so it is always that one. One of yours that nobody ever opened or answered counts until today. */
function findLeft(ctx, toMe) {
  const list = [];
  for (const c of ctx.people) {
    let best = null;
    for (let i = 0; i < c.list.length; i++) {
      const m = c.list[i];
      const next = c.list[i + 1];
      if (
        m.me !== toMe ||
        !m.dl ||
        next?.me === toMe ||
        m.re?.some((r) => r.me !== toMe) ||
        !m.text ||
        !WANTS.test(say(m).trim())
      )
        continue;
      const opened = m.read >= m.t && !(next && m.read > next.t) ? m.read : null;
      const open = !next && !opened;
      // no answer and no time: nothing is known, or it can be sad
      if (open && (!toMe || !ctx.current || isFamily(c, ctx.owner))) continue;
      const end = opened ?? next?.t ?? ctx.now.getTime();
      const ms = end - m.t;
      if (
        ms < DAY ||
        (best && ms <= best.ms) ||
        ctx.shy(m.text) ||
        ANSWERED.test(say(m).trim()) ||
        c.list.slice(Math.max(0, i - 10), i + 12).some((x) => x.text && sad(say(x))) ||
        ctx.waited(m.t, end) ||
        c.list.some((x) => x.text && x.t > m.t - 60 * DAY && x.t < end + 7 * DAY && LOSS.test(say(x)))
      )
        continue; // a silence with a reason is not rude
      best = { ms, days: open ? ctx.today - m.day : null, open, opened, t: m.t, end };
    }
    if (best) list.push({ ...tag(c), ...best, family: isFamily(c, ctx.owner) });
  }
  return choose(
    ctx,
    toMe ? "leftMe" : "left",
    list.sort((a, b) => b.ms - a.ms),
    (x) => ctx.split(x.id),
  );
}
