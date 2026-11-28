/**
 * The landing page demo video ("See it in action"). Set ONE source:
 *
 * - Self-hosted: drop the file at public/media/kedak-tap-demo.mp4 and set
 *   `src: '/media/kedak-tap-demo.mp4'` (optionally a still at public/media/kedak-tap-demo.jpg
 *   as `poster`). It plays in a native <video controls playsinline preload="none">.
 * - YouTube: set `youtubeId` (the part after `v=`). The youtube-nocookie embed only loads after
 *   the visitor presses play.
 *
 * With neither set, the section shows the poster with "Video coming soon" and no play button.
 * Never autoplays with sound.
 */
export interface DemoVideo {
  src: string
  youtubeId: string
  poster: string
  title: string
  caption: string
  /** Display length, e.g. "0:45"; empty hides it. */
  duration: string
}

export const DEMO_VIDEO: DemoVideo = {
  src: '',
  youtubeId: '',
  poster: '/media/kedak-tap-demo.jpg',
  title: 'Kedak card demo',
  caption: 'A tap on the phone, the profile opens, the contact is saved.',
  duration: '',
}
