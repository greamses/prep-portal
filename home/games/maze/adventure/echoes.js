// A testimony precedes each decision by at least two passages. Nothing
// depends on rescuing an optional companion or reading an outside source.
// Each talk is [title, lines, question, options, result, key]. Lines are
// [speaker, words], one to four sentences a turn: "you" is the hero, "her" is the sister. `key` is the
// line the decision rests on; a wrong choice quotes it back.
const accounts=[
  [
    ["The eighth bowl",[
      ["you","Seven prisoners in these cells. I counted twice! So why did eight suppers go through the hatch?"],
      ["her","You noticed too? Good. I've watched that hatch from the drain for nine nights."],
      ["you","Maybe the gaoler eats the spare bowl himself."],
      ["her","He never eats. He just stands by the hatch holding his lamp, still as a post."],
      ["you","But the eighth bowl always comes back empty. Somebody is eating it!"],
      ["her","His shadow is. It only eats while his lamp is burning."],
      ["you","Wait. His shadow? So the eighth mouth isn't a prisoner at all."],
      ["her","No. And don't bother locking the hatch. The bowls slide in through the bars anyway."]],
      "A hand and its shadow reach for the last bowl. Which act will starve the thing that fed in the cells?",
      ["Snuff out the lamp", "Bind the gaoler's hands", "Lock the hatch"],"In the dark the eighth mouth disappears.",
      "His shadow is. It only eats while his lamp is burning."],
    ["The false seal",[
      ["you","I found our key in the ashes this morning. So how is the same key hanging from the keeper's belt?"],
      ["her","Two keys, one shape. One of them is a fake."],
      ["you","They look exactly alike to me. Same teeth, same ring."],
      ["her","I made ours from the old chapel bell. Tap it, even lightly, and it rings."],
      ["you","And his?"],
      ["her","He makes his copies out of wax. Press your thumb on one and it keeps the print. They stay warm for hours, too."],
      ["you","It's pitch dark by the lock. I won't be able to see which is which!"],
      ["her","Then don't look. Listen."]],
      "Three keys lie in the dark. Which do you carry to the lock?",
      ["The one that rings against the chain", "The one that takes a thumbprint", "The one still warm from the mould"],"A sliver of bell metal fits the scar in your palm.",
      "I made ours from the old chapel bell. Tap it, even lightly, and it rings."]
  ],
  [
    ["The warning",[
      ["you","The villagers say our family signed the order that drove them out of their homes. Is that true?"],
      ["her","Yes. Father's seal is on it. Mine is right next to it."],
      ["you","Then they have every reason to hate us."],
      ["her","Wait. Read the margin before you decide. The chapel did want that land. But that's not why we signed."],
      ["you","There are bell times scribbled here. Six bells... and seven."],
      ["her","The last cart crossed the bridge at six bells. At seven, the river swept the bridge away."],
      ["you","So every family got out in time!"],
      ["her","Every single one. The carts never went back, because there was nothing left to go back to."]],
      "A villager accuses you of driving families out for their land. What evidence best explains the order?",
      ["The evacuation ended just before the flood", "The land belonged to the chapel", "The carts returned at seven bells"],"The witness lowers his torch. He remembers the river.",
      "The last cart crossed the bridge at six bells. At seven, the river swept the bridge away."],
    ["The well",[
      ["you","Every time I spoke, a bell under the well answered me. Is someone alive down there?"],
      ["her","I wondered the same thing. So I lowered a lamp on a rope and looked."],
      ["you","And? What did you see?"],
      ["her","No rope. No clapper. Just a bronze pipe running under the chapel floor."],
      ["you","So nobody down there was ringing it?"],
      ["her","Nobody. The bell rope hasn't moved in years, and the bucket is dry and full of dust."],
      ["you","Then where does the pipe lead?"],
      ["her","I couldn't follow it far. It runs under the stones, toward the altar."]],
      "A child calls from the well. Where would you look for the speaker?",
      ["At the other end of the chapel pipe", "Inside the bucket", "On the bell rope"],"You find a speaking tube. A small hand slips you a map.",
      "No rope. No clapper. Just a bronze pipe running under the chapel floor."]
  ],
  [
    ["The borrowed voice",[
      ["you","You called my name twice in the wood. Why didn't you wait for me?"],
      ["her","That wasn't me! I couldn't make a sound behind that seal."],
      ["you","But it sounded just like you. It even laughed like you."],
      ["her","Listen to the trees. They can only repeat the last words they heard."],
      ["you","So the voice can't say anything new. It just copies."],
      ["her","Exactly. And if you shout louder, you only give it more to copy."],
      ["you","The searchers who came before us followed the loudest voice."],
      ["her","And not one of them came back."]],
      "Two voices claim to be your sister. Which test could expose the imitation?",
      ["Ask for a detail neither voice has heard today", "Shout her name again", "Follow the loudest reply"],"One voice tells you about the key. The other repeats your question.",
      "Listen to the trees. They can only repeat the last words they heard."],
    ["The bargain",[
      ["you","My name is wearing off the bark, one letter at a time. Did you do this?"],
      ["her","No. I did something worse. I made a deal with the tree."],
      ["you","What kind of deal?"],
      ["her","Every time the pact failed, I had to give up one memory. And every time, a letter fell off beside my name."],
      ["you","Can the keeper give the letters back?"],
      ["her","He has never given anything back. Not once. He only takes."],
      ["you","How many letters are left?"],
      ["her","Count them while you still can. When the next one falls, you'll know why."]],
      "A fresh letter flakes off the tree. What has just happened?",
      ["Another attempt failed", "The keeper restored a memory", "Your sister broke her promise"],"You tie a thread around your finger before the forgetting begins.",
      "Every time the pact failed, I had to give up one memory. And every time, a letter fell off beside my name."]
  ],
  [
    ["The watch",[
      ["you","Seven suits of armour, and all their hearts beat at the same moment. How?"],
      ["her","Because they share one heart. I tested it."],
      ["you","You tested it? How?"],
      ["her","I held a flame to one breastplate, and all seven hearts raced. The keeper split one pain between all of them."],
      ["you","So if I hit one guard..."],
      ["her","All seven feel it. And so do the prisoners chained to them!"],
      ["you","Then we can't fight our way up those stairs."],
      ["her","Lead them away. Don't hurt them."]],
      "One guard blocks the stairs. Which choice protects the captives?",
      ["Draw it away unharmed", "Strike its heart", "Heat another guard's armour"],"All seven pulses settle.",
      "I held a flame to one breastplate, and all seven hearts raced. The keeper split one pain between all of them."],
    ["The thaw",[
      ["you","The fire melted every footprint in the snow. Except the keeper's."],
      ["her","That's because his weren't made in snow. Look closer."],
      ["you","They're shining. Like ice!"],
      ["her","Glass. He laid glass footprints from the hall to the lake, then walked back barefoot across the snow."],
      ["you","So the glass trail is a trick."],
      ["her","It's bait. And the fire melted the first tracks, so they can't tell us anything."],
      ["you","Then the real trail is the one we were never meant to find."],
      ["her","Yes. And it leads away from the lake."]],
      "Two trails lead out of the hall. Which could reveal where the keeper actually went after the lake?",
      ["Bare prints coming back inland", "Glass prints pointing to the shore", "The first tracks that melted"],"A bare heel has left a little blood beside a hidden stair.",
      "Glass. He laid glass footprints from the hall to the lake, then walked back barefoot across the snow."]
  ],
  [
    ["The crown",[
      ["you","He offered me the crown once. I thought wearing it would set everyone free."],
      ["her","He offered it to me too. But I read the rim first."],
      ["you","What does it say?"],
      ["her","The old words on the rim only promise that whoever wears it takes his place. The part about freedom was scratched in later."],
      ["you","Scratched in? By who?"],
      ["her","By him, with a nail. The old letters are cut deep. The new ones barely mark the gold."],
      ["you","So which words do I believe?"],
      ["her","The deep ones. They were there long before he needed you."]],
      "The keeper offers to step down. Which promise does the original inscription support?",
      ["You would take his place", "The prisoners would go free", "The pact would end"],"You leave the crown on the step. His smile fades.",
      "The old words on the rim only promise that whoever wears it takes his place. The part about freedom was scratched in later."],
    ["The price",[
      ["you","I read the last line under the throne. The flame can be shared!"],
      ["her","Then the pact ends."],
      ["you","That's good news, isn't it?"],
      ["her","Not all of it. Sharing the flame burns every memory kept in this fortress. Even our memories of each other."],
      ["you","Even my memories of you?"],
      ["her","Every summer at the river. Every name we learned together. The village would thaw, but we might pass each other on the road like strangers."],
      ["you","No. I won't forget you. I promise!"],
      ["her","The fire doesn't listen to promises."]],
      "If you want to recognise your sister tomorrow, which cost must you weigh before sharing the flame?",
      ["Losing the memory of her", "Restoring the keeper's crown", "Freezing the village again"],"You hold her hand a little longer.",
      "Not all of it. Sharing the flame burns every memory kept in this fortress. Even our memories of each other."]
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
