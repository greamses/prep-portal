// A testimony precedes each decision by at least two passages. Nothing
// depends on rescuing an optional companion or reading an outside source.
// Each talk is [title, lines, question, options, result, key]. Lines are
// [speaker, words]: "you" is the hero, "her" is the sister. `key` is the
// line the decision rests on; a wrong choice quotes it back.
const accounts=[
  [
    ["The eighth bowl",[
      ["you","I counted seven prisoners, but eight suppers went through the hatch."],
      ["her","You counted well. I watched that hatch for nine nights from the drain."],
      ["you","Did the gaoler take the extra bowl for himself?"],
      ["her","The gaoler never ate. He only carried the lamp and stood beside the hatch."],
      ["you","Then who emptied the eighth bowl?"],
      ["her","When he lifted his hand, his shadow kept eating. It only fed while the lamp was lit."],
      ["you","So the eighth mouth isn’t a prisoner at all."],
      ["her","No. And locking the hatch changes nothing. The bowls always went in through the bars."]],
      "A hand and its shadow reach for the last bowl. Which act will starve the thing that fed in the cells?",
      ["Snuff out the lamp","Bind the gaoler’s hands","Lock the hatch"],"In the dark the eighth mouth disappears.",
      "When he lifted his hand, his shadow kept eating. It only fed while the lamp was lit."],
    ["The false seal",[
      ["you","I found our key in the ashes. How can it be hanging on his belt?"],
      ["her","Two keys with one shape. One of them is a lie."],
      ["you","They look the same to me. Same teeth, same ring."],
      ["her","I made ours from the chapel bell. Even a light tap made it sing."],
      ["you","And the one on his belt?"],
      ["her","The keeper casts his copies in wax. They take a thumbprint and stay warm long after the mould."],
      ["you","In the dark I won’t be able to see the difference."],
      ["her","Then don’t look. Listen."]],
      "Three keys lie in the dark. Which do you carry to the lock?",
      ["The one that rings against the chain","The one that takes a thumbprint","The one still warm from the mould"],"A sliver of bell metal fits the scar in your palm.",
      "I made ours from the chapel bell. Even a light tap made it sing."]
  ],
  [
    ["The warning",[
      ["you","The villagers say our family signed the eviction order. Is that true?"],
      ["her","It’s true. Father’s seal is on it, and mine beside it."],
      ["you","Then they have every right to hate us."],
      ["her","Read the margin before you judge. The chapel did want that land, but that isn’t why we signed."],
      ["you","There are bell times written here. Six… and seven."],
      ["her","The last cart crossed at six bells. At seven, the river swallowed the bridge."],
      ["you","So every family got out in time."],
      ["her","Every one. The carts never came back, because there was nothing left to come back to."]],
      "A villager accuses you of driving families out for their land. What evidence best explains the order?",
      ["The evacuation ended just before the flood","The land belonged to the chapel","The carts returned at seven bells"],"The witness lowers his torch. He remembers the river.",
      "The last cart crossed at six bells. At seven, the river swallowed the bridge."],
    ["The well",[
      ["you","The bell below us rang every time I spoke. Is someone alive down there?"],
      ["her","That’s what I thought too. I lowered a lamp on a rope."],
      ["you","What did you see?"],
      ["her","No rope, no clapper. Just a bronze pipe running beneath the chapel floor."],
      ["you","Then the bell rope…"],
      ["her","Hadn’t moved in years. The bucket was dry and full of dust."],
      ["you","Where does the pipe go?"],
      ["her","I couldn’t follow it. It runs under the stones toward the altar."]],
      "A child calls from the well. Where would you look for the speaker?",
      ["At the other end of the chapel pipe","Inside the bucket","On the bell rope"],"You find a speaking tube. A small hand slips you a map.",
      "No rope, no clapper. Just a bronze pipe running beneath the chapel floor."]
  ],
  [
    ["The borrowed voice",[
      ["you","I heard you call my name twice in the wood."],
      ["her","That wasn’t me. I had no voice behind that seal."],
      ["you","It sounded exactly like you. It even laughed like you."],
      ["her","Listen to the trees. They give back only the last words they heard."],
      ["you","So it can only copy what someone has already said."],
      ["her","Yes. Shouting louder just gives it more to copy."],
      ["you","The searchers before us followed the loudest voice."],
      ["her","And none of them came back."]],
      "Two voices claim to be your sister. Which test could expose the imitation?",
      ["Ask for a detail neither voice has heard today","Shout her name again","Follow the loudest reply"],"One voice tells you about the key. The other repeats your question.",
      "Listen to the trees. They give back only the last words they heard."],
    ["The bargain",[
      ["you","My name has worn away from the bark. Did you do that?"],
      ["her","No. I did something worse. I made a pact with the tree."],
      ["you","What kind of pact?"],
      ["her","I promised to take one memory each time the pact failed. Every time, a letter vanished beside my name."],
      ["you","Can the keeper give the letters back?"],
      ["her","He has never given anything back. He only takes."],
      ["you","How many letters are left?"],
      ["her","Count them while you can. When the next one falls, you’ll know."]],
      "A fresh letter flakes off the tree. What has just happened?",
      ["Another attempt failed","The keeper restored a memory","Your sister broke her promise"],"You tie a thread around your finger before the forgetting begins.",
      "I promised to take one memory each time the pact failed. Every time, a letter vanished beside my name."]
  ],
  [
    ["The watch",[
      ["you","Seven suits of armour. Why do their hearts beat together?"],
      ["her","Because they share one heart. I tested it."],
      ["you","How?"],
      ["her","I held a flame to one breastplate. All seven hearts raced. The keeper divided a single pain among them."],
      ["you","So if I strike one guard…"],
      ["her","All seven feel it. So do the captives chained to them."],
      ["you","Then we can’t fight our way up the stairs."],
      ["her","Lead them. Don’t wound them."]],
      "One guard blocks the stairs. Which choice protects the captives?",
      ["Draw it away unharmed","Strike its heart","Heat another guard’s armour"],"All seven pulses settle.",
      "I held a flame to one breastplate. All seven hearts raced. The keeper divided a single pain among them."],
    ["The thaw",[
      ["you","The fire melted every footprint except the keeper’s."],
      ["her","Because his weren’t made in snow. Look closer."],
      ["you","They shine. Like ice."],
      ["her","Glass. He laid them from the hall to the lake, then came back barefoot across the snow."],
      ["you","So the glass trail is a lie."],
      ["her","The glass trail is bait. And the fire took the first tracks too, so they tell us nothing."],
      ["you","Then the real trail is the one nobody was meant to see."],
      ["her","And it leads away from the lake."]],
      "Two trails lead out of the hall. Which could reveal where the keeper actually went after the lake?",
      ["Bare prints coming back inland","Glass prints pointing to the shore","The first tracks that melted"],"A bare heel has left a little blood beside a hidden stair.",
      "Glass. He laid them from the hall to the lake, then came back barefoot across the snow."]
  ],
  [
    ["The crown",[
      ["you","He offered me the crown once. I thought it would free them."],
      ["her","He offered it to me too. I read the rim first."],
      ["you","What does it say?"],
      ["her","The words on the rim promised only that the wearer would replace him. The promise of freedom was scratched in later."],
      ["you","Scratched in by whom?"],
      ["her","By him, with a nail. The old letters are cut deep. The new ones barely mark the gold."],
      ["you","Then which words do I believe?"],
      ["her","The deep ones. They were there before he needed you."]],
      "The keeper offers to step down. Which promise does the original inscription support?",
      ["You would take his place","The prisoners would go free","The pact would end"],"You leave the crown on the step. His smile fades.",
      "The words on the rim promised only that the wearer would replace him. The promise of freedom was scratched in later."],
    ["The price",[
      ["you","I read the last sentence under the throne. The flame can be shared."],
      ["her","Then the pact ends."],
      ["you","That’s good news, isn’t it?"],
      ["her","Not all of it. The fortress burns with every memory kept here. Even the memory of us."],
      ["you","Even the memory of you?"],
      ["her","Every summer at the river. Every name we learned together. The village would thaw, but we might pass on the road like strangers."],
      ["you","I won’t forget you."],
      ["her","The fire doesn’t ask."]],
      "If you want to recognise your sister tomorrow, which cost must you weigh before sharing the flame?",
      ["Losing the memory of her","Restoring the keeper’s crown","Freezing the village again"],"You hold her hand a little longer.",
      "Not all of it. The fortress burns with every memory kept here. Even the memory of us."]
  ]
];
const riddles=[
  ["I am born when you speak. I can answer you, but never with a new word.","An echo","A letter","A thought"],
  ["I carry the whole village across the river. My feet stay planted on both banks.","A bridge","A ferry","A road sign"],
  ["The more of me you take along this trail, the more of me you leave behind.","Footsteps","Firewood","Time"],
  ["I hang like a blade where roofs meet the sky. The warmth that made my first drop will be my undoing.","An icicle","A stalactite","A sword"],
  ["I make two of one flame. Break me and a hundred fires may appear. I give no heat.","A mirror","A torch","A hearth"]
];
export function encounter(run){
  const {gate,level,seed}=run;
  const [title,lines,prompt,options,result,key]=accounts[level][gate<5?0:1];
  if(gate===1||gate===6)return {title,lines};
  if(![3,7,9].includes(gate))return null;
  const riddle=gate===7;
  const [question,...answers]=riddle?riddles[level]:[prompt,...options];
  const shift=((seed>>>gate)+level+gate)%3;
  return {title:riddle?"The whispering stone":"A choice in the dark",question,
    choices:answers.map((_,i)=>answers[(i+shift)%3]),correct:(3-shift)%3,
    result:riddle?"The whisper dies away. A vial drops into your palm.":result,
    reason:riddle?answers[0]:key};
}
