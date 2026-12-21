<script setup lang="ts">
import { ref } from 'vue'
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
  const songs = new Map<string, { artist: string; videoId?: string }>()
  for (const line of raw.split(/\r?\n/)) {
    const [title, artist, videoId] = line.split('|').map((field) => field.trim())
    if (title && artist) songs.set(title, { artist, videoId: videoId || undefined })
  }
  return {
    id,
    label,
    description,
    defaultEnabled,
    cards: Array.from(songs, ([word, { artist, videoId }]) => ({
      id: word.toLowerCase(),
      deckId: id,
      deckLabel: label,
      word,
      artist,
      videoId,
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

const playerKey = ref(0)
</script>

<template>
  <DeckGame game="blind-karaoke" subtitle="Kantahin ang mabunot!" :decks="decks">
    <template #media="{ card, videoId }">
      <div class="player">
        <iframe
          :key="playerKey"
          :title="`${card.word} karaoke by ${card.artist}`"
          :src="`https://www.youtube.com/embed/${videoId}?playsinline=1`"
          referrerpolicy="strict-origin-when-cross-origin"
          allow="encrypted-media; fullscreen; picture-in-picture"
          allowfullscreen
        />
        <div class="video-links">
          <a
            :href="`https://www.youtube.com/watch?v=${videoId}`"
            @click="playerKey++"
            target="_blank"
            rel="noopener noreferrer"
          >Open on YouTube ↗</a>
          <a
            :href="`https://www.youtube.com/results?search_query=${encodeURIComponent(card.word + ' karaoke')}`"
            @click="playerKey++"
            target="_blank"
            rel="noopener noreferrer"
          >Other versions ↗</a>
        </div>
      </div>
    </template>
  </DeckGame>
</template>

<style scoped>
.player {
  width: 100%;
  text-align: center;
  font-size: 0.85rem;
}

.player iframe {
  display: block;
  width: 100%;
  aspect-ratio: 16 / 9;
  min-height: 200px;
  background: #000;
  border: 0;
}

.video-links {
  display: flex;
  justify-content: space-evenly;
  gap: 8px;
}

.video-links a {
  display: inline-block;
  padding: 14px 0;
  color: var(--accent-mark);
}
</style>
