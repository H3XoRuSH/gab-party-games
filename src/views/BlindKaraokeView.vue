<script setup lang="ts">
import DeckGame from '../components/DeckGame.vue'
import type { DeckDefinition } from '../data/decks'
import classics from '../data/blind-karaoke/opm-classics.txt?raw'
import modern from '../data/blind-karaoke/modern-opm.txt?raw'
import ballads from '../data/blind-karaoke/power-ballads.txt?raw'
import pop from '../data/blind-karaoke/pop-throwbacks.txt?raw'
import party from '../data/blind-karaoke/party-hits.txt?raw'

function songDeck(
  id: string,
  label: string,
  description: string,
  raw: string,
  defaultEnabled = false,
): DeckDefinition {
  const songs = new Map<string, string>()
  for (const line of raw.split(/\r?\n/)) {
    const [title, artist] = line.split('|').map((field) => field.trim())
    if (title && artist) songs.set(title, artist)
  }
  return {
    id,
    label,
    description,
    defaultEnabled,
    cards: Array.from(songs, ([word, artist]) => ({
      id: word.toLowerCase(),
      deckId: id,
      deckLabel: label,
      word,
      artist,
    })),
  }
}

const decks = [
  songDeck('classics', 'OPM Classics', 'Pinoy rock, love songs, and videoke favorites.', classics, true),
  songDeck('modern', 'Modern OPM', 'P-pop, indie hits, and hugot songs.', modern, true),
  songDeck('ballads', 'Power Ballads', 'Big choruses and high notes for the biritera.', ballads),
  songDeck('pop', 'Pop Throwbacks', 'Pop and rock sing-alongs from the ’90s to the 2010s.', pop),
  songDeck('party', 'Party Hits', 'Dance songs for the whole barkada.', party),
]
</script>

<template>
  <DeckGame game="blind-karaoke" subtitle="Kantahin ang mabunot!" :decks="decks" />
</template>
