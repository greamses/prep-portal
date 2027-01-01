/* =========================================
   NAV CONFIG – PURE DATA
   -----------------------------------------
   A few plain words along the top. Each opens the mega panel: a column per
   group, names only. A row with more behind it opens a FLYOUT beside it (on a
   phone it unfolds in place). Names are what a person would say out loud, and
   there are no descriptions: the menu is for finding, not reading.

   `SCENES` are the section drawings the home
   page stands in for cards that have no picture of their own.
   ========================================= */

import { NAV_ICONS as I } from "/utils/components/nav-icons.js";

export const SCENES = {
  exams: `
    <svg viewBox="0 0 600 320" xmlns="http://www.w3.org/2000/svg" fill="none">
      <ellipse cx="300" cy="291" rx="180" ry="15" fill="var(--ink)" opacity="0.06"/>
      <!-- tilted back card -->
      <rect x="214" y="64" width="176" height="196" rx="20" fill="var(--accent-secondary)" opacity="0.3" transform="rotate(7 300 162)"/>
      <!-- exam paper with a coloured header -->
      <rect x="206" y="52" width="188" height="200" rx="20" fill="#fff"/>
      <path d="M206 72a20 20 0 0 1 20-20h148a20 20 0 0 1 20 20v20H206z" fill="var(--accent-secondary)"/>
      <rect x="230" y="116" width="120" height="12" rx="6" fill="var(--text-tertiary)" opacity="0.5"/>
      <rect x="230" y="144" width="140" height="12" rx="6" fill="var(--text-tertiary)" opacity="0.4"/>
      <rect x="230" y="172" width="100" height="12" rx="6" fill="var(--text-tertiary)" opacity="0.4"/>
      <!-- check badge -->
      <circle cx="356" cy="206" r="32" fill="var(--accent-success)"/>
      <path d="M343 206l9 9 17-19" stroke="#fff" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/>
      <!-- gold star medal -->
      <path d="M150 108l11 22 24 3.5-17.5 17 4 24L150 201l-21.5 11.5 4-24-17.5-17 24-3.5z" fill="var(--accent-primary)"/>
      <circle cx="150" cy="133" r="9" fill="#fff" opacity="0.9"/>
      <!-- pencil -->
      <g transform="rotate(40 120 232)">
        <rect x="60" y="223" width="118" height="18" rx="9" fill="var(--accent-warning)"/>
        <rect x="60" y="223" width="24" height="18" rx="9" fill="var(--accent-danger)"/>
        <path d="M178 223l22 9-22 9z" fill="#fff"/>
        <path d="M193 229.5l7 2.5-7 2.5z" fill="var(--ink)"/>
      </g>
    </svg>`,
  reading: `
    <svg viewBox="0 0 600 320" xmlns="http://www.w3.org/2000/svg" fill="none">
      <ellipse cx="300" cy="292" rx="195" ry="15" fill="var(--ink)" opacity="0.06"/>
      <!-- page -->
      <rect x="120" y="86" width="360" height="168" rx="22" fill="#fff"/>
      <rect x="294" y="86" width="12" height="168" fill="var(--accent-secondary)" opacity="0.22"/>
      <!-- left column of text -->
      <rect x="150" y="116" width="110" height="12" rx="6" fill="var(--accent-secondary)" opacity="0.7"/>
      <rect x="150" y="144" width="120" height="10" rx="5" fill="var(--text-tertiary)" opacity="0.4"/>
      <rect x="150" y="166" width="104" height="10" rx="5" fill="var(--text-tertiary)" opacity="0.4"/>
      <rect x="150" y="188" width="118" height="10" rx="5" fill="var(--text-tertiary)" opacity="0.4"/>
      <!-- right column: a little framed picture -->
      <rect x="330" y="116" width="120" height="74" rx="14" fill="var(--accent-primary)" opacity="0.5"/>
      <circle cx="352" cy="150" r="11" fill="#fff" opacity="0.75"/>
      <path d="M330 190v-12l20-18 16 13 14-11 12 10v18z" fill="var(--accent-success)" opacity="0.6"/>
      <rect x="330" y="202" width="118" height="10" rx="5" fill="var(--text-tertiary)" opacity="0.4"/>
      <!-- chat bubble -->
      <g>
        <rect x="372" y="40" width="128" height="64" rx="20" fill="var(--accent-danger)"/>
        <path d="M404 102v24l24-24z" fill="var(--accent-danger)"/>
        <circle cx="408" cy="72" r="6" fill="#fff"/>
        <circle cx="436" cy="72" r="6" fill="#fff"/>
        <circle cx="464" cy="72" r="6" fill="#fff"/>
      </g>
    </svg>`,
  play: `
    <svg viewBox="0 0 600 320" xmlns="http://www.w3.org/2000/svg" fill="none">
      <ellipse cx="300" cy="286" rx="175" ry="16" fill="var(--ink)" opacity="0.06"/>
      <g transform="rotate(-8 300 172)">
        <!-- gamepad body -->
        <path d="M196 120h208a56 56 0 0 1 55 45l9 46a30 30 0 0 1-55 21l-15-22H202l-15 22a30 30 0 0 1-55-21l9-46a56 56 0 0 1 55-45z" fill="var(--accent-secondary)"/>
        <!-- d-pad -->
        <rect x="214" y="168" width="56" height="18" rx="9" fill="#fff"/>
        <rect x="233" y="149" width="18" height="56" rx="9" fill="#fff"/>
        <!-- action buttons -->
        <circle cx="362" cy="158" r="15" fill="var(--accent-danger)"/>
        <circle cx="398" cy="186" r="15" fill="var(--accent-primary)"/>
        <circle cx="326" cy="186" r="15" fill="#fff"/>
      </g>
      <!-- sparkles -->
      <path d="M120 70l6 14 14 6-14 6-6 14-6-14-14-6 14-6z" fill="var(--accent-primary)"/>
      <path d="M474 58l5 11 11 5-11 5-5 11-5-11-11-5 11-5z" fill="var(--accent-warning)"/>
    </svg>`,
};

