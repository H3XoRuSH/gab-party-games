export interface DeckCard {
  readonly id: string
  readonly deckId: string
  readonly deckLabel: string
  readonly word: string
  readonly artist?: string
  readonly forbidden?: readonly string[]
  readonly videoId?: string
}

export interface DeckDefinition {
  readonly id: string
  readonly label: string
  readonly description: string
  readonly defaultEnabled: boolean
  readonly cards: readonly DeckCard[]
}
