/* =========================================
   NAV CONFIG – PURE DATA
   -----------------------------------------
   Icons reference the shared custom icon set in `nav-icons.js` (sticker
   style). To swap an icon, change the `I.<name>` reference here; to change
   how an icon is drawn, edit `nav-icons.js`. The big right-hand `image`
   illustrations are per-section "scenes" drawn entirely from theme tokens,
   so they re-tint automatically with the active (light/dark) theme.
   ========================================= */

import { NAV_ICONS as I } from "/utils/components/nav-icons.js";

const NAV_CONFIG = [
  /* =========================
      EXAMS
  ========================= */
  {
    text: "Exams",
    icon: I.exams,

    image: `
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

    description: "Ace every test",

    children: [
      {
        text: "Digital Quizzes",
        icon: I.national,
        description: "Timed tests on screen, marked as you go",
        children: [
          { text: "Nigerian exams", href: "/exam-archive/national/exams/", description: "Common Entrance, UTME, WASSCE and Post-UTME" },
          { text: "International exams", href: "/exam-archive/national/exams/?cat=international", description: "SAT, IGCSE and A Level" },
          { text: "Practice questions", href: "/exam-archive/national/exams/?cat=practice", description: "All subjects, mixed difficulty" },
        ],
      },
      {
        text: "Paper Test",
        icon: I.international,
        description: "Set a test to print and sit on paper",
        children: [
          { text: "Paper Test Builder", href: "/prep-math/activity/exam-maker/", description: "Multiple choice, short answer and theory, with your school header — pick questions from the question bank" },
        ],
      },
      {
        text: "Practice",
        icon: I.tools,
        description: "Quick skills and races",
        children: [
          { text: "Math Tricks", href: "/prep-math/mental-math/", description: "Quick calculation tips" },
          { text: "Drills", href: "/exam-archive/national/drills/", description: "Timed maths, algebra, geometry and word races — multiplayer or 1v1, bots fill empty seats" },
          { text: "Puzzles", href: "/exam-archive/national/puzzles/", description: "Timed Sudoku, Slider & Jigsaw races — multiplayer or 1v1, bots fill empty seats" },
        ],
      },
    ],
  },

  /* =========================
      MEDIA (was Blogs): PrepBot's videos, then the reading
  ========================= */
  {
    text: "Media",
    icon: I.blogs,

    image: `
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

    description: "Videos and stories to learn from",

    children: [
      {
        text: "PrepBot Videos",
        icon: I.math,
        description: "Lessons drawn step by step",
        children: [
          { text: "All videos", href: "/media/videos/", description: "Every PrepBot lesson in one place" },
          { text: "Ratio", href: "/media/videos/?t=ratio", description: "Boxes, sharing, compound ratio" },
          { text: "Percentages", href: "/media/videos/?t=percent", description: "Keywords, increase and decrease" },
          { text: "Averages", href: "/media/videos/?t=averages", description: "Mean, median, mode and range" },
          { text: "Sequences", href: "/media/videos/?t=patterns", description: "Rules, nth term, series" },
          { text: "Algebra", href: "/media/videos/?t=algebra", description: "Derivations, step by step" },
        ],
      },
      {
        text: "Science",
        icon: I.science,
        description: "Science made fun",
        children: [
          { text: "Amazing Animals", href: "/blogs/?s=animal", description: "Creatures that will surprise you" },
          { text: "Green Wonders", href: "/blogs/?s=plants", description: "Plants with secret superpowers" },
          { text: "Your Amazing Body", href: "/blogs/?s=humanbody", description: "What is going on inside you" },
        ],
      },
      {
        text: "Engineering",
        icon: I.science,
        description: "Inventions and how things work",
        children: [
          { text: "Inventions", href: "/blogs/?s=engineering&f=inventions", description: "Who made it, and how" },
          { text: "How It Works", href: "/blogs/?s=engineering&f=howitworks", description: "Open up everyday things" },
          { text: "Amazing Builds", href: "/blogs/?s=engineering&f=amazing", description: "Dams, towers and bridges" },
          { text: "Cool Machines", href: "/blogs/?s=engineering&f=machines", description: "Robots, rockets and racers" },
        ],
      },
    ],
  },

  /* =========================
      ACTIVITIES
  ========================= */
  {
    text: "Activities",
    icon: I.activities,

    image: `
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

    description: "Play, learn, grow",

    children: [
      {
        text: "Prep-Math Games",
        icon: I.games,
        description: "Math practice games",
        children: [
          { text: "2D Games", href: "/home/games/?type=2d", description: "Board games, puzzles and arcade practice" },
          { text: "3D Games", href: "/home/games/?type=3d", description: "Immersive 3D simulations", badge: "Premium" },
        ],
      },
      {
        text: "Prep-Math Activities",
        icon: I.shapes,
        description: "Hands-on math practice",
        children: [
          { text: "Algebra Moves", href: "/prep-math/activity/algebra-moves/", description: "Name the move, watch the equation rearrange" },
          { text: "Equivalent Fractions", href: "/prep-math/activity/equivalent-fractions/", description: "Visualize fraction equivalence" },
          /* The four geometry studios are one link with a tab bar across the
             top of each page (utils/components/geometry-tabs.js), rather than
             four sibling entries the reader has to tell apart. */
          { text: "Geometry", href: "/prep-math/activity/polygon-angles/", description: "Angles, transversals, Pythagoras and surface area" },
          { text: "Number Match", href: "/prep-math/activity/number-match/", description: "Match words, tallies and blocks to the number" },
          { text: "Fruit Sums", href: "/prep-math/activity/fruit-sums/", description: "Picture equations: find what each fruit is worth" },
          { text: "Toy Shop", href: "/prep-math/activity/toy-shop/", description: "Buy toys and work out the bill, the tax and the change" },
          { text: "Card Tricks", href: "/prep-math/activity/card-tricks/", description: "A real pack, and six tricks that are sums" },
        ],
      },
      /* Science to explore hands-on: the 3D models in the virtual lab. */
      {
        text: "Science Activities",
        icon: I.science,
        description: "Explore science in 3D",
        children: [
          { text: "The Human Heart", href: "/virtual-lab/biology/heart/", description: "A beating 3D heart: turn it, take it apart, cut it open" },
        ],
      },
      /* Build-it-yourself benches. */
      {
        text: "Engineering",
        icon: I.tools,
        description: "Build it and test it",
        children: [
          { text: "Circuit Bench", href: "/engineering/circuit-bench/", description: "A 3D breadboard: wire it up and light an LED" },
          { text: "Gear Bench", href: "/engineering/gears/", description: "Machines: gears on a pegboard with a motor" },
          { text: "Lever Lab", href: "/engineering/levers/", description: "Machines: balance weights and lift loads" },
          { text: "Pulley Lab", href: "/engineering/pulleys/", description: "Machines: thread a rope and haul a load" },
        ],
      },
      /* The workbooks are books now: they are on the Editorials shelf (below). */
      {
        text: "Learning Tools",
        icon: I.tools,
        description: "Smart study helpers",
        children: [
          /* The workbenches: open-ended things to think with rather than an
             exercise to work through, which is why they sit with the tools and
             not with the activities. */
          { text: "PrepBoard", href: "/prepbot-board/", description: "Ask anything: PrepBot explains it, drawing on a whiteboard" },
          { text: "Manipulatives", href: "/prep-math/activity/base-blocks/", description: "Blocks, abacuses, algebra tiles and charts" },
          { text: "Cartesian Art", href: "/prep-math/activity/cartesian-art/", description: "Plot points to draw, then paint" },
          { text: "Sentence Studio", href: "/writing/blocks/", description: "Build writing out of blocks: sentences, paragraphs, whole compositions" },
          { text: "Game Studio", href: "/code/studio/", description: "Build a web page and a game out of blocks: HTML, CSS, JavaScript, Phaser" },
          { text: "Writing Evaluator", href: "/writing/", description: "Grade essays with red pen feedback" },
          { text: "Theory Practice", href: "/theory-page/", description: "AI-marked theory & essay questions" },
          { text: "AI Flashcards", href: "/flashcards/library.html", description: "Remember everything fast" },
        ],
      },
    ],
  },

  /* =========================
      EDITORIALS
      The site's books. The WORKBOOKS are for everyone and are what the nav
      shows: the maths ones and the science ones, each a link to its own
      page, and OUR WORKSHOP where all of them stand. They are not a shelf of
      PDFs and the name should not suggest one: a workbook here writes its own
      exercises and marks them. The books that are not workbooks — the magazine
      issues and the yearbooks — are still for the designated admin alone: they
      are not in the nav, and the workshop page keeps their shelves shut for
      anyone else (editorials/index.html).
  ========================= */
  {
    text: "Workbooks",
    icon: I.editorial,
    description: "Workbooks to print, or to do on screen",
    children: [
      {
        text: "Math Workbooks",
        icon: I.workbooks,
        description: "Print them, or do them on screen",
        children: [
          { text: "Maths Workbook", href: "/prep-math/activity/maths-workbook/", description: "Place value, sums, division, fractions, time, multiplying, prime factors, bar models, number bases" },
          { text: "Geometry Workbook", href: "/prep-math/activity/geometry-workbook/", description: "Angles, polygons, Pythagoras, circles, solids, area" },
          { text: "Algebra Workbook", href: "/prep-math/activity/algebra-workbook/", description: "From the bar model to quadratics, simultaneous equations, matrices, vectors and logic" },
          { text: "Statistics Workbook", href: "/prep-math/activity/statistics-workbook/", description: "Pictograms, bar charts, line graphs, pie charts, scatter graphs" },
          { text: "Mental Maths Workbook", href: "/prep-math/activity/vedic-maths-workbook/", description: "Mental-maths tricks: skill development with steps, or timed drills — complements, doubles, squares, roots, Trachtenberg" },
          { text: "Competition Word Problems", href: "/prep-math/activity/word-problems-workbook/", description: "Word problems for competitive exams: ages, mixtures, HCF and LCM, ratio, work, systems, series, counting, probability, percentages" },
        ],
      },
      {
        text: "English Workbooks",
        icon: I.workbooks,
        description: "Grammar, comprehension, writing, vocabulary and spelling",
        children: [
          { text: "Grammar Workbook", href: "/english/activity/grammar-workbook/", description: "The job a word is doing in the sentence it is in — noun, verb, adjective, adverb and the rest" },
          { text: "Comprehension Workbook", href: "/english/activity/comprehension-workbook/", description: "Short numbered passages, with every answer naming the line it came from" },
          { text: "Writing Workbook", href: "/english/activity/writing-workbook/", description: "Building one sentence on purpose: word order, capitals and stops" },
          { text: "Vocabulary Workbook", href: "/english/activity/vocabulary-workbook/", description: "Opposites made with a prefix: un-, dis-, im-, il-, ir-, in-, mis- and non-" },
          { text: "Spelling Workbook", href: "/english/activity/spelling-workbook/", description: "Adding -ing and -ed: nothing changes, drop the e, double the letter, y becomes i" },
        ],
      },
      {
        text: "Science Workbooks",
        icon: I.tools,
        description: "Computing, to begin with",
        children: [
          { text: "JavaScript Workbook", href: "/prep-math/activity/js-workbook/", description: "Learn to code: data types and variables, with an editor and a console" },
        ],
      },
      { text: "Our Workshop", href: "/editorials/", icon: I.editorial, description: "Every workbook in one place — worked on screen, or printed" },
    ],
  },
];

export default NAV_CONFIG;