const NAV_CONFIG = [
  {
    text: "Tutoring", icon: I.star, image: SCENES.exams,
    children: [
      {
        text: "Tutors", icon: I.star,
        children: [
          { text: "Book a tutor", href: "/subscribe.html#tutor" },
          { text: "Plans", href: "/subscribe.html#plans" },
        ],
      },
      {
        text: "Exams", icon: I.exams,
        children: [
          { text: "Nigerian", href: "/exam-archive/national/exams/" },
          { text: "International", href: "/exam-archive/national/exams/?cat=international" },
          { text: "Mixed", href: "/exam-archive/national/exams/?cat=practice" },
          { text: "Theory", href: "/theory-page/" },
        ],
      },
      {
        text: "Practice", icon: I.tools,
        children: [
          { text: "Drills", href: "/exam-archive/national/drills/" },
          { text: "Quick sums", href: "/prep-math/mental-math/" },
          { text: "Flashcards", href: "/flashcards/library.html" },
        ],
      },
      {
        text: "Teachers", icon: I.international,
        children: [
          { text: "Test maker", href: "/prep-math/activity/exam-maker/" },
        ],
      },
    ],
  },
  {
    text: "Learn", icon: I.math,
    children: [
      {
        text: "Maths", icon: I.shapes,
        children: [
          {
            text: "Algebra",
            children: [
              { text: "Equations", href: "/prep-math/activity/algebra-moves/" },
              { text: "Graphs", href: "/prep-math/activity/cartesian-art/" },
            ],
          },
          { text: "Blocks", href: "/prep-math/activity/base-blocks/" },
          { text: "Fractions", href: "/prep-math/activity/equivalent-fractions/" },
          { text: "Shapes", href: "/prep-math/activity/polygon-angles/" },
        ],
      },
      {
        text: "Science", icon: I.science,
        children: [
          { text: "3D models", href: "/prep-math/activity/cartesian-art/?model=heart" },
          { text: "Experiments", href: "/virtual-lab/chemistry-2d/" },
          { text: "Heart", href: "/virtual-lab/biology/heart/" },
          { text: "Anatomy Atlas", href: "/virtual-lab/anatomy/" },
          { text: "MotorLab", href: "/virtual-lab/motorlab/" },
          { text: "Light", href: "/engineering/light/" },
        ],
      },
      {
        text: "Build", icon: I.tools,
        children: [
          { text: "Circuits", href: "/engineering/circuit-bench/" },
          {
            text: "Machines",
            children: [
              { text: "Maker Workshop", href: "/engineering/maker/" },
              { text: "Gears", href: "/engineering/gears/" },
              { text: "Levers", href: "/engineering/levers/" },
              { text: "Pulleys", href: "/engineering/pulleys/" },
            ],
          },
        ],
      },
      {
        text: "Create", icon: I.editorial,
        children: [
          { text: "Essay check", href: "/writing/" },
          { text: "Sentences", href: "/writing/blocks/" },
          { text: "Game maker", href: "/code/studio/" },
        ],
      },
    ],
  },
  {
    text: "Workbooks", icon: I.editorial,
    children: [
      {
        text: "Maths", icon: I.workbooks,
        children: [
          { text: "Numbers", href: "/prep-math/activity/maths-workbook/" },
          { text: "Algebra", href: "/prep-math/activity/algebra-workbook/" },
          { text: "Geometry", href: "/prep-math/activity/geometry-workbook/" },
          { text: "Statistics", href: "/prep-math/activity/statistics-workbook/" },
          {
            text: "Competitions",
            children: [
              { text: "Mental maths", href: "/prep-math/activity/vedic-maths-workbook/" },
              { text: "Word problems", href: "/prep-math/activity/word-problems-workbook/" },
            ],
          },
        ],
      },
      {
        text: "English", icon: I.workbooks,
        children: [
          { text: "Grammar", href: "/english/activity/grammar-workbook/" },
          { text: "Comprehension", href: "/english/activity/comprehension-workbook/" },
          { text: "Writing", href: "/english/activity/writing-workbook/" },
          { text: "Vocabulary", href: "/english/activity/vocabulary-workbook/" },
          { text: "Spelling", href: "/english/activity/spelling-workbook/" },
        ],
      },
      { text: "Coding", icon: I.tools, href: "/prep-math/activity/js-workbook/" },
    ],
  },
  {
    text: "Play", icon: I.games, image: SCENES.play,
    children: [
      {
        text: "Races", icon: I.games,
        children: [
          { text: "Drills", href: "/exam-archive/national/drills/" },
          { text: "Puzzles", href: "/exam-archive/national/puzzles/" },
          { text: "Word guess", href: "/exam-archive/national/vocab/" },
          { text: "Proofread", href: "/exam-archive/national/grammar/" },
          { text: "Planner", href: "/exam-archive/national/planner/" },
        ],
      },
      {
        text: "Maths fun", icon: I.shapes,
        children: [
          { text: "Toy shop", href: "/prep-math/activity/toy-shop/" },
          { text: "Card tricks", href: "/prep-math/activity/card-tricks/" },
          { text: "Fruit sums", href: "/prep-math/activity/fruit-sums/" },
          { text: "Number match", href: "/prep-math/activity/number-match/" },
        ],
      },
      {
        text: "Arcade", icon: I.games,
        children: [
          { text: "Flat games", href: "/home/games/?type=2d" },
          { text: "3D worlds", href: "/home/games/?type=3d", badge: "Premium" },
        ],
      },
    ],
  },
  {
    text: "Watch & Read", icon: I.blogs, image: SCENES.reading,
    children: [
      {
        text: "Maths", icon: I.math,
        children: [
          { text: "Maths videos", href: "/media/videos/" },
          {
            text: "By topic",
            children: [
              { text: "Ratio", href: "/media/videos/?t=ratio" },
              { text: "Percentages", href: "/media/videos/?t=percent" },
              { text: "Averages", href: "/media/videos/?t=averages" },
              { text: "Sequences", href: "/media/videos/?t=patterns" },
              { text: "Algebra", href: "/media/videos/?t=algebra" },
            ],
          },
        ],
      },
      {
        text: "Science", icon: I.science,
        children: [
          { text: "Animals", href: "/blogs/?s=animal" },
          { text: "Plants", href: "/blogs/?s=plants" },
          { text: "Your body", href: "/blogs/?s=humanbody" },
        ],
      },
      {
        text: "How it works", icon: I.tools,
        children: [
          { text: "Inventions", href: "/blogs/?s=engineering&f=inventions" },
          { text: "Inside things", href: "/blogs/?s=engineering&f=howitworks" },
          { text: "Big builds", href: "/blogs/?s=engineering&f=amazing" },
          { text: "Machines", href: "/blogs/?s=engineering&f=machines" },
        ],
      },
    ],
  },
  // being tested: only the admin sees it (feature "street" in utils/features.js)
  { text: "Tamarind Close", icon: I.games, href: "/street/", adminOnly: true },
];

export default NAV_CONFIG;
