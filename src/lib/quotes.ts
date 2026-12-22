import crypto from "node:crypto";

export interface CuratedQuote {
  quote: string;
  book: string;
  author: string;
  forText: string;
  prompt: string;
  moodTag: "focus" | "start" | "streak" | "calm" | "growth";
}

export const CURATED_QUOTES: CuratedQuote[] = [
  {
    quote: "How we spend our days is, of course, how we spend our lives.",
    book: "The Writing Life",
    author: "Annie Dillard",
    forText: "Use this when a small Tuesday starts feeling disposable.",
    prompt: "Which ordinary hour today deserves your full attention?",
    moodTag: "focus",
  },
  {
    quote: "You do not rise to the level of your goals. You fall to the level of your systems.",
    book: "Atomic Habits",
    author: "James Clear",
    forText: "Useful when motivation dips and you just need one square coloured.",
    prompt: "What is one tiny habit you will protect today?",
    moodTag: "streak",
  },
  {
    quote: "Waste no more time arguing about what a good person should be. Be one.",
    book: "Meditations",
    author: "Marcus Aurelius",
    forText: "Reach for this when overthinking slows down your morning.",
    prompt: "What simple action can you finish before lunch?",
    moodTag: "start",
  },
  {
    quote: "Tell me, what is it you plan to do with your one wild and precious life?",
    book: "New and Selected Poems",
    author: "Mary Oliver",
    forText: "Read this before saying yes to something you do not care about.",
    prompt: "What made you feel most alive this week?",
    moodTag: "growth",
  },
  {
    quote: "Live the questions now. Perhaps you will then gradually live your way into the answer.",
    book: "Letters to a Young Poet",
    author: "Rainer Maria Rilke",
    forText: "Helpful when the next big step still feels blurry.",
    prompt: "Which open question are you willing to sit with today?",
    moodTag: "calm",
  },
  {
    quote: "Between stimulus and response there is a space. In that space is our power to choose.",
    book: "Man's Search for Meaning",
    author: "Viktor Frankl",
    forText: "Keep this close right before a tense meeting or hard reply.",
    prompt: "Where did you pause and choose well today?",
    moodTag: "calm",
  },
  {
    quote: "We suffer more often in imagination than in reality.",
    book: "Letters from a Stoic",
    author: "Seneca",
    forText: "Use this when you catch yourself rehearsing a bad outcome.",
    prompt: "What worry today is smaller than it first looked?",
    moodTag: "calm",
  },
  {
    quote: "Attention is the rarest and purest form of generosity.",
    book: "Gravity and Grace",
    author: "Simone Weil",
    forText: "A reminder before walking into a conversation with someone you value.",
    prompt: "Who gets your undivided attention today?",
    moodTag: "focus",
  },
  {
    quote: "It is good to have an end to journey toward, but it is the journey that matters.",
    book: "The Left Hand of Darkness",
    author: "Ursula K. Le Guin",
    forText: "Good for mid-streak days when the finish line still feels far.",
    prompt: "What small part of the process did you enjoy today?",
    moodTag: "streak",
  },
  {
    quote: "Clarity about what matters provides clarity about what does not.",
    book: "Deep Work",
    author: "Cal Newport",
    forText: "Read this before checking ten tabs first thing in the morning.",
    prompt: "Which single task would make today a win?",
    moodTag: "focus",
  },
  {
    quote: "One must still have chaos in oneself to be able to give birth to a dancing star.",
    book: "Thus Spoke Zarathustra",
    author: "Friedrich Nietzsche",
    forText: "Helpful when a creative project looks messy halfway through.",
    prompt: "What unfinished idea is worth tinkering with today?",
    moodTag: "growth",
  },
  {
    quote: "You cannot swim for new horizons until you have courage to lose sight of the shore.",
    book: "Ulysses",
    author: "James Joyce",
    forText: "Pull this out when comfort keeps you delaying a brave move.",
    prompt: "What small risk feels worth taking this week?",
    moodTag: "start",
  },
  {
    quote: "Begin doing what you want to do now. We have only this moment, sparkling like a star.",
    book: "Common Sense",
    author: "Francis Bacon",
    forText: "Use this to break perfectionism on a blank page.",
    prompt: "What can you start imperfectly in ten minutes?",
    moodTag: "start",
  },
  {
    quote: "I am not afraid of storms, for I am learning how to sail my ship.",
    book: "Little Women",
    author: "Louisa May Alcott",
    forText: "For the days when the grid has darker colours than you hoped.",
    prompt: "What did a hard day quietly teach you?",
    moodTag: "growth",
  },
  {
    quote: "Life is what happens to us while we are making other plans.",
    book: "A Reader's Digest Note",
    author: "Allen Saunders",
    forText: "Good on rescheduled days when plans change without warning.",
    prompt: "What unexpected detour turned out okay today?",
    moodTag: "calm",
  },
  {
    quote: "Lock up your libraries if you like; there is no gate you can set upon the freedom of my mind.",
    book: "A Room of One's Own",
    author: "Virginia Woolf",
    forText: "A lift for quiet focus when the world around you is noisy.",
    prompt: "What thought or topic energized you today?",
    moodTag: "focus",
  },
  {
    quote: "Success is the product of daily habits, not once-in-a-lifetime transformations.",
    book: "Atomic Habits",
    author: "James Clear",
    forText: "Read this when one day feels too small to count.",
    prompt: "What streak are you most proud of building?",
    moodTag: "streak",
  },
  {
    quote: "The privilege of a lifetime is to become who you truly are.",
    book: "Modern Man in Search of a Soul",
    author: "Carl Jung",
    forText: "Useful when comparing your grid with someone else's highlight reel.",
    prompt: "Where were you most honestly yourself today?",
    moodTag: "growth",
  },
  {
    quote: "Do not dwell in the past, do not dream of the future, concentrate the mind on the present moment.",
    book: "Dhammapada",
    author: "Buddha",
    forText: "Good before colouring today's square at the end of the evening.",
    prompt: "What one detail from today do you want to remember?",
    moodTag: "calm",
  },
  {
    quote: "Start where you are. Use what you have. Do what you can.",
    book: "Days of Grace",
    author: "Arthur Ashe",
    forText: "Best on low-energy days when you still want to show up.",
    prompt: "What is the gentlest honest effort you can give today?",
    moodTag: "start",
  },
  {
    quote: "Stillness is where creativity and solutions are found.",
    book: "Stillness Speaks",
    author: "Eckhart Tolle",
    forText: "Reach for this after an hour of nonstop notifications.",
    prompt: "Where can you build ten quiet minutes into tomorrow?",
    moodTag: "calm",
  },
  {
    quote: "What you do every day matters more than what you do once in a while.",
    book: "The Happiness Project",
    author: "Gretchen Rubin",
    forText: "Keep this beside your streak counter on busy weeks.",
    prompt: "Which repeat habit quietly improved your mood lately?",
    moodTag: "streak",
  },
  {
    quote: "The soul becomes dyed with the colour of its thoughts.",
    book: "Meditations",
    author: "Marcus Aurelius",
    forText: "A mirror when choosing the colour that names your day.",
    prompt: "What recurring thought coloured your mood today?",
    moodTag: "focus",
  },
  {
    quote: "There is no greater agony than bearing an untold story inside you.",
    book: "I Know Why the Caged Bird Sings",
    author: "Maya Angelou",
    forText: "Read this before skipping the journal lines at the bottom of the slip.",
    prompt: "What sentence needs to leave your head and hit paper?",
    moodTag: "growth",
  },
  {
    quote: "Not all those who wander are lost.",
    book: "The Fellowship of the Ring",
    author: "J.R.R. Tolkien",
    forText: "Comfort for slow seasons when progress takes a winding road.",
    prompt: "What detour taught you something worth keeping?",
    moodTag: "calm",
  },
  {
    quote: "The best way out is always through.",
    book: "A Servant to Servants",
    author: "Robert Frost",
    forText: "Useful right before starting the task you have avoided longest.",
    prompt: "What avoided task shrinks once you face it today?",
    moodTag: "start",
  },
  {
    quote: "If you want to go far, go together.",
    book: "African Proverb",
    author: "Traditional",
    forText: "A cue to share your progress grid with one friend who cheers you on.",
    prompt: "Who could you send a quick thank-you note to today?",
    moodTag: "streak",
  },
  {
    quote: "Keep a little fire burning, however small, however hidden.",
    book: "The Road",
    author: "Cormac McCarthy",
    forText: "Made for tough days when showing up once is the whole victory.",
    prompt: "What tiny bright spot stayed lit today?",
    moodTag: "streak",
  },
  {
    quote: "Everything you can imagine is real.",
    book: "Collected Aphorisms",
    author: "Pablo Picasso",
    forText: "Use this when sketching a new grid or project idea.",
    prompt: "What small thing do you want to make real this month?",
    moodTag: "growth",
  },
  {
    quote: "Do what you can, with what you have, where you are.",
    book: "Autobiography",
    author: "Theodore Roosevelt",
    forText: "A grounded push when conditions are less than ideal.",
    prompt: "What resource already in front of you can help today?",
    moodTag: "start",
  },
];

export function pickDailyQuote(
  userId: string,
  dateIso: string,
  streak: number,
  avoidAuthors: string[] = []
): CuratedQuote {
  const avoidSet = new Set(avoidAuthors.map((a) => a.toLowerCase()));
  const preferredTag =
    streak >= 7 ? "streak" : streak >= 3 ? "focus" : streak === 0 ? "start" : "growth";

  const pool = CURATED_QUOTES.filter((q) => !avoidSet.has(q.author.toLowerCase()));
  const source = pool.length > 0 ? pool : CURATED_QUOTES;
  const tagPool = source.filter((q) => q.moodTag === preferredTag);
  const candidates = tagPool.length > 0 ? tagPool : source;

  const hash = crypto.createHash("sha1").update(`${userId}:${dateIso}`).digest();
  const idx = hash.readUInt32BE(0) % candidates.length;
  return candidates[idx];
}
