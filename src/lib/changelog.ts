// What changed in each version, newest first. Add an entry here with the next number whenever a
// change is worth telling players about: the "What's new" screen shows everything they have not
// seen yet after an update. Keep titles short and the text plain.

export interface ChangeEntry {
  /** Counts up by one with every entry. Never reuse or renumber one. */
  id: number
  /** YYYY-MM-DD */
  date: string
  title: string
  body: string
}

export const CHANGELOG: ChangeEntry[] = [
  {
    id: 28,
    date: '2026-12-20',
    title: 'New option: Skip gives you an extra turn',
    body: 'On the welcome screen, under Skip cards, you can now pick Extra turn. Playing a Skip still makes someone lose their next turn, and now you also take another turn right away. If every other player is already losing a turn, you cannot play the Skip and have to hold it. The normal rule is still the default.',
  },
  {
    id: 27,
    date: '2026-11-15',
    title: 'Fixed: computer players fed you the color you were collecting',
    body: 'This was a bug. The computer players ignored the phase you were on and only thought about numbers, never colors. So if you needed one color and picked up a red, they kept throwing reds to you. They now look at your phase, the same way you can see theirs, and hold on to a card you want when they have another just as good to throw. They also tell sets from runs now. In You Pick they have to guess until you lay down. Easy still remembers nothing.',
  },
  {
    id: 26,
    date: '2026-11-14',
    title: 'A rebuilt engine, and one game ended',
    body: 'The rules engine was rebuilt to be simpler inside. The game plays the same, but a game that was in progress before this update could not be carried over. Your settings and saved phases are still here.',
  },
  {
    id: 25,
    date: '2026-11-14',
    title: 'A warning before an update ends your game',
    body: 'Most updates keep a game in progress. When one cannot, tapping Update now warns you first, and Cancel lets you finish your game before updating.',
  },
  {
    id: 24,
    date: '2026-11-13',
    title: 'One color on any group',
    body: 'In the designer, One color is now a switch like No Wilds that works on sets, runs, and runs of evens or odds. A one-color set is a matched pair of identical cards (the deck only has 2 of each card in a color, so 3 or more needs Wilds), and you can now build a run of evens or odds in one color. Rainbow runs cannot be one color. "All one color" has the switch on all the time. New phase names write the switches in parentheses, like 1 set of 2 (one color, no wilds).',
  },
  {
    id: 23,
    date: '2026-11-13',
    title: 'Five groups in the designer',
    body: 'A designed phase can now have up to five groups, so five pairs is possible. Computer players are also better at noticing when their hand is already a complete phase with many groups.',
  },
  {
    id: 22,
    date: '2026-11-13',
    title: 'Design your own phase',
    body: 'Pick Single and tap Design to build a phase from sets, runs, evens or odds, color runs, rainbow runs and one-color groups, up to four groups and ten cards. Any group can be set to no Wilds (Wilds can still be added to it once it is down). Save phases to My phases, and share them as a code or a link. Single round is now just Single on the welcome screen.',
  },
  {
    id: 21,
    date: '2026-11-12',
    title: 'Single round',
    body: 'A new Single round choice on the welcome screen lets you play one round on any phase from the classic list, the alternate list, or the other ideas we tried. Whoever goes out first has no cards left, scores zero, and wins. There is no next round, and Quit stops it any time.',
  },
  {
    id: 20,
    date: '2026-11-10',
    title: 'New alternate phase list',
    body: 'The alternate phases are different again, with a harder start. Phase 1 is now 2 sets of 3 and a set of 2, and the list adds 3 sets of 3, 2 color runs of 3, a run of 5 evens and a set of 3, a run of 6 odds and a set of 3, a rainbow run of 4 and a set of 4, and a run of 6 with no Wilds (a Wild cannot be used to lay it down, only to add to groups on the table, so toss them or watch who picks them up). The run of 10 is still second to last and the color run of 6 still last. A game of Alternate that was already under way will show the new phases from the next screen.',
  },
  {
    id: 19,
    date: '2026-11-09',
    title: 'Phases table fits four players',
    body: 'The Phases table no longer runs off the side of a phone with four players. A few alternate phase names are shorter (a "rainbow run" has the same number of each color, a "color run" is all one color), and a long player name is cut with dots.',
  },
  {
    id: 18,
    date: '2026-11-09',
    title: 'Alternate phases rebalanced',
    body: 'The first few alternate phases were too easy and rounds ended in a couple of turns, while the last ones were brutal (especially Backwards). The alternate list is now a steadier climb, from a color group plus a set up to a run of ten, with the run of six in one color kept as the last phase, and the early rounds last longer. A game of Alternate that was already under way will show the new phases from the next screen.',
  },
  {
    id: 17,
    date: '2026-11-09',
    title: 'Alternate phases',
    body: 'The welcome screen has a new Phases choice: Classic or Alternate. Alternate is a different list of ten, from four pairs up to a run of six in one color, with runs of evens or odds, a run with two of each color, and a run of ten. It works with every ordering. The easiest comes first and the hardest last.',
  },
  {
    id: 16,
    date: '2026-11-08',
    title: 'Tiebreaker round',
    body: 'If you are tied for the lowest score after the final phase, the tied players now repeat their final phase and the first one out wins, as in the official rules. Anyone else sits that round out. If only computer players are tied, the winner is simply drawn at random.',
  },
  {
    id: 15,
    date: '2026-11-08',
    title: 'Scores and Phases in one place',
    body: 'The Scores and Phases tables now share one window. Tap a tab or swipe sideways to switch, and close it with the x at the top. The end of round page has links to both, and the "shut out" label on the scoreboard fits on one line.',
  },
  {
    id: 14,
    date: '2026-11-08',
    title: 'Medium watches the table',
    body: 'Medium now avoids discarding a card an almost-finished opponent can play, like Easy and Expert. To keep it a step below Expert, it makes a few more mistakes.',
  },
  {
    id: 13,
    date: '2026-11-07',
    title: 'Skips no longer stack',
    body: 'Following the official rules, a player who is already losing a turn cannot be skipped again. You can only play a Skip on someone who is not already skipped.',
  },
  {
    id: 12,
    date: '2026-11-07',
    title: 'Update button shows progress',
    body: 'Tapping Update on the welcome screen now shows a spinner and "Updating..." while the new version loads, instead of looking like nothing happened.',
  },
  {
    id: 11,
    date: '2026-11-07',
    title: 'This What\'s new screen',
    body: 'After an update, the welcome screen now lists what changed since the last version you opened.',
  },
  {
    id: 10,
    date: '2026-11-07',
    title: 'Smarter Skips',
    body: 'Computer players now Skip anyone closing in on the end of the game, starting two phases out. When two opponents look equally dangerous, the Skip goes to the one with the lowest total score, and if that is tied too, to a random one. You are no longer the default target.',
  },
  {
    id: 9,
    date: '2026-11-07',
    title: 'Going out is automatic',
    body: 'Once you have laid down, playing a card that leaves one card in your hand discards it for you and ends the round. Auto play does the same.',
  },
  {
    id: 8,
    date: '2026-11-07',
    title: 'Wilds bridge your own run',
    body: 'Auto lay down and the computer players now look ahead before adding cards to the table, so Wilds fill the gap in your own run instead of landing on someone else\'s group.',
  },
  {
    id: 7,
    date: '2026-11-07',
    title: 'Computer players, tuned',
    body: 'Expert remembers the whole round, Medium remembers only the last card each player picked up and their last two discards, and Easy remembers nothing and makes deliberate mistakes. Easy and Expert also avoid discarding a card an almost-finished opponent can play.',
  },
  {
    id: 6,
    date: '2026-11-07',
    title: 'Update banner and no stray selections',
    body: 'A new version now shows a banner on the welcome screen, never in the middle of a game. Tap Update, or hide it for a day. Text on the table can no longer be selected by accident.',
  },
  {
    id: 5,
    date: '2026-11-07',
    title: 'Scoreboard colors',
    body: 'Points are green if the player laid down and red if they were caught with a full hand. Whoever went out is boxed, and a round where you never got a turn is marked shut out.',
  },
  {
    id: 4,
    date: '2026-11-06',
    title: 'Four ways to order the phases',
    body: 'Fase Ordering now has Classic, You Pick (choose any phase you have not done), Random (your own secret order), and Backwards (Phase 10 down to Phase 1).',
  },
  {
    id: 3,
    date: '2026-11-06',
    title: 'Up to three computer players, plus Medium',
    body: 'Play against one, two or three computer players. Pick Easy, Medium or Expert. Names are shuffled so the same opponent is not always second.',
  },
  {
    id: 2,
    date: '2026-11-06',
    title: 'Lay down button',
    body: 'Lay down stays grey until you can lay down a phase.',
  },
  {
    id: 1,
    date: '2026-11-06',
    title: 'Scores and recent plays',
    body: 'The Scores button shows the totals after each round. Recent plays are grouped into one row per turn, with a filter for each player.',
  },
]

export const LATEST_CHANGE_ID = CHANGELOG[0].id
