import { describe, expect, it } from 'vitest'
import { applyAction, createGame, nextRound } from './game'
import type { Action, GameState } from './game'
import { createBot } from './bot'
import { nextRandom } from './cards'
import { THREE_PLAYERS, TWO_PLAYERS, craftedGame, nums, skip } from './testUtils'

function run(state: GameState, action: Action): GameState {
  const result = applyAction(state, action)
  if (!result.ok) throw new Error(`Expected action to succeed: ${result.error}`)
  return result.state
}

function error(state: GameState, action: Action): string {
  const result = applyAction(state, action)
  if (result.ok) throw new Error('Expected action to fail')
  return result.error
}

/** A crafted game with the extra turn rule on. */
function extra(hand: Parameters<typeof craftedGame>[0], setups = TWO_PLAYERS): GameState {
  const s = craftedGame(hand, { setups })
  s.skipExtraTurn = true
  return s
}

/** Pretends the current player has drawn and now holds exactly this hand. */
function bonusTurn(s: GameState, hand: Parameters<typeof craftedGame>[0]): GameState {
  const t = structuredClone(s)
  t.stage = 'play'
  t.players[t.current].hand = hand
  return t
}

describe('Skip with the extra turn rule', () => {
  it('is off unless asked for', () => {
    expect(createGame(TWO_PLAYERS, 1).skipExtraTurn).toBeUndefined()
    expect(createGame(TWO_PLAYERS, 1, 'classic', 'classic', { skipExtraTurn: true }).skipExtraTurn).toBe(true)
  })

  it('with two players gives three turns in a row: the Skip turn, the bonus turn, and the lost turn', () => {
    const sk = skip()
    const s = extra([sk, ...nums(1, 2, 3)])
    const after = run(s, { type: 'discard', cardId: sk.id })
    expect(after.current).toBe(0)
    expect(after.stage).toBe('draw')
    expect(after.players[1].skipsPending).toBe(1) // still has to lose their turn

    const b = bonusTurn(after, nums(4, 5))
    const end = run(b, { type: 'discard', cardId: b.players[0].hand[0].id })
    expect(end.current).toBe(0) // opponent loses their turn, so it is back to you
    expect(end.players[1].skipsPending).toBe(0)
  })

  it('with three players the skipped player misses a turn and you go again first', () => {
    const sk = skip()
    const s = extra([sk, ...nums(1, 2, 3)], THREE_PLAYERS)
    const after = run(s, { type: 'discard', cardId: sk.id, skipTarget: 1 })
    expect(after.current).toBe(0)
    expect(after.players[1].skipsPending).toBe(1)

    const b = bonusTurn(after, nums(4, 5))
    const end = run(b, { type: 'discard', cardId: b.players[0].hand[0].id })
    expect(end.current).toBe(2) // player 1 was skipped
    const third = bonusTurn(end, nums(6, 7))
    const next = run(third, { type: 'discard', cardId: third.players[2].hand[0].id })
    expect(next.current).toBe(0)
  })

  it('a second Skip in the bonus turn goes on someone else, up to one extra turn per opponent', () => {
    const s1 = skip()
    const s = extra([s1, ...nums(1, 2, 3)], THREE_PLAYERS)
    const a = run(s, { type: 'discard', cardId: s1.id, skipTarget: 1 })
    const s2 = skip()
    const b = bonusTurn(a, [s2, ...nums(4, 5)])
    expect(error(b, { type: 'discard', cardId: s2.id, skipTarget: 1 })).toMatch(/already/i)
    const c = run(b, { type: 'discard', cardId: s2.id, skipTarget: 2 })
    expect(c.current).toBe(0)
    expect(c.players[1].skipsPending).toBe(1)
    expect(c.players[2].skipsPending).toBe(1)

    // Everyone else is skipped now, so a third Skip has to be held.
    const s3 = skip()
    const d = bonusTurn(c, [s3, ...nums(6, 7)])
    expect(error(d, { type: 'discard', cardId: s3.id, skipTarget: 1 })).toMatch(/already|hold/i)
    const kept = run(d, { type: 'discard', cardId: d.players[0].hand[1].id })
    expect(kept.players[0].hand.some((card) => card.id === s3.id)).toBe(true)
    expect(kept.current).toBe(0) // both opponents lose their turn
  })

  it('has to be held in a two player bonus turn, but can be thrown away if it is all that is left', () => {
    const s1 = skip()
    const a = run(extra([s1, ...nums(1, 2, 3)]), { type: 'discard', cardId: s1.id })
    const s2 = skip()
    const b = bonusTurn(a, [s2, ...nums(4, 5)])
    expect(error(b, { type: 'discard', cardId: s2.id })).toMatch(/hold/i)

    // Only Skips left: nothing else could ever be discarded, so it just goes on the pile.
    const s3 = skip()
    const s4 = skip()
    const stuck = bonusTurn(a, [s3, s4])
    const out = run(stuck, { type: 'discard', cardId: s3.id })
    expect(out.discardPile[out.discardPile.length - 1].id).toBe(s3.id)
    expect(out.players[1].skipsPending).toBe(0)
  })

  it('a Skip as the last card goes out and ends the round', () => {
    const sk = skip()
    const s = extra([sk])
    s.players[0].laid = 0
    const after = run(s, { type: 'discard', cardId: sk.id })
    expect(after.status).not.toBe('playing')
    expect(after.roundResult?.winner).toBe(0)
  })

  it('the normal rule is unchanged when the rule is off', () => {
    const sk = skip()
    const s = craftedGame([sk, ...nums(1, 2, 3)], { setups: THREE_PLAYERS })
    const after = run(s, { type: 'discard', cardId: sk.id, skipTarget: 1 })
    expect(after.current).toBe(2)
  })
})

describe('bots with the extra turn rule', () => {
  for (const players of [2, 3, 4]) {
    it(`finish ${players} player games`, () => {
      for (let seed = 1; seed <= 12; seed++) {
        const setups = Array.from({ length: players }, (_, i) => ({ name: `Bot ${i}`, isBot: true }))
        let s = createGame(setups, seed, 'classic', 'classic', { skipExtraTurn: true })
        let r = seed >>> 0
        const random = () => {
          const [x, nx] = nextRandom(r)
          r = nx
          return x
        }
        const bots = setups.map(() => createBot('expert', random))
        let guard = 0
        while (s.status !== 'gameOver' && guard++ < 20000) {
          if (s.status === 'roundOver') {
            s = nextRound(s)
            continue
          }
          s = run(s, bots[s.current].chooseAction(s))
        }
        expect(s.status).toBe('gameOver')
      }
    })
  }
})

