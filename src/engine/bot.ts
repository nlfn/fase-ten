// Computer players. A bot looks at the whole game state and returns the next
// single action for the current player. Call it again after each action until
// the turn passes to someone else.
//
// Strategy in short:
//  - Draw: take the discard if it moves the hand closer to the current phase
//    (or can be hit onto a group that is already on the table).
//  - Play: lay down the phase as soon as possible, then hit every card it can
//    (natural cards first, Wilds last), then discard.
//  - Discard: Skip cards first (aimed at the most dangerous opponent), then
//    the highest-point card that does not hurt the phase. Wilds are kept.
//
// Levels:
//  - easy:   makes deliberate mistakes some of the time and remembers nothing about the others.
//  - medium: makes more mistakes and hits greedily, and only remembers each opponent's last pickup and last two discards.
//  - expert: plays cleanly and remembers every pickup and discard from the last 40 plays.
//
// Defense: once any opponent has laid down they can add cards to the groups on the table, so a
// discard that fits a group is a gift. If a laid-down opponent is down to two cards or fewer, the
// bot never discards a card the table can use when it has any other choice, and it aims Skips at
// that player first.
//
// Memory is used when choosing a discard: a card an opponent wants is kept back when the choice is
// otherwise even. What they want is read from the phase they are on (which everyone can see) and the
// cards they picked up: the same number for a set, a neighbor for a run, the same color for a color
// phase. A number an opponent has thrown away is safe to throw.
//
// It stays a tie-break on purpose. Letting it outrank getting rid of points was tried: rounds at a
// table of four ran half as long again (73 actions against 49) and nobody won more often.

import { cardPoints } from './cards'
import type { Card, NumberCard } from './cards'
import { allowsWilds, canHit, findPhaseLayout, phaseMissing, phaseSize, phasesOf } from './phases'
import type { GroupSpec, RunEnd } from './phases'
import { createHitPlanner, lite, withHit } from './hitPlan'
import { currentPlayer, hitTargets, topDiscard } from './game'
import { doneCount, hasLaidDown, isSittingOut, openPhases, phaseCount, targetPhase } from './game'
import type { Action, GameState } from './game'

export type BotLevel = 'easy' | 'medium' | 'expert'

export interface Bot {
  level: BotLevel
  chooseAction(state: GameState): Action
}

/**
 * What separates the levels apart from memory (below).
 *  - mistakeRate: how often the bot deliberately plays a weaker move.
 *  - lookAhead:   plans the order of its hits (so Wilds bridge a run) instead of hitting greedily.
 *  - defense:     watches the table, never feeding a nearly-out opponent and Skipping them first.
 * Medium is tuned so Expert beats it about seven games in ten, and it beats Easy about seven in ten.
 */
const RULES: Record<BotLevel, { mistakeRate: number; lookAhead: boolean; defense: boolean }> = {
  easy: { mistakeRate: 0.35, lookAhead: true, defense: true },
  medium: { mistakeRate: 0.2, lookAhead: false, defense: true },
  expert: { mistakeRate: 0, lookAhead: true, defense: true },
}

/**
 * How far back the computer players remember, in plays (a draw, a pickup, a discard and a hit are one
 * play each). With four players 40 plays is about the last five times round the table.
 *
 * Memory fades on purpose. A bot holds back a card it has seen an opponent collect, and with a perfect
 * memory two bots can hold back each other's cards for as long as they remember, so a round on a hard
 * phase never ends. In testing a round with a longer memory lasted about as long as the memory did,
 * and with no limit one never finished, while the gain in games won was within chance.
 */
export const MEMORY_PLAYS = 40

/** How much of each opponent's play, within the last MEMORY_PLAYS, a level can recall. */
const MEMORY: Record<BotLevel, { pickups: number; discards: number }> = {
  easy: { pickups: 0, discards: 0 },
  medium: { pickups: 1, discards: 2 },
  expert: { pickups: Infinity, discards: Infinity },
}

export interface Recall {
  picked: Card[] // cards the opponent took from the discard pile, oldest first
  discarded: Card[] // cards the opponent threw away, oldest first
}

