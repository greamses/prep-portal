// The words of the Ire Spelling Bee: word|what it means|a sentence, where ~ stands for the word. British spelling.
const L = s => s.trim().split('\n').map(l => { const [w, m, s] = l.split('|'); return { w, m, s }; });
export const WORDS = [L(`
beach|sand beside the sea|We found shells on the ~.
friend|someone you like and trust|My best ~ sits next to me.
because|for the reason that|I stayed in ~ it was raining.
people|more than one person|Many ~ came to the market.
school|where you learn|We walk to ~ every morning.
kitchen|the room where food is cooked|The rice is in the ~.
orange|a round fruit, and its colour|She peeled an ~.
pencil|you write with it and can rub it out|Sharpen your ~ first.
garden|where flowers and vegetables grow|Tomatoes grow in our ~.
yellow|the colour of a ripe banana|The bus is ~.
monkey|an animal that climbs and swings|The ~ stole my banana.
doctor|someone who treats sick people|The ~ looked at my throat.
window|glass in a wall that lets in light|Open the ~, it is hot.
market|a place to buy and sell|Yams are cheap at the ~.
bridge|it carries a road over water|We crossed the river by the ~.
knee|the joint in the middle of your leg|I fell and hurt my ~.
laugh|the sound you make at a joke|His jokes make me ~.
thumb|the short thick finger|She held up her ~.
eight|the number after seven|A spider has ~ legs.
water|you drink it and wash with it|Drink more ~ when it is hot.
bottle|a narrow container for liquid|The ~ is full of milk.
purple|a mix of red and blue|The king wore a ~ robe.
rabbit|a small animal with long ears|The ~ ran into its hole.
morning|the first part of the day|Every ~ the cock crows.
farmer|someone who grows food|The ~ planted maize.
answer|what you give to a question|Raise your hand if you know the ~.
island|land with water all around it|The lighthouse stands on an ~.
money|coins and notes|Save some ~ every week.
turtle|a slow animal with a shell|The ~ swam to the beach.
honey|sweet food made by bees|Put some ~ in your tea.
ladder|you climb up it|He used a ~ to reach the mango.
winter|the coldest season|In Canada it snows in ~.
circle|a perfectly round shape|Stand in a ~ and hold hands.
butter|you spread it on bread|The ~ melted in the sun.
Friday|the day before Saturday|We play football every ~.
blanket|a warm cover for a bed|The baby sleeps under a ~.
`), L(`
beautiful|very nice to look at|The sunset was ~.
chocolate|a sweet made from cocoa|Cocoa is turned into ~.
different|not the same|My shoes are ~ from yours.
favourite|the one you like most|Jollof rice is my ~ food.
neighbour|a person who lives near you|Our ~ has two dogs.
library|a place full of books to borrow|Please be quiet in the ~.
calendar|it shows the days and months|Mark your birthday on the ~.
elephant|the largest animal on land|The ~ lifted the log.
February|the second month|There are twenty-eight days in ~.
Wednesday|the day after Tuesday|We have music every ~.
separate|apart, not together|Keep the eggs in a ~ bag.
believe|to think something is true|I ~ you.
receive|to be given something|Did you ~ my letter?
vegetable|a plant you eat, such as okra|Okra is a green ~.
scissors|you cut paper with them|Be careful with the ~.
knowledge|what you know|Reading gives you ~.
business|buying, selling and making a living|Her mother runs a ~.
surprise|something you did not expect|The party was a ~.
mountain|very high land|They climbed the ~.
language|words used by a people|Hausa is a ~.
breakfast|the first meal of the day|We had akara for ~.
dangerous|likely to hurt you|It is ~ to play on the road.
temperature|how hot or cold it is|The nurse took my ~.
hospital|where sick people are cared for|My aunt works at the ~.
umbrella|it keeps the rain off|Take an ~, it may rain.
journey|going from one place to another|The ~ to Jos took all day.
special|not ordinary|Today is a ~ day.
centre|the middle|The cake stood in the ~ of the table.
village|a small group of houses in the country|My grandmother lives in a ~.
ceiling|the top of a room|The fan hangs from the ~.
weather|sun, rain or wind|The ~ is fine today.
question|you ask it|That is a good ~.
crocodile|a big reptile with many teeth|The ~ lay still in the river.
tomorrow|the day after today|We travel ~.
enough|as much as is needed|There is ~ rice for everybody.
machine|it does work for you|The washing ~ is full.
`), L(`
necessary|needed|It is ~ to sleep well.
government|the people who run a country|The ~ built a new road.
environment|the world around us|Trees are good for the ~.
excellent|very, very good|Your handwriting is ~.
rhythm|a regular beat in music|Clap to the ~ of the drum.
experiment|a test in science|The ~ changed the colour of the water.
parliament|where laws are made|The law was debated in ~.
mischievous|naughty in a playful way|The ~ goat ate my hat.
restaurant|you pay to eat there|We ate at a ~ by the lagoon.
pronunciation|the way a word is said|Her ~ is very clear.
immediately|at once|Come home ~.
secretary|someone who keeps letters and records|The ~ typed the letter.
skeleton|all the bones of a body|There are about two hundred bones in your ~.
electricity|power for lamps and machines|The ~ went off at night.
volunteer|someone who helps without pay|She is a ~ at the clinic.
definitely|without any doubt|I will ~ be there.
neighbourhood|the area around your home|Our ~ is quiet at night.
encyclopaedia|a book with facts about everything|He looked it up in an ~.
cemetery|where the dead are buried|The old chief lies in the ~.
accommodation|a place to stay|The school found ~ for the visitors.
embarrassed|ashamed and shy|He was ~ when he forgot his words.
guarantee|a firm promise|The fan has a two-year ~.
photographer|someone who takes pictures|The ~ told us to smile.
exaggerate|to make something sound bigger than it is|Do not ~, it was a small fish.
committee|a group chosen to decide things|The ~ meets on Monday.
conscience|the feeling that tells right from wrong|Her ~ made her tell the truth.
pneumonia|an illness of the lungs|The doctor treated him for ~.
hippopotamus|a huge animal that lives in rivers|The ~ yawned in the river.
independence|being free to rule yourself|Nigeria won its ~ in 1960.
archaeologist|someone who digs up old things|The ~ found a bronze head at Ife.
bureau|an office|She changed her money at the ~.
lieutenant|an officer in the army|The ~ saluted the general.
catastrophe|a sudden, terrible event|The flood was a ~.
manoeuvre|a skilful movement|Parking the lorry was a difficult ~.
chrysanthemum|a garden flower with many petals|She wore a ~ in her hair.
onomatopoeia|a word that sounds like what it means|The word buzz is an example of ~.
`)];
// where a word comes from and what kind of word it is: a speller may ask for both
const KINDS = { n: 'Noun', v: 'Verb', a: 'Adjective', d: 'Adverb', c: 'Conjunction', m: 'Number' }, FACTS = {};
`
  n|Old English|friend bridge knee thumb water morning honey ladder winter Friday Wednesday neighbour business weather neighbourhood island answer
  n|Latin|pencil doctor market circle library calendar February temperature hospital question experiment pronunciation secretary conscience independence accommodation
  n|Greek|school machine centre elephant crocodile rhythm skeleton electricity encyclopaedia cemetery photographer pneumonia hippopotamus archaeologist catastrophe chrysanthemum onomatopoeia
  n|French|people bottle rabbit farmer money turtle blanket scissors vegetable surprise mountain language journey village government environment parliament restaurant volunteer guarantee bureau lieutenant manoeuvre
  n|Old English, from Latin|kitchen butter
  n|Old Norse|window
  n|Sanskrit, through Arabic|orange
  n|Old French, from Germanic|garden
  n|Nahuatl, through Spanish|chocolate
  n|Italian|umbrella
  n|Middle English|knowledge ceiling breakfast
  n|English, from Latin|committee
  n|Not known|beach monkey
  v|Old English|laugh believe
  v|Latin|receive exaggerate
  a|Old English|yellow enough
  a|Greek, through Latin|purple
  a|French|beautiful dangerous mischievous embarrassed
  a|Latin|different separate special necessary excellent
  a|Italian, through French|favourite
  d|Middle English|tomorrow
  d|Latin|immediately definitely
  c|English, from French|because
  m|Old English|eight
`.trim().split('\n').forEach(l => { const [k, from, L] = l.trim().split('|'); for (const w of L.split(' ')) FACTS[w] = { kind: KINDS[k], from }; });
for (const L of WORDS) for (const q of L) Object.assign(q, FACTS[q.w]);
// the finalists: who they are, how well they spell, their number, age and what they like
export const RIVALS = [['girl', 'Kemi', 'Sunbird Primary', .9, 14, 10, 'Draws every evening'], ['boy', 'Tobi', 'Mango Tree Primary', .84, 23, 11, 'Plays the talking drum'], ['girl', 'Halima', 'River Primary', .94, 7, 10, 'Reads on the school bus'], ['boy', 'Chuka', 'Hillside Primary', .86, 31, 9, 'Keeps two tortoises'], ['girl', 'Zainab', 'Crescent Primary', .88, 52, 11, 'Wants to fly aeroplanes'], ['boy', 'Ebuka', 'Lagoon View Primary', .8, 38, 9, 'Goalkeeper of his class'], ['girl', 'Timi', 'Palm Grove Primary', .87, 60, 10, 'Sings in the choir']];
export const ROUNDS = [['School round', 0, 3], ['City round', 1, 4], ['National final', 2, 99]];
// the same year always brings the words in the same order
export function order(year, r, turn = 0) { const a = [...WORDS[r]]; let s = (year * 7919 + r * 104729 + turn * 611953) % 2147483647; for (let i = a.length - 1; i > 0; i--) { s = s * 48271 % 2147483647; const j = s % (i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; }
// how a child gets a word wrong: near enough to believe
export function slip(w, k) { const T = [['ei', 'ie'], ['ie', 'ei'], ['ou', 'u'], ['cc', 'c'], ['mm', 'm'], ['ss', 's'], ['rr', 'r'], ['ph', 'f'], ['our', 'or'], ['ence', 'ance'], ['able', 'ible'], ['ea', 'ee'], ['le', 'el'], ['ch', 'sh'], ['kn', 'n'], ['ce', 'se'], ['y', 'i'], ['tt', 't'], ['er', 'ar'], ['a', 'e'], ['o', 'u']].filter(([a]) => w.includes(a)); if (T.length) { const [a, b] = T[k % Math.min(3, T.length)]; return w.replace(a, b); } return w.slice(0, -1); }
