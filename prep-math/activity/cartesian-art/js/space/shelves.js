/* Which category each model of the gallery is in, and the other words it can be found by.
   A new model goes on one of these shelves. */
const svg = (body) => `<svg viewBox="0 0 24 24" aria-hidden="true">${body}</svg>`;
const BLUE = "var(--accent-secondary)", RED = "var(--accent-danger)", GOLD = "var(--accent-primary)", GREEN = "var(--accent-success)";
const petals = [0, 72, 144, 216, 288].map((a) => `<ellipse cx="12" cy="5.600" rx="3.500" ry="4.600" fill="${RED}" transform="rotate(${a} 12 11)"/>`).join("");

export const CATEGORIES = {
  flowers: { name: "Flowers and trees", icon: svg(`${petals}<circle cx="12" cy="11" r="3.200" fill="${GOLD}"/>`),
    has: ["frangipani", "flamelily", "strelitzia", "passionflower", "daffodils", "morningglory", "lotus", "hibiscus", "dahlia", "orchid", "tulips", "rose", "flower", "tree"] },
  sea: { name: "Sea life", icon: svg(`<path d="M2 12c3.400-5 7-6.600 10.600-6.600 3 0 5.200 2.200 6.600 4.600L22.600 6.400v11.200L19.200 14c-1.400 2.400-3.600 4.600-6.600 4.600C9 18.600 5.400 17 2 12z" fill="${BLUE}"/><circle cx="7.600" cy="10.600" r="1.500" fill="#fff"/><path d="M12.600 9.400c1.400 1.600 1.400 3.600 0 5.200" fill="none" stroke="#fff" stroke-width="1.700" stroke-linecap="round"/>`),
    has: ["whale", "turtle", "octopus", "seahorse", "manta", "clownfish", "jellyfish", "shell"] },
  animals: { name: "Birds and land animals", icon: svg(`<path d="M11 11C9.600 4.800 6 2.400 2 3c-.4 5 2.200 9 9 8.600z" fill="${GOLD}"/><path d="M13 11c1.400-6.200 5-8.600 9-8 .4 5-2.200 9-9 8.600z" fill="${GOLD}"/><path d="M11 12.400c-5 0-6.800 3-6 7.600 4 .6 6-2.200 6-7.600zM13 12.400c5 0 6.800 3 6 7.600-4 .6-6-2.200-6-7.600z" fill="${RED}"/><rect x="10.900" y="6" width="2.200" height="14" rx="1.100" fill="var(--ink)"/>`),
    has: ["elephant", "lion", "giraffe", "zebra", "panda", "treefrog", "crane", "flamingo", "hummingbird", "toucan", "owl", "butterfly", "peacock", "macaw", "chameleon"] },
  body: { name: "Body and cells", icon: svg(`<path d="M12 21.600C4 16 2 12.400 2 9a5.200 5.200 0 0 1 10-2 5.200 5.200 0 0 1 10 2c0 3.400-2 7-10 12.600z" fill="${RED}"/><path d="M3.600 13H8l1.800-4 2.900 7.200 2-3.200h5.700" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>`),
    has: ["heart", "eye", "tooth", "kidney", "lungs", "ear", "gut", "cell", "plant"] },
  world: { name: "Earth, space and shapes", icon: svg(`<circle cx="12" cy="12" r="7" fill="${BLUE}"/><path d="M9 6c3 .4 4.400 2 3.400 4S9 12 8 14.400C6 12 6.400 8 9 6zM14 13c2-.8 4 0 4.400 1.400-.8 2-2.200 3.400-4 4-1.200-1.800-1.600-4-.4-5.400z" fill="${GREEN}"/><path d="M4.200 16.600C1.400 18.800.6 20.600 1.600 21.400c1.800 1.400 8-2 13.400-7.400S23 3.800 21.800 2.400c-.8-1-3-.2-5.600 1.800" fill="none" stroke="${GOLD}" stroke-width="1.900" stroke-linecap="round"/>`),
    has: ["earth", "volcano", "planets", "cone", "free"] },
  things: { name: "Food, toys and things", icon: svg(`<rect x="3" y="10" width="18" height="11.500" fill="${GREEN}"/><rect x="2" y="7" width="20" height="4.400" fill="${GREEN}"/><rect x="10.200" y="7" width="3.600" height="14.500" fill="${GOLD}"/><path d="M12 7C9 7 5.600 5.800 6.400 3.400 7.200 1.200 11 2.400 12 7c1-4.600 4.800-5.800 5.600-3.600C18.400 5.800 15 7 12 7z" fill="${RED}"/>`), has: [] }, // everything else
};
export const categoryOf = (k) => Object.keys(CATEGORIES).find((c) => CATEGORIES[c].has.includes(k)) || "things";

export const OTHER_WORDS = {
  real: "father christmas", tree: "christmas fir", flower: "sun yellow", lotus: "water lily pond", hibiscus: "zobo", tulips: "windmill garden", dahlia: "garden", frangipani: "plumeria tropical", flamelily: "gloriosa climber wild nigeria", strelitzia: "strelitzia crane tropical", passionflower: "passion fruit climber", daffodils: "narcissus spring yellow bulb", morningglory: "blue climber vine",
  whale: "calf mammal ocean", turtle: "tortoise ocean reef", octopus: "squid ocean reef", seahorse: "fish ocean reef", manta: "stingray fish ocean", clownfish: "nemo reef ocean anemone", jellyfish: "ocean", shell: "snail beach ocean",
  butterfly: "insect", peacock: "bird", macaw: "bird parrot", crane: "bird nigeria national", flamingo: "bird pink pair", hummingbird: "bird nectar", toucan: "bird beak", owl: "bird night moon", chameleon: "lizard reptile", elephant: "mammal savanna africa calf", giraffe: "mammal savanna africa tall", zebra: "mammal savanna africa stripes horse", lion: "mammal savanna africa cat mane", panda: "mammal bear bamboo china", treefrog: "amphibian rainforest green",
  heart: "blood organ biology", eye: "sight organ biology", tooth: "teeth dentist biology", kidney: "urine organ biology", lungs: "breathing chest organ biology", ear: "hearing sound organ biology", gut: "stomach intestine liver food organ biology", cell: "nucleus biology", plant: "nucleus chloroplast biology",
  earth: "planet world globe", volcano: "mountain lava geography", planets: "solar system sun space", cone: "shape solid", free: "blank empty new graph",
  watch: "clock time", drum: "music", xylophone: "music", danfo: "lagos bus car", ferris: "fairground", carousel: "horse fairground", gumballs: "sweets", tops: "spinning", cupcake: "cake", fruit: "bowl apple", pineapple: "fruit", balloon: "hot air", lamp: "light glass", crystal: "light ceiling lamp", candelabra: "candles light ceiling lamp", glassgarden: "murano light ceiling lamp", parasol: "umbrella",
};
