/**
 * The landing page demo video ("See it in action"). Set ONE source:
 *
 * - A video file (`src`): self-hosted (public/media/...) or a Cloudinary delivery URL. It plays in
 *   a native <video playsinline> with controls, so no third-party player script loads.
 * - YouTube: set `youtubeId` (the part after `v=`). The youtube-nocookie embed only loads after
 *   the visitor presses play.
 *
 * `autoplay` (files only): starts muted and looping once the video scrolls into view, pauses when
 * it leaves; visitors unmute with the controls. Never plays sound by itself, and visitors who
 * prefer reduced motion get the poster and a play button instead.
 *
 * With no source, the section shows the poster with "Video coming soon" and no play button.
 */
export interface DemoVideo {
  src: string
  youtubeId: string
  poster: string
  title: string
  caption: string
  /** Display length, e.g. "0:45"; empty hides it. */
  duration: string
  autoplay: boolean
  /** The video's shape: 'wide' (16:9) or 'square' (1:1, shown narrower so it isn't huge). */
  shape: 'wide' | 'square'
}

/**
 * Cloudinary video "KEDAK_ADS_vwuwgr" (cloud dihwzqias), resized to 1280px wide with automatic
 * quality: about 2.6 MB instead of the 56 MB original. Change the transformation, not the file.
 */
const CLOUDINARY_VIDEO =
  'https://res.cloudinary.com/dihwzqias/video/upload/q_auto,w_1280/KEDAK_ADS_vwuwgr.mp4'
/** A still from the same video (2 s in: the card on the NFC antenna), square like the video. */
const CLOUDINARY_POSTER =
  'https://res.cloudinary.com/dihwzqias/video/upload/so_2,w_1280,q_auto/KEDAK_ADS_vwuwgr.jpg'

export const DEMO_VIDEO: DemoVideo = {
  src: CLOUDINARY_VIDEO,
  youtubeId: '',
  // public/media/kedak-tap-demo.jpg is the 16:9 "how it works" cover (YouTube, social, a wide video).
  poster: CLOUDINARY_POSTER,
  title: 'Kedak card demo',
  caption: 'A tap on the phone, the profile opens, the contact is saved.',
  duration: '',
  autoplay: true,
  shape: 'square',
}
