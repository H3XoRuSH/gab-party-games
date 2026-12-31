# Gab Party Games

A mobile-first web hub for live Filipino party games. Open it on a phone, pick a game, and start playing.

Play live at [h3xorush.github.io/gab-party-games](https://h3xorush.github.io/gab-party-games/).

## Games

- **No Touching Lips**: Say a Filipino word out loud without letting your lips touch. Includes Group Stage and Finals decks.
- **Tumpakners**: Match answers with a partner for a Filipino or Taglish category prompt.
- **Pinoy Henyo**: Classic *Oo, Hindi, o Pwede* Filipino guessing game with a Halo-Halo word deck, Forehead Mode, and round time tracking.
- **Sabay Pose**: Roll a Halo-Halo action or character prompt and strike a matching pose together on 3-2-1.
- **Bawal Sabihin**: Pinoy Taboo word game with 5 toggleable decks (Classic Pinoy, Modern PH, Showbiz & Memes, Balita & Spicy PH, and Paskuhan & Reunion) and 5 Taglish forbidden words per card.
- **Blind Karaoke** shows a random song title and artist from five selectable decks without repeats until reset.
- **Starts With** draws a starting word without repeats. For "Fire," players might say "firetruck" or "fire station." The host judges answers.

## Tech Stack

Vue 3, TypeScript, Vue Router, and Vite, deployed to GitHub Pages with GitHub Actions.

## Getting Started

Requires Node.js 20+.

```bash
git clone https://github.com/H3XoRuSH/gab-party-games.git
cd gab-party-games
npm install
npm run dev
```

| Script | Purpose |
| ------ | ------- |
| `npm run dev` | Start the local dev server |
| `npm run typecheck` | Run TypeScript checks |
| `npm run build` | Type-check and build for production |
| `npm run preview` | Preview the production build |

## Adding Prompts or Games

- **Prompts**: Edit the `.txt` files in `src/data/` (one entry per line).
- **New games**: Add a view in `src/views/`, register its route in `src/router/index.ts`, list it in `src/views/HomeView.vue`, and add its slug to `STATIC_ROUTES` in `vite.config.ts`.

## Credits

Game icons by [Lorc](https://lorcblog.blogspot.com/) and [Delapouite](https://delapouite.com/) via [Game-icons.net](https://game-icons.net/), licensed under [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/).

## Contributing & Support

Issues and pull requests are welcome. If you enjoy the games, you can [buy me a coffee on Ko-fi](https://ko-fi.com/gabsamonte).
