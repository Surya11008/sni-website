/**
 * SNI Game Hub Catalog
 * To add a new game to game.sni.org.in:
 * 1. Create its folder/page (e.g. ./my-game/index.html)
 * 2. Add a new object to window.SNI_GAMES_CATALOG with status: 'live'
 */
window.SNI_GAMES_CATALOG = [
  {
    id: 'wordsearch',
    title: 'Word Search',
    subtitle: '1000 Stages • Horizontal & Vertical Scripture Quest',
    description:
      'Play solo across 1000 Bible word stages or launch instant Free Rooms for Individual Complete, Live Battle, and Group Unity with real-time chat & rankings.',
    category: 'word',
    categoryLabel: 'Word & Scripture',
    status: 'live',
    featured: true,
    href: './wordsearch/',
    thumbnail: './Images/wordsearch-preview.png?v=2',
    accentFrom: '#2563eb',
    accentTo: '#6366f1',
    badges: ['1000 Stages', 'Multiplayer', 'Free Rooms', 'Live Chat'],
    modes: ['Individual Complete', 'Battle (All Participants)', 'Group Unity'],
  },
  {
    id: 'bible-quiz',
    title: 'Bible Quiz Arena',
    subtitle: 'Rapid Scripture Trivia & Team Challenges',
    description:
      'Upcoming fast-paced Bible knowledge rounds with live countdowns, room codes, and stage leaderboards.',
    category: 'trivia',
    categoryLabel: 'Quiz & Trivia',
    status: 'soon',
    featured: false,
    href: '',
    thumbnail: '',
    accentFrom: '#7c3aed',
    accentTo: '#ec4899',
    badges: ['Coming Soon', 'Trivia', 'Rooms'],
    modes: ['Solo Sprint', 'Team Quiz'],
  },
  {
    id: 'verse-match',
    title: 'Verse Memory Match',
    subtitle: 'Pairs, Promise Cards & Recall Rounds',
    description:
      'Upcoming scripture memory card game built for youth fellowship, study groups, and Sabbath warmups.',
    category: 'memory',
    categoryLabel: 'Memory & Puzzle',
    status: 'soon',
    featured: false,
    href: '',
    thumbnail: '',
    accentFrom: '#059669',
    accentTo: '#0d9488',
    badges: ['Coming Soon', 'Memory', 'Fellowship'],
    modes: ['Classic Match', 'Timed Recall'],
  },
];
