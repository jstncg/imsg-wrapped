// What the story never says out loud. This file is a wall of ugly and sad words, because each of them is kept out: a text
// with one of them is not quoted, and none is anybody's word of the year.
// All of them are here only to be blocked.

/** The words of a name with accents, emoji and signs gone: "Mamá ❤️" is "mama". */
export const noMarks = (text) => String(text).normalize("NFD").replace(/\p{M}/gu, "").normalize("NFC");
export const CJK = /[\u3040-\u30ff\u3400-\u9fff\uac00-\ud7af]/;
// Secrets, sex, slurs and swearing, money, looks, drink and drugs, illness, death, the law, and who left whom: no slide
// quotes a text with one of these or makes it a word of anybody, in the languages of the lists below. Rather no slide than
// one of them. HUSH holds whole words, RUDE how a word begins, both without accents.
const HUSH = new Set(
  `etransfer etransfers venmo zelle interac paypal refund fired unemployed laid severance stitches bleeding mri lump antidepressants ozempic pin pins code codes otp login ssn cvv iban username usernames delete deleted secret secrets sex sexy sexting sext anal cum cums tits titties boob boobs boobies boner dick dicks cock cocks prick twat bj bjs hoe hoes thot thots mf mfs af fag fags dyke dykes spic spics coon paki pakis tranny trannies ass asses fat fatty ugly skinny chubby bald diet weight broke money cash salary debt debts owe owes owed loan loans balance bank overdue rich poor drunk high wasted hungover hangover booze alcohol sober weed coke meth molly perc percs xan xans pill pills vape vaping stoned lit die dies died dying dead rip kys gun guns court cop cops jail prison sue ex exes affair cheat cheated cheating cheater dumped blocked pain sick period poop pee std sti hiv ocd meds rash depressed kill killed killing hate hell daddy passe
cono puta puto clave plata dinero gorda gordo fea feo culo pute con cul bite bites tg pd ntm argent fric grosse moche bourre mort morte malade enceinte senha hure geld tot krank figa fica soldi mc kut amk ass gago gaga
操 肏 草 逼 屌 滚 性 胖 丑 醜 钱 錢 死 死了 癌 贱 賤 钱包 工资 工資`.split(/\s+/),
);
const RUDE = new RegExp(
  `^(${`fuck fuk fck fkn motherf shit bullshit bitch biatch bastard asshole dumbass jackass dipshit dumbf cunt wank dickhead cocksuck puss(y|ies) cumm jizz orgasm masturb blowjob handjob dildo vibrat horny nude nudes naked sexual porn onlyfans hooker hookup escort threesome kink spank suck slut whore nigg faggot retard chink kike gook wetback towelhead nazi hitler rapist rape rapin pedo incest obes calorie paycheck overdraft bankrupt cocaine heroin mdma ketamin shroom xanax adderall edible drunk murder suicid stab shoot(ing|er) funeral cremat grave depress anxi panic therap trauma bipolar adhd autis psych medicat medicin prozac zoloft lexapro hospital surger cancer chemo tumou?r covid vomit diarr pregnan abort miscarr condom herpes symptom diagnos clinic doctor lawyer police prison arrest divorc custod evict lawsuit breakup password passcode passwd passwort
mierda joder jodid jodete verga pendej cabron polla foll(ar|am|ad|and) ching pinche mamad maric zorra gilipoll cojon contrasen borrach muert murio morir enferm embaraz putain merde salop connar connas couill encul nique niqu bouffon batard motdepasse mourir porra caralh merda foda foder fuder buceta viado cuza bebad morre gravid doente schei[sß] fick arsch fotze schwucht wichs miststuck besoffen gestorb schwanger cazz puttan stronz troia vaffan froci coglion minchi ubriac incint kurw chuj pierdol jeb orospu sikt siktir klootz godver kanker tering putang tangin chutiy madarch behench bhench bhosd gandu
бля сука суки хуй хуе хуя нахуй пизд еба ебл ебу долбоеб пидор пидар парол деньг умер умерл смерт больниц كس زب شرموط قحب خرا عرص منيوك نيك باسورد فلوس مصاري موت مات ميت توفي مستشف سرطان طلاق حامل זונה כוס שרמוט זין סיסמ כסף מוות חול
씨발 시발 ㅅㅂ ㅂㅅ 병신 개새 새끼 존나 비밀번호 죽 くそ クソ パスワード`
    .split(/\s+/)
    .join("|")})`,
  "u",
);
const RUDE_HAN =
  /[肏屄婊妓嫖癌尸屍]|密码|密碼|验证码|驗證碼|贷款|貸款|(?<![笑乐樂])死|医院|醫院|病院|去世|过世|過世|分手|离婚|離婚|怀孕|懷孕|傻逼|妈的|媽的|他妈|他媽|卧槽|臥槽|我操|尼玛|鸡巴|裸照/;
/** A word nobody wants to see on a screen that somebody else can look at. */
export const hush = (w) => {
  const x = /[^a-z]/.test(w) ? noMarks(w) : w;
  return HUSH.has(x) || RUDE.test(x) || TOPIC.test(x) || (CJK.test(x) && RUDE_HAN.test(x));
};
/** Of those the ones that are not rude: secrets, money, looks, health, the law, death and who left whom. */
export const DISCREET =
  /^((pin|code|username|secret|debt|loan|pill|gun|cop)s?|otp|login|ssn|cvv|iban|deleted?|passw\w*|passcodes?|contrasena|clave|senha|motdepasse|money|cash|broke|salary|owe[sd]?|balance|bank\w*|overdue|overdraft|paychecks?|rich|poor|dinero|plata|geld|soldi|argent|fric|fat|ugly|skinny|chubby|bald|diet|weight|obes\w*|calories?|gord[oa]|fe[oa]|drunk|sober|alcohol|booze|hungover|hangover|meds|sick|pain|period|rash|hiv|ocd|depress\w*|anxi\w*|panic\w*|therap\w*|trauma\w*|bipolar|adhd|autis\w*|psych\w*|medic\w*|prozac|zoloft|lexapro|hospital\w*|surger\w*|cancer|chemo\w*|tumou?r|covid|vomit\w*|diarr\w*|pregnan\w*|abort\w*|miscarr\w*|symptom\w*|diagnos\w*|clinics?|doctors?|lawyers?|police|prison|jail|arrest\w*|court|sue|divorc\w*|custody|evict\w*|lawsuit|die[ds]?|dying|dead|rip|kill\w*|murder\w*|suicid\w*|funeral|cremat\w*|graves?|mort|morte|muert\w*|murio|morir|enferm\w*|malade|krank|tot|gestorben|ex|exes|affair|breakup|blocked|dumped|cheat\w*)$/;
/** These emoji neither. */
export const RUDE_EMOJI = /^(🍆|🍑|💦|🖕|🔞|👅|🫦|🥵|😈|👙|🔫|🔪|💣|⚰|🪦|💉|💊|🩸|💸|💰|🤑|🍼|🤰|💔)/u;
/** Words two people share because of what happened to one of them, not as a joke. */
export const TOPIC =
  /^(insulin|lawyer\w*|court|therap\w*|clinic|doctors?|meds|medication|pregnan\w*|biopsy|dialysis|insurance|landlord|invoice|mortgage|visa)$/;
