import bawalSabihinArt from '../assets/cards/bawal-sabihin.jpg'
import noTouchingLipsArt from '../assets/cards/no-touching-lips.jpg'
import pinoyHenyoArt from '../assets/cards/pinoy-henyo.jpg'
import sabayPoseArt from '../assets/cards/sabay-pose.jpg'
import tumpaknersArt from '../assets/cards/tumpakners.jpg'

export type GameArtId =
  | 'no-touching-lips'
  | 'tumpakners'
  | 'pinoy-henyo'
  | 'sabay-pose'
  | 'bawal-sabihin'

export interface CardArtEntry {
  readonly id: GameArtId
  readonly number: string
  readonly src: string
  readonly label: string
}

export const CARD_ART: Record<GameArtId, CardArtEntry> = {
  'no-touching-lips': {
    id: 'no-touching-lips',
    number: '01',
    src: noTouchingLipsArt,
    label: 'No Touching Lips',
  },
  tumpakners: {
    id: 'tumpakners',
    number: '02',
    src: tumpaknersArt,
    label: 'Tumpakners',
  },
  'pinoy-henyo': {
    id: 'pinoy-henyo',
    number: '03',
    src: pinoyHenyoArt,
    label: 'Pinoy Henyo',
  },
  'sabay-pose': {
    id: 'sabay-pose',
    number: '04',
    src: sabayPoseArt,
    label: 'Sabay Pose',
  },
  'bawal-sabihin': {
    id: 'bawal-sabihin',
    number: '05',
    src: bawalSabihinArt,
    label: 'Bawal Sabihin',
  },
}