/** What a bot of this level remembers about each other player, from the last MEMORY_PLAYS plays of this round. */
export function recall(state: GameState, me: number, level: BotLevel): Map<number, Recall> {
  const limit = MEMORY[level]
  const memory = new Map<number, Recall>()
  state.players.forEach((_, i) => {
    if (i !== me) memory.set(i, { picked: [], discarded: [] })
  })
  for (const e of state.events.slice(-MEMORY_PLAYS)) {
    const entry = memory.get(e.player)
    if (!entry) continue
    if (e.kind === 'pickup') entry.picked.push(e.card)
    else if (e.kind === 'discard' || e.kind === 'skip') entry.discarded.push(e.card)
  }
  for (const entry of memory.values()) {
    entry.picked = limit.pickups === 0 ? [] : entry.picked.slice(-limit.pickups)
    entry.discarded = limit.discards === 0 ? [] : entry.discarded.slice(-limit.discards)
  }
  return memory
}

/** What a card scores when a pickup is strong evidence that an opponent wants it. */
const STRONG_DANGER = 3

/**
 * The groups an opponent could be collecting for, and whether that is known or a guess. Everyone can
 * see the phase a player is on (the Phases chart shows it in every ordering), so a bot reads it the
 * way a person does. In You Pick there is no single phase until the cards go down, so all the phases
 * the player has not done yet are possible.
 */
function collecting(state: GameState, who: number): { groups: readonly GroupSpec[]; known: boolean } {
  const defs = phasesOf(state.phaseSet)
  const target = targetPhase(state, who)
  if (target !== null) return { groups: defs[target]?.groups ?? [], known: true }
  const open = openPhases(state, who)
  return { groups: open.flatMap((i) => defs[i]?.groups ?? []), known: open.length === 1 }
}

/** How much a card would help a group, going by one card the opponent picked up. */
function wantedBy(group: GroupSpec, picked: NumberCard, card: NumberCard, known: boolean): number {
  const sameColor = picked.color === card.color
  if (group.kind === 'color') {
    // One pickup says a lot when the phase is known to need a color, and little when it is a guess.
    return sameColor ? (known ? STRONG_DANGER : 1) : 0
  }
  if (group.kind === 'set') {
    if (picked.value !== card.value) return 0
    return !group.oneColor || sameColor ? STRONG_DANGER : 0
  }
  // A run never wants a second card of a number it has. It wants the numbers next to it.
  const step = group.parity ? 2 : 1
  const gap = Math.abs(picked.value - card.value)
  if (gap === 0 || gap > 2 * step || gap % step !== 0) return 0
  if (group.parity && (card.value % 2 === 0) !== (group.parity === 'even')) return 0
  if (group.oneColor) return sameColor ? 2 : 0
  return 1
}

/**
 * How much giving this card away could help someone who has not laid down yet. It goes by the phase
 * the opponent is on and what they picked up: the same number for a set, a neighbor for a run, the
 * same color for a color phase. A number they threw away is not wanted, and neither is a color they
 * threw away when they are after one color.
 */
export function discardDanger(state: GameState, memory: Map<number, Recall>, card: Card): number {
  if (card.kind !== 'number') return 0
  let danger = 0
  for (const [index, entry] of memory) {
    if (hasLaidDown(state.players[index])) continue
    const { groups, known } = collecting(state, index)
    const wantsColor = groups.some((g) => g.kind === 'color')
    let mine = 0
    for (const w of entry.picked) {
      if (w.kind !== 'number') continue
      let most = 0
      for (const g of groups) most = Math.max(most, wantedBy(g, w, card, known))
      mine += most
    }
    for (const d of entry.discarded) {
      if (d.kind !== 'number') continue
      if (d.value === card.value) mine -= 2
      else if (wantsColor && d.color === card.color) mine -= 2
    }
    danger += Math.max(0, mine)
  }
  return danger
}

