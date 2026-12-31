// Open-source SVG icons from Game-icons.net (CC BY 3.0):
// - bawal-sabihin: "Mute" by Delapouite
// - no-touching-lips: "Sharp lips" by Lorc
// - pinoy-henyo: "Idea" by Delapouite
// - sabay-pose: "Body balance" by Delapouite
// - tumpakners: "Telepathy" by Lorc
import blindKaraokeArt from '../assets/cards/blind-karaoke.svg'
import bawalSabihinArt from '../assets/cards/bawal-sabihin.svg'
import noTouchingLipsArt from '../assets/cards/no-touching-lips.svg'
import pinoyHenyoArt from '../assets/cards/pinoy-henyo.svg'
import sabayPoseArt from '../assets/cards/sabay-pose.svg'
import startsWithArt from '../assets/cards/starts-with.svg'
import tumpaknersArt from '../assets/cards/tumpakners.svg'

export type GameArtId =
  | 'no-touching-lips'
  | 'tumpakners'
  | 'pinoy-henyo'
  | 'sabay-pose'
  | 'bawal-sabihin'
  | 'blind-karaoke'
  | 'starts-with'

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
  'blind-karaoke': {
    id: 'blind-karaoke',
    number: '06',
    src: blindKaraokeArt,
    label: 'Blind Karaoke',
  },
  'starts-with': {
    id: 'starts-with',
    number: '07',
    src: startsWithArt,
    label: 'Starts With',
  },
}
