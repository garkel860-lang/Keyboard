import { TextShortcut } from '../types/keyboard';

// High-frequency English vocabulary ordered roughly by usage priority for autocomplete & glide typing
const RAW_WORDS = `
the be to of and a in that have i it for not on with he as you do at this but his by from they we say her she or an will my one all would there their what so up out if about who get which go me when make can like time no just him know take people into year your good some could them see other than then now look only come its over think also back after use two how our work first well way even new want because any these give day most us
are is was were been being am had has did does doing done should shall may might must need feel try leave call keep let begin seem help talk turn start show hear play run move live believe hold bring happen write provide sit stand lose pay meet include continue set learn change lead understand watch follow stop create speak read allow add spend grow open walk win offer remember love consider appear buy wait serve die send expect build stay fall cut reach kill remain
time year people way day man thing woman life child world school state family student group country problem hand part place case week company system program question work government number night point home water room mother area money story fact month lot right study book eye job word business issue side kind head house service friend father power hour game line end member law car city community name president team minute idea kid body information back parent face others level office door health person art war history party result change morning reason research girl guy moment air teacher force education
good new first last long great little own other old right big high different small large next early young important few public bad same able ready sure happy nice cool fine free clear real true best better worse worst fast slow easy hard dark light warm cold clean full empty strong weak soft loud quiet sweet fresh deep late quick simple smart funny kind sorry welcome glad proud excited tired busy calm safe fair open close
hello hey hi thanks thank please yes yeah yep nope no sorry excuse goodbye bye okay ok sure awesome great amazing wonderful fantastic lovely perfect nice cool sweet sounds good morning afternoon evening night tomorrow today yesterday weekend later soon maybe probably definitely actually literally basically honestly seriously really very quite pretty almost already always never often sometimes usually still just even again together away here there everywhere somewhere anywhere
meet meeting schedule email send message chat call phone text reply forward check review update finish complete start launch share copy paste link file doc note notes list plan idea project design build code app website mobile desktop screen keyboard typing glide swipe theme dark light color font style sound haptic cursor word text sentence paragraph emoji clipboard shortcut dictionary
coffee lunch dinner breakfast food pizza sushi tacos pasta salad fruit water tea drink home office park gym store airport train flight bus drive bike walk travel hotel beach mountain city street room table chair desk laptop book movie music song show game sports soccer tennis basketball running coffee shop
how what where when why who which whose whom
i'm you're we're they're he's she's it's don't doesn't didn't can't couldn't won't wouldn't shouldn't isn't aren't wasn't weren't haven't hasn't hadn't let's that's there's here's what's who's i've you've we've they've i'll you'll we'll they'll i'd you'd we'd they'd
one two three four five six seven eight nine ten twenty thirty forty fifty hundred thousand million first second third fourth fifth
monday tuesday wednesday thursday friday saturday sunday january february march april may june july august september october november december
north south east west left right top bottom center middle front side inside outside above below between through around before after during while since until
beautiful awesome brilliant creative curious delicious different difficult direct early effective electric elegant endless energy enjoy enough entire equal especially essential exact example excellent exciting experience explain express extra familiar famous favorite feature final focus forever forget forgive formal forward future general gentle genuine global golden grace growth guide habit handle happen harmony healthy heart heavy helpful hidden honest hope huge human humor ideal image imagine impact improve include increase indeed index industry infinite inform inner input inside inspire instant instead interest invite island issue journey joy judge jump justice keeping key kitchen knowledge label language large laugh layer leader learn lesson letter library limit listen local logic lucky magic main major manage manner manual marble margin market master match matter meal meaning measure media memory mention menu mercy message method middle might mind minor miracle mirror miss mission mobile model modern moment money month mood moral mostly motion mount mountain movie multiple museum music mutual mystery narrow nation native natural nature nearby nearly neat negative neighbor nervous network neutral never newly normal notice novel number object observe obtain obvious occur ocean offer office often online option orange orbit order organ origin outer outline output outside overall owner oxygen package page paint pair palace palm panel panic paper parade parent park part partner party passage passion past patch path patient pause peace peak pencil people pepper percent perform period permit person phase phone photo phrase piano pick picture piece pilot pitch pizza place plain planet plant plastic plate player please plenty pocket poem poet point police policy polish polite pond pool popular porch portion portrait pose position positive possible post potato pound power praise prayer prefer prepare present press pretty prevent price pride primary prince print prior prison private prize process produce product profile profit project promise promote prompt proof proper protect proud prove provide public pull pulse punch pupil puppy pure purple pursue push puzzle quality quarter queen quest quick quiet quote rabbit race radio rail rain raise rally ranch random range rapid rare rate rather ratio reach react reader ready reality realize reason recall receive recent recipe record recover reduce refer reflect reform refuse region regret regular reject relate relax release relief rely remain remark remedy remember remind remote remove render repair repeat replace reply report request rescue research reside resist resort respect respond rest result retail retain retire return reveal review reward rhythm ribbon rice rich ride ridge rifle right ring rise risk ritual river road roast robin robot rock rocket role roll roof root rope rose rough round route royal rubber rude rugby ruin rule ruler rumor rural rush rust sacred saddle safety sail salad salary salmon salt salute sample sand sandwich sandy satin sauce save scale scan scare scarf scene scent school science scope score scout scrap screen script scroll sculpture sea seal search season seat secret sector secure seed seek seem segment select self seller senate senior sense sensor sentence separate series serious serve server service session settle setup seven shadow shaft shake shall shame shape share shark sharp shave sheet shelf shell shelter shield shift shine ship shirt shock shoe shoot shop shore short shot shoulder shout shove show shower shred shrink shrug shuttle shy sibling sick side sigh sight sign signal signature silence silent silk silver similar simple simply since sing singer single sink sister site situation six size skate sketch skill skin skip skirt skull sky slab slam slant slap slash slate slave sled sleep sleeve slice slick slide slight slim sling slip slope slot slow slumber small smart smash smear smell smile smoke smooth snack snail snake snap snare sneak sneeze sniff snow soak soap soar social socket soda sofa soft soil solar solid sold sole solid solo solve some somebody somehow someone something sometime sometimes somewhat somewhere son song sonic soon soothe sore sorrow sorry sort soul sound soup sour source south space spade span spare spark sparse speak speaker spear special species specific speech speed spell spend sphere spice spider spike spill spin spine spiral spirit splash split spoil spoke sponge sponsor spoon sport spot spouse spray spread spring sprint sprout spur squad square squash squat squeeze squid stable stack stadium staff stage stain stair stake stale stalk stall stamp stance stand staple star stare stark start starve state station statue status stay steady steak steal steam steel steep steer stem step stereo stick stiff still sting stink stir stitch stock stomach stone stool stoop stop storage store storm story stove straight strain strand strange strap straw stray streak stream street strength stress stretch strict stride strike string strip stripe strive stroke stroll strong struck structure struggle stub stuck studio study stuff stumble stump stun stunt style subject submit subtle subtract suburb subway succeed success such suck sudden suffer sugar suggest suit suite sulfur sum summer summit sun sunday sunlight sunny sunrise sunset super superb supply support suppose supreme sure surface surge surgeon surprise surround survey survive suspect suspend sustain swallow swamp swap swarm sway swear sweat sweater sweep sweet swell swept swift swim swing swipe swirl switch swoon sword symbol symptom syntax syrup system table tablet tackle tactic tag tail tailor take talent talk tall tame tank tape target task taste tattoo taught tavern taxi teach teacher team teapot tear tease tech teen teeth tell temper temple tempo tempt ten tenant tend tender tennis tense tent tenth term terrace terrain terrible terror test text texture thank thanks that theater theme then theory therapy there thermal thesis thick thief thigh thin thing think third thirst thirty this thorn thorough those though thought thousand thread threat three thrill thrive throat throne through throw thumb thump thunder thus tick ticket tide tidy tie tiger tight tile tilt timber time timid tin tiny tip tire tired tissue title toast today toddler toe tofu together toil token told tolerate toll tomato tomb tomorrow ton tone tongue tonic tonight too tool tooth top topic torch torment tornado torque toss total touch tough tour tourist toward towel tower town toxic toy trace track tract trade tradition traffic tragic trail train trait tramp transfer transform transit translate trap trash travel tray tread treasure treat treaty tree trek tremble trend trial triangle tribe trick trim trio trip tripod triumph trivia troll troop trophy trouble trout truce truck true truly trumpet trunk trust truth try tube tuck tug tulip tumble tune tunnel turban turkey turn turtle tutor tuxedo tweet twelve twenty twice twig twilight twin twist type typical ugly ultimate umbrella unable uncle uncover under undergo understand undo unfair unfold unify union unique unit unite unity universe university unknown unless unlike unlock until unusual unwind up update upgrade uphold upon upper upright uproar upset urban urge urgent usage use used useful user usual usually utter vacant vacation vacuum vague valid valley value valve vampire van vanish vanity vapor variety various vary vase vast vault vector vegan vehicle veil vein velvet vendor venture venue verb verdict verge verify verse version versus vertical very vessel vest veteran via vibrant vice victim victory video view viewer vigor villa village vine vinegar violet violin virtual virtue virus visit visitor visual vital vivid vocal voice void volcano volume volunteer vote voter vow vowel voyage wager wagon waist wait waiter wake walk wall wallet walnut walrus wander want war ward warm warmth warn warp warrior wash wasp waste watch water wave wax way weak wealth weapon wear weary weather weave web wedding wedge week weekend weekly weigh weight weird welcome well west wet whale wharf what wheat wheel when where whereas whether which while whim whip whisper whistle white who whole whom whose why wide width wife wild will willing win wind window wine wing wink winner winter wipe wire wisdom wise wish wit witch with withdraw within without witness wizard wolf woman wonder wood wooden wool word work worker world worm worry worse worship worst worth would wound wrap wrath wreath wreck wrench wrestle wrist write writer wrong yard yarn yawn year yell yellow yes yesterday yet yield yoga yogurt young your yourself youth zebra zero zone zoom
`.trim();

