<script setup lang="ts">
import DeckGame from '../components/DeckGame.vue'
import type { DeckDefinition, DeckCard } from '../data/decks'
import balitaSpicyRaw from '../data/bawal-sabihin/balita-spicy.txt?raw'
import classicPinoyRaw from '../data/bawal-sabihin/classic-pinoy.txt?raw'
import modernPhRaw from '../data/bawal-sabihin/modern-ph.txt?raw'
import paskuhanReunionRaw from '../data/bawal-sabihin/paskuhan-reunion.txt?raw'
import showbizMemesRaw from '../data/bawal-sabihin/showbiz-memes.txt?raw'

type DeckId =
  | 'classicPinoy'
  | 'modernPh'
  | 'showbizMemes'
  | 'balitaSpicy'
  | 'paskuhanReunion'

function parseTabooDeck(raw: string, deckId: DeckId, deckLabel: string): DeckCard[] {
  const seen = new Set<string>()
  const cards: DeckCard[] = []

  for (const rawLine of raw.split(/\r?\n/)) {
    const line = rawLine.trim()
    if (!line) continue
    const sepIndex = line.indexOf('|')
    if (sepIndex === -1) continue

    const word = line.slice(0, sepIndex).trim()
    const forbiddenRaw = line.slice(sepIndex + 1).trim()
    if (!word || !forbiddenRaw) continue

    const key = word.toLowerCase()
    if (seen.has(key)) continue

    const forbidden = forbiddenRaw
      .split(',')
      .map((item) => item.trim())
      .filter((item) => item.length > 0)

    if (forbidden.length === 0) continue

    seen.add(key)
    cards.push({
      id: `${deckId}:${word}`,
      deckId,
      deckLabel,
      word,
      forbidden,
    })
  }

  return cards
}

const DECKS: readonly DeckDefinition[] = [
  {
    id: 'classicPinoy',
    label: 'Classic Pinoy',
    description: 'Timeless food, places, traditions, and everyday Pinoy staples.',
    defaultEnabled: true,
    cards: parseTabooDeck(classicPinoyRaw, 'classicPinoy', 'Classic Pinoy'),
  },
  {
    id: 'modernPh',
    label: 'Modern PH',
    description: '2024–2026 trends, P-Pop, lifestyle hobbies, PH apps, and slang.',
    defaultEnabled: true,
    cards: parseTabooDeck(modernPhRaw, 'modernPh', 'Modern PH'),
  },
  {
    id: 'showbizMemes',
    label: 'Showbiz & Memes',
    description: 'Pinoy TV, teleserye tropes, viral TikTok clips, and pop-culture lore.',
    defaultEnabled: false,
    cards: parseTabooDeck(showbizMemesRaw, 'showbizMemes', 'Showbiz & Memes'),
  },
  {
    id: 'balitaSpicy',
    label: 'Balita & Spicy PH',
    description: 'Opt-in barkada pack: light PH news satire, civic memes, and office chaos.',
    defaultEnabled: false,
    cards: parseTabooDeck(balitaSpicyRaw, 'balitaSpicy', 'Balita & Spicy PH'),
  },
  {
    id: 'paskuhanReunion',
    label: 'Paskuhan & Reunion',
    description: 'Noche Buena, Simbang Gabi, exchange gifts, and classic Tita questions.',
    defaultEnabled: false,
    cards: parseTabooDeck(paskuhanReunionRaw, 'paskuhanReunion', 'Paskuhan & Reunion'),
  },
]
</script>

<template>
  <DeckGame game="bawal-sabihin" subtitle="I-describe, bawal ang 5 words" :decks="DECKS" />
</template>
