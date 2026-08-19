// Seed content for the Universal Help Button (spec section 24) and
// Searchable Help (spec section 43). This is intentionally a small,
// curated set covering the questions a first-time user hits most —
// the full AIRBAND GUIDE (spec section 25, 20 sections) is future work,
// see README "Roadmap".

export interface HelpTopic {
  id: string;
  question: string;
  answer: string;
  /** Extra words that should match a search, beyond the question text. */
  keywords: string[];
}

export const helpTopics: HelpTopic[] = [
  {
    id: 'index',
    question: 'What is AIRBAND?',
    answer: "AIRBAND turns your hand movements into music. Point your camera at your hand, pick guitar or ukulele, and strum in the air to play chords.",
    keywords: ['about', 'what is this', 'help'],
  },
  {
    id: 'camera-not-working',
    question: "Why can't AIRBAND see me?",
    answer:
      'Make sure you allowed camera access when your browser asked. If you missed it, click the camera icon in your browser\'s address bar and allow access, then press "Try Again". Good lighting and keeping your hand inside the frame both help.',
    keywords: ['camera', 'see', 'hand tracking', 'permission'],
  },
  {
    id: 'mic-not-working',
    question: "Why can't AIRBAND hear me?",
    answer:
      'Check that you allowed microphone access, and that the right microphone is selected. Try singing a little closer to the microphone — AIRBAND needs to hear you clearly to follow along.',
    keywords: ['microphone', 'hear', 'sing', 'singing', 'permission'],
  },
  {
    id: 'no-sound',
    question: "Why can't I hear any music?",
    answer:
      'Browsers pause sound until you tap the screen once. Tap anywhere and try strumming again. Also check that your device volume isn\'t muted.',
    keywords: ['sound', 'audio', 'volume', 'mute', 'no music'],
  },
  {
    id: 'what-is-a-chord',
    question: 'What is a chord?',
    answer: 'A chord is a group of notes played together that sounds pleasant. Strumming plays every note in the current chord at once, like C or G.',
    keywords: ['chord', 'notes', 'music theory'],
  },
  {
    id: 'how-to-strum',
    question: 'How do I strum?',
    answer: 'Hold your hand up where the camera can see it, then move it down quickly, like brushing crumbs off a table. That "down" motion plays the chord.',
    keywords: ['strum', 'strumming', 'gesture', 'how to play'],
  },
  {
    id: 'guitar-vs-ukulele',
    question: 'What is the difference between guitar and ukulele?',
    answer:
      'A guitar has 6 strings, is bigger, and has a deeper sound. A ukulele has 4 strings, is smaller, and has an easier, brighter sound. Both are great to start with!',
    keywords: ['guitar', 'ukulele', 'difference', 'compare', 'instrument'],
  },
  {
    id: 'capo',
    question: 'What is a capo?',
    answer:
      'A capo is a clip guitarists put on the neck to raise the pitch of every string, while letting them keep using the chord shapes they already know.',
    keywords: ['capo', 'expert', 'pitch'],
  },
  {
    id: 'change-instrument',
    question: 'How do I switch between guitar and ukulele?',
    answer: 'Open "More options" from the main screen and choose "Change Instrument". Your progress is saved either way.',
    keywords: ['switch', 'change instrument', 'ukulele', 'guitar'],
  },
  {
    id: 'privacy',
    question: 'Does AIRBAND record or save my camera and microphone?',
    answer:
      "No. Your camera and microphone are only used live, in your browser, to track your hand and follow your singing. Nothing is recorded, saved, or sent anywhere.",
    keywords: ['privacy', 'recording', 'save', 'data', 'safe'],
  },
];

export function searchHelp(query: string): HelpTopic[] {
  const normalized = query.trim().toLowerCase();
  if (!normalized) return helpTopics;
  return helpTopics.filter((topic) => {
    const haystack = `${topic.question} ${topic.answer} ${topic.keywords.join(' ')}`.toLowerCase();
    return haystack.includes(normalized);
  });
}

export function getHelpTopic(id: string): HelpTopic | undefined {
  return helpTopics.find((topic) => topic.id === id);
}