export function createBot(level: BotLevel = 'expert', random: () => number = Math.random): Bot {
  const { mistakeRate, lookAhead, defense } = RULES[level]
  const mistake = () => random() < mistakeRate

  /** How many cards short the hand is of the closest phase the player is still free to lay down. */
  function missingFor(state: GameState, hand: readonly Card[]): number {
    const open = openPhases(state, state.current)
    if (open.length === 0) return 0
    return Math.min(...open.map((i) => phaseMissing(hand, i, state.phaseSet)))
  }

  function chooseDraw(state: GameState): Action {
    const me = currentPlayer(state)
    const top = topDiscard(state)
    if (!top || top.kind === 'skip') return { type: 'drawDeck' }

    let wanted: boolean
    if (hasLaidDown(me)) {
      wanted = state.melds.some((m) => canHit(m, top))
    } else {
      wanted = missingFor(state, [...me.hand, top]) < missingFor(state, me.hand)
    }
    if (wanted && !mistake()) return { type: 'drawDiscard' }
    return { type: 'drawDeck' }
  }

  function choosePlay(state: GameState): Action {
    const me = currentPlayer(state)

    if (!hasLaidDown(me)) {
      // In YouSee any unfinished phase will do. Take the biggest one the hand can make, since
      // the small ones are easy to pick up later.
      const ready = openPhases(state, state.current)
        .filter((i) => phaseMissing(me.hand, i, state.phaseSet) === 0)
        .sort((a, b) => phaseSize(b, state.phaseSet) - phaseSize(a, state.phaseSet) || b - a)
      for (const phase of ready) {
        const layout = findPhaseLayout(me.hand, phase, state.melds, state.phaseSet)
        if (layout) {
          return { type: 'layDown', groups: layout.map((g) => g.map((c) => c.id)), phase }
        }
      }
    } else if (!mistake()) {
      const hit = chooseHit(state)
      if (hit) return hit
    }
    return chooseDiscard(state)
  }

  function chooseHit(state: GameState): Action | null {
    const me = currentPlayer(state)
    interface Option {
      card: Card
      meldId: number
      end?: RunEnd
      rank: number
      left?: number
    }
    const options: Option[] = []

    for (const card of me.hand) {
      if (card.kind === 'skip') continue
      for (const target of hitTargets(state, card)) {
        const meld = state.melds.find((m) => m.id === target.meldId)
        if (!meld) continue
        if (card.kind === 'number') {
          // Natural cards go first, highest points first.
          options.push({ card, meldId: meld.id, rank: 1000 + cardPoints(card) })
        } else if (meld.kind === 'run') {
          // Wilds go last. On a run, pick the end that lets another card of ours follow it.
          for (const end of target.ends) {
            const gap = 2 * (meld.step ?? 1)
            const follow = end === 'high' ? meld.end + gap : meld.start - gap
            const helps = me.hand.some((c) => c.kind === 'number' && c.value === follow)
            options.push({ card, meldId: meld.id, end, rank: helps ? 20 : 10 })
          }
        } else {
          // A Wild on a set or color group never blocks anything.
          options.push({ card, meldId: meld.id, rank: 30 })
        }
      }
    }
    if (options.length === 0) return null

    // Look ahead: prefer the card that leaves the least behind once everything that can be played has
    // been (so Wilds bridge a gap to a card in hand instead of going on someone else's set). The
    // simple ranking above only decides between plays that are equally good.
    if (lookAhead) {
      const planner = createHitPlanner()
      const bodies = state.melds.map(lite)
      for (const o of options) {
        const index = state.melds.findIndex((m) => m.id === o.meldId)
        const rest = me.hand.filter((c) => c.id !== o.card.id)
        o.left = planner.best(rest, withHit(bodies, index, o.end))
      }
    }
    options.sort((a, b) => (a.left ?? 0) - (b.left ?? 0) || b.rank - a.rank)
    const best = options[0]
    return { type: 'hit', cardId: best.card.id, meldId: best.meldId, end: best.end }
  }

  /** Who to Skip, or undefined when every other player is already losing a turn (Skips do not stack). */
  function chooseSkipTarget(state: GameState): number | undefined {
    let tied: number[] = []
    let bestScore = -Infinity
    let bestPoints = Infinity
    state.players.forEach((p, i) => {
      if (i === state.current || p.skipsPending > 0 || isSittingOut(state, i)) return
      // Someone who has laid down and is nearly out is the one to stop. This outweighs everything else.
      const nearOut = hasLaidDown(p) && p.hand.length <= 2
      const closing = hasLaidDown(p) && p.hand.length <= 4
      // Anyone closing in on the end of the game is the one to stop, at every level: a player on their
      // last phase can finish the whole game, and one a phase or two behind that is about to be.
      const finished = doneCount(p)
      const remaining = phaseCount(state) - finished
      const endgame = remaining <= 1 ? 400 : remaining === 2 ? 350 : remaining === 3 ? 60 : 0
      const score =
        (hasLaidDown(p) ? 50 : 0) +
        finished * 3 +
        (11 - p.hand.length) +
        (defense ? (nearOut ? 300 : closing ? 40 : 0) : 0) +
        endgame
      // Equal targets: the lowest total score is the likeliest winner, so stop that one. If score cannot
      // separate them either, pick at random so no seat (the human in seat one) is the default victim.
      if (score > bestScore || (score === bestScore && p.score < bestPoints)) {
        bestScore = score
        bestPoints = p.score
        tied = [i]
      } else if (score === bestScore && p.score === bestPoints) {
        tied.push(i)
      }
    })
    if (tied.length === 0) return undefined
    return tied.length === 1 ? tied[0] : tied[Math.floor(random() * tied.length)]
  }

  function chooseDiscard(state: GameState): Action {
    const me = currentPlayer(state)
    const hand = me.hand

    const skipCard = hand.find((c) => c.kind === 'skip')
    const skipTarget = skipCard ? chooseSkipTarget(state) : undefined
    // With the extra turn rule a Skip cannot be played when everyone else is already skipped, so it is held.
    const heldSkip = state.skipExtraTurn === true && skipTarget === undefined && hand.some((c) => c.kind !== 'skip')
    if (skipCard && !heldSkip) {
      return { type: 'discard', cardId: skipCard.id, skipTarget }
    }

    // Keep Wilds unless there is nothing else to throw. The exception is a phase that cannot use Wilds at all:
    // until the player has laid down, a Wild there is only 25 points of dead weight.
    const wildsHelp = hasLaidDown(me) || openPhases(state, state.current).some((i) => allowsWilds(i, state.phaseSet))
    let candidates: Card[] = wildsHelp ? hand.filter((c) => c.kind !== 'wild') : hand.slice()
    if (heldSkip) candidates = candidates.filter((c) => c.kind !== 'skip')
    if (candidates.length === 0) candidates = hand.filter((c) => c.kind !== 'skip' || !heldSkip)

    // An opponent who has laid down can add cards to any group on the table.
    const others = state.players.filter((_, i) => i !== state.current)
    const exposed = others.some((p) => hasLaidDown(p))
    const usable = (c: Card) => exposed && state.melds.some((m) => canHit(m, c))
    // When one of them is almost out, do not hand them a card they can play, unless every choice is playable.
    if (defense && others.some((p) => hasLaidDown(p) && p.hand.length <= 2) && !mistake()) {
      const safe = candidates.filter((c) => !usable(c))
      if (safe.length > 0) candidates = safe
    }

    // Highest points first, so ties go to the card that is riskiest to hold. Cards that would help
    // an opponent are kept back when everything else is even.
    const memory = recall(state, state.current, level)
    const danger = new Map(
      candidates.map((c) => [c.id, discardDanger(state, memory, c) + (defense && usable(c) ? 2 : 0)]),
    )
    candidates.sort((a, b) => cardPoints(b) - cardPoints(a) || danger.get(a.id)! - danger.get(b.id)!)

    if (hasLaidDown(me) || mistake()) {
      return { type: 'discard', cardId: candidates[0].id }
    }

    // Before laying down: throw the card whose loss hurts the phase least.
    let best = candidates[0]
    let bestMissing = Infinity
    let bestDanger = Infinity
    for (const c of candidates) {
      const rest = hand.filter((h) => h.id !== c.id)
      const missing = missingFor(state, rest)
      const risk = danger.get(c.id)!
      if (missing < bestMissing || (missing === bestMissing && risk < bestDanger)) {
        bestMissing = missing
        bestDanger = risk
        best = c
      }
    }
    return { type: 'discard', cardId: best.id }
  }

  return {
    level,
    chooseAction(state: GameState): Action {
      return state.stage === 'draw' ? chooseDraw(state) : choosePlay(state)
    },
  }
}