export const DICTIONARY_WORDS: string[] = Array.from(
  new Set(RAW_WORDS.toLowerCase().split(/\s+/).filter((w) => w.length > 0))
);

export const WORD_RANK: Map<string, number> = new Map(
  DICTIONARY_WORDS.map((word, idx) => [word, idx])
);

export const BIGRAMS: Record<string, string[]> = {
  i: ["am", "have", "think", "will", "just", "was"],
  "i'm": ["going", "not", "sorry", "glad", "ready", "here"],
  you: ["are", "can", "have", "want", "know", "don't"],
  we: ["are", "can", "will", "should", "have", "need"],
  they: ["are", "have", "will", "can", "were"],
  the: ["best", "first", "next", "same", "only", "new"],
  a: ["great", "good", "little", "few", "lot", "new"],
  to: ["be", "do", "see", "make", "get", "go"],
  in: ["the", "a", "my", "this", "time", "fact"],
  on: ["the", "my", "your", "time", "track", "friday"],
  for: ["the", "you", "me", "sure", "now", "this"],
  is: ["a", "the", "it", "not", "good", "ready"],
  it: ["is", "was", "will", "looks", "sounds", "feels"],
  "it's": ["a", "not", "so", "great", "been", "good"],
  are: ["you", "we", "they", "going", "ready", "here"],
  was: ["a", "so", "just", "really", "great"],
  have: ["a", "you", "been", "to", "some", "the"],
  can: ["you", "we", "i", "be", "help", "share"],
  do: ["you", "not", "it", "that", "this"],
  thank: ["you", "god", "goodness"],
  thanks: ["for", "a", "so", "again"],
  good: ["morning", "night", "idea", "job", "luck", "evening"],
  sounds: ["good", "great", "awesome", "like", "nice"],
  see: ["you", "what", "the", "it", "if"],
  looking: ["forward", "good", "for", "at"],
  let: ["me", "us", "know"],
  "let's": ["go", "do", "meet", "try", "get", "start"],
  please: ["let", "send", "share", "check", "wait"],
  how: ["are", "is", "was", "about", "do", "much"],
  what: ["is", "are", "do", "time", "about", "a"],
  where: ["are", "is", "did", "can", "do"],
  when: ["are", "is", "you", "we", "can"],
  want: ["to", "a", "me", "some", "more"],
  going: ["to", "out", "well", "great"],
  need: ["to", "a", "more", "some", "help"],
  my: ["way", "friend", "phone", "laptop", "day", "favorite"],
  your: ["message", "time", "day", "help", "email", "name"],
  happy: ["to", "birthday", "friday", "weekend", "new"],
  sorry: ["for", "to", "about", "i"],
  hey: ["there", "how", "are", "everyone", "friend"],
  hello: ["there", "everyone", "world", "friend"],
  hi: ["there", "everyone", "how", "all"],
  check: ["out", "this", "the", "your", "it"],
  this: ["is", "morning", "week", "afternoon", "one"],
  that: ["is", "was", "sounds", "looks", "works"],
  "that's": ["great", "awesome", "a", "true", "good"],
  just: ["a", "finished", "got", "wanted", "checking", "sent"],
  no: ["problem", "worries", "way", "need"],
  love: ["this", "it", "that", "you", "the"],
  all: ["good", "set", "done", "the", "right"],
  be: ["right", "there", "sure", "happy", "back"],
  make: ["sure", "it", "a", "sense", "time"],
  feel: ["free", "good", "like", "better"],
  right: ["now", "back", "away", "here"],
};

export const DEFAULT_SHORTCUTS: TextShortcut[] = [
  { id: 's-omw', shortcut: 'omw', phrase: 'On my way!' },
  { id: 's-ty', shortcut: 'ty', phrase: 'Thank you so much!' },
  { id: 's-brb', shortcut: 'brb', phrase: 'Be right back.' },
  { id: 's-lmk', shortcut: 'lmk', phrase: 'Let me know what you think.' },
  { id: 's-gm', shortcut: 'gm', phrase: 'Good morning! Hope your day goes well.' },
  { id: 's-sig', shortcut: 'sig', phrase: 'Best regards,' },
];
