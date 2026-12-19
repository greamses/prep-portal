// A testimony precedes each decision by at least two passages. Nothing
// depends on rescuing an optional companion or reading an outside source.
const accounts=[
  [
    ["The eighth bowl","I counted seven prisoners, but eight suppers went through the hatch.","The gaoler never ate. When he lifted his hand, his shadow kept eating.",
      "A hand and its shadow reach for the last bowl. Which act will starve the thing that fed in the cells?",
      ["Snuff out the lamp","Bind the gaoler’s hands","Lock the hatch"],"In the dark the eighth mouth disappears."],
    ["The false seal","I found our key in the ashes. How can it be hanging on his belt?",
      "I made ours from the chapel bell. Even a light tap made it sing. The keeper casts his copies in wax.",
      "Three keys lie in the dark. Which do you carry to the lock?",
      ["The one that rings against the chain","The one that takes a thumbprint","The one still warm from the mould"],"A sliver of bell metal fits the scar in your palm."]
  ],
  [
    ["The warning","Your signature is on the eviction order. Were they afraid of you?",
      "Read the margin. The last cart crossed at six bells. At seven, the river swallowed the bridge.",
      "A villager accuses you of driving families out for their land. What evidence best explains the order?",
      ["The evacuation ended just before the flood","The land belonged to the chapel","The carts returned at seven bells"],"The witness lowers his torch. He remembers the river."],
    ["The well","The bell below us rang every time I spoke. Is someone alive down there?",
      "I lowered a lamp. No rope, no clapper. Just a bronze pipe running beneath the chapel floor.",
      "A child calls from the well. Where would you look for the speaker?",
      ["At the other end of the chapel pipe","Inside the bucket","On the bell rope"],"You find a speaking tube. A small hand slips you a map."]
  ],
  [
    ["The borrowed voice","I heard you call my name twice in the wood.",
      "I had no voice behind that seal. Listen to the trees. They give back only the last words they heard.",
      "Two voices claim to be your sister. Which test could expose the imitation?",
      ["Ask for a detail neither voice has heard today","Shout her name again","Follow the loudest reply"],"One voice tells you about the key. The other repeats your question."],
    ["The bargain","My name has worn away from the bark. Did you do that?",
      "I promised to take one memory each time the pact failed. Every time, a letter vanished beside my name.",
      "A fresh letter flakes off the tree. What has just happened?",
      ["Another attempt failed","The keeper restored a memory","Your sister broke her promise"],"You tie a thread around your finger before the forgetting begins."]
  ],
  [
    ["The watch","Seven suits of armour. Why do their hearts beat together?",
      "I held a flame to one breastplate. All seven hearts raced. The keeper divided a single pain among them.",
      "One guard blocks the stairs. Which choice protects the captives?",
      ["Draw it away unharmed","Strike its heart","Heat another guard’s armour"],"All seven pulses settle."],
    ["The thaw","The fire melted every footprint except the keeper’s.",
      "His were cast in glass. He laid them from the hall to the lake, then came back barefoot across the snow.",
      "Two trails lead out of the hall. Which could reveal where the keeper actually went after the lake?",
      ["Bare prints coming back inland","Glass prints pointing to the shore","The first tracks that melted"],"A bare heel has left a little blood beside a hidden stair."]
  ],
  [
    ["The crown","He offered me the crown once. I thought it would free them.",
      "The words on the rim promised only that the wearer would replace him. The promise of freedom was scratched in later.",
      "The keeper offers to step down. Which promise does the original inscription support?",
      ["You would take his place","The prisoners would go free","The pact would end"],"You leave the crown on the step. His smile fades."],
    ["The price","I read the last sentence under the throne. The flame can be shared.",
      "Then the pact ends. But the fortress burns with every memory kept here. Even the memory of us.",
      "If you want to recognise your sister tomorrow, which cost must you weigh before sharing the flame?",
      ["Losing the memory of her","Restoring the keeper’s crown","Freezing the village again"],"You hold her hand a little longer."]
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
  const [title,you,sister,prompt,options,result]=accounts[level][gate<5?0:1];
  if(gate===1||gate===6)return {title,you,sister};
  if(![3,7,9].includes(gate))return null;
  const riddle=gate===7;
  const [question,...answers]=riddle?riddles[level]:[prompt,...options];
  const shift=((seed>>>gate)+level+gate)%3;
  return {title:riddle?"The whispering stone":"A choice in the dark",question,
    choices:answers.map((_,i)=>answers[(i+shift)%3]),correct:(3-shift)%3,
    result:riddle?"The whisper dies away. A vial drops into your palm.":result,
    reason:riddle?answers[0]:sister};
}
