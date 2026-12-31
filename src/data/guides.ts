import type { GameArtId } from './cardArt'

interface Guide {
  goal: string
  players: string
  tip: string
  steps: [string, string, string]
  example: string
}

export const guides: Record<GameArtId, Guide> = {
  'no-touching-lips': {
    goal: 'Say the word without letting your lips touch.',
    players: '2+ players',
    tip: 'Mark P, B and M to spot tricky sounds.',
    steps: [
      'Choose Group Stage or Finals and roll a word.',
      'One player says the word while the others watch their lips.',
      'Score a point if the word is clear and the lips stay apart. Switch players.',
    ],
    example: 'Try saying "banana" with your lips apart, even on the B.',
  },
  tumpakners: {
    goal: 'Give the same answer as your partner.',
    players: '2+ players',
    tip: 'Pick a partner and count down together.',
    steps: [
      'Roll a category and read it to both players.',
      'Think of an answer in secret. Count down from three.',
      'Say your answers together. Score one point for a match.',
    ],
    example: 'For "Pizza ingredient", both players say "cheese" and score a point.',
  },
  'pinoy-henyo': {
    goal: 'Guess the secret word by asking questions.',
    players: '2+ players',
    tip: 'Keep the screen facing away from the guesser.',
    steps: [
      'Roll a word in secret. Use Forehead Mode to show it to the group.',
      'Tap Start. The guesser asks questions and the group answers yes, no or maybe.',
      'Tap Got It! on a correct guess to save the time. Switch roles and try to beat it.',
    ],
    example: 'For "dog", ask "Is it an animal?" and then "Does it bark?"',
  },
  'sabay-pose': {
    goal: 'Strike the same pose as your partner.',
    players: '2+ players',
    tip: 'Stand back to back so nobody can peek.',
    steps: [
      'Roll a pose and read the prompt aloud.',
      'Stand back to back and count down from three.',
      'Freeze in position and compare poses. A matching pair earns one point.',
    ],
    example: 'For "Bowling", both players mime releasing a ball.',
  },
  'bawal-sabihin': {
    goal: 'Describe a word without using the five forbidden words.',
    players: '2+ players',
    tip: 'Only the clue giver should see the card.',
    steps: [
      'Choose a clue giver and roll a card out of sight of the guessers.',
      'Describe the answer without saying it or any of the five forbidden words.',
      'Score one point for a correct guess. Skip the card if a forbidden word slips out.',
    ],
    example: 'For "umbrella", if "rain" is forbidden, try "You open it over your head."',
  },
  'blind-karaoke': {
    goal: 'Sing the song you draw from memory.',
    players: '1+ players',
    tip: 'Choose your music in Decks before you roll.',
    steps: [
      'Pick your decks and decide who sings first.',
      'Roll a song and sing the chorus without reading the lyrics.',
      'Earn a point for finishing the chorus from memory. Pass the phone.',
    ],
    example: 'If you draw a song you know, sing the chorus and let the group check it.',
  },
  'starts-with': {
    goal: 'Build a word or phrase from the prompt.',
    players: '2+ players',
    tip: 'Take turns and try not to repeat an answer.',
    steps: [
      'Roll a word and read it aloud.',
      'Go around the group. Each answer must start with the word on screen.',
      'Score one point for each new answer. Roll again when someone gets stuck.',
    ],
    example: 'For "Air", try "airplane", "air conditioning" or "air guitar".',
  },
}
