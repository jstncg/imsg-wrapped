// Slips of the fingers, for "signature typo". Two letters swapped in one of the most common English words, the way "teh"
// and "jsut" happen, and a short list of spellings that people get wrong. There is no dictionary here: a word that is not
// in this file is never called a typo, so a name, slang, a joke or another language never is. REAL holds the swaps that
// are words, names or abbreviations themselves.
const COMMON =
  `about actually after again all already also always and another any anyone anything are around ask back bad because been before being believe best better between both bring but call came can cant change come coming could day definitely did didnt different does doesnt doing done dont down each eat else enough even ever every everyone everything exactly feel few find first food for friend friends from fun funny get getting girl give going gonna good got great guess guys had happen happened hard has have havent having hear hello help her here him his home honestly hope hour house how idea into just keep kind know last late later least leave left let life like literally little live long look looking love made make making man many maybe mean might mine minutes money month more morning most much need never new next nice night not nothing now off okay old one only open other our out over people person phone place plan play please pretty probably problem put ready real really reason remember right room said same saw say saying school second see seems send should show since sleep some someone something sometimes soon sorry sounds start started still stop stuff stupid sure take talk talking tell than thank thanks that the their them then there these they thing things think thinking this those though thought three through time tired today together told tomorrow tonight too tried trying two until use used very wait waiting want wanted was watch way week weekend weird well went were what when where which while who whole why will with without work working world would wrong year yeah yes yesterday you your`.split(
    " ",
  );
const REAL = new Set(
  `nay aer sak eben bene acme ady dose eta veen veer veery frist fro form greta heer hsi nito alter elt lief mien oaky lod paly eral swa sned suer three tired toady oto tried tow sue wheer eyah aks nad ont aws ese woh sya dya bets mots lats lsat sued juts hera mena mna cna hsa hda ahs hmi ihs noe romo lal loko ues hwo sadi siad rael rela minuets strat wordl oral hers there theer abd loev wto alte kidn lte yoru awit gto asme ehr rae eles sono evry`.split(
    " ",
  ),
);
const WRONG =
  `alot:a_lot definately:definitely definatly:definitely definetly:definitely definitly:definitely tommorow:tomorrow tommorrow:tomorrow tomorow:tomorrow tomorro:tomorrow recieve:receive recieved:received seperate:separate untill:until truely:truly occured:occurred accross:across neccessary:necessary necesary:necessary suprise:surprise suprised:surprised calender:calendar congradulations:congratulations embarassing:embarrassing embarassed:embarrassed restaraunt:restaurant resturant:restaurant resteraunt:restaurant goverment:government enviroment:environment excersise:exercise excercise:exercise remeber:remember rember:remember similiar:similar speach:speech strenght:strength usualy:usually realy:really wensday:wednesday wendsday:wednesday writting:writing beggining:beginning begining:beginning publically:publicly priviledge:privilege probaly:probably tounge:tongue vaccum:vacuum arguement:argument libary:library febuary:february happend:happened differnt:different intresting:interesting basicly:basically finaly:finally eveyone:everyone everone:everyone somthing:something tge:the thw:the rhe:the yhe:the teh:the abd:and anf:and ypu:you yiu:you juat:just jusr:just whay:what wgat:what hsve:have havr:have lile:like woth:with`
    .split(" ")
    .map((x) => x.replace("_", " ").split(":"));
const MARK = { cant: "can't", didnt: "didn't", doesnt: "doesn't", dont: "don't", havent: "haven't" };

/** The slip and the word that was meant. */
export const SLIPS = new Map();
{
  const common = new Set(COMMON);
  for (const w of COMMON)
    for (let i = 0; i + 1 < w.length; i++) {
      const v = w.slice(0, i) + w[i + 1] + w[i] + w.slice(i + 2);
      if (v !== w && !common.has(v) && !REAL.has(v)) SLIPS.set(v, w);
    }
}
/** Spelled wrong, not typed wrong: here the right word can be rarer than the wrong one. */
export const SPELLED = new Set();
for (const [v, w] of WRONG) {
  SLIPS.set(v, w);
  if (v.length > 4) SPELLED.add(v);
}
export const written = (w) => MARK[w] ?? w;
