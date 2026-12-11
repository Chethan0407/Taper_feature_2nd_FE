/**
 * Landing-page demo video. Set VITE_DEMO_VIDEO_URL at build time to any of:
 *   https://youtu.be/ID · https://www.youtube.com/watch?v=ID   (embedded via youtube-nocookie)
 *   https://www.loom.com/share/ID
 *   https://vimeo.com/ID
 *   /product/demo.mp4  or any https://…/file.mp4|webm          (native player)
 * Unset → the video block is hidden (no broken player on the page).
 */
export type DemoVideo =
  | { kind: 'embed'; src: string }
  | { kind: 'file'; src: string; poster?: string }
  | null

export function resolveDemoVideo(raw: string | undefined, poster?: string): DemoVideo {
  const url = (raw || '').trim()
  if (!url) return null
  if (/\.(mp4|webm|mov)(\?.*)?$/i.test(url)) return { kind: 'file', src: url, poster: poster || undefined }
  let m = url.match(/(?:youtu\.be\/|youtube\.com\/(?:watch\?v=|embed\/|shorts\/))([\w-]{6,})/)
  if (m) return { kind: 'embed', src: `https://www.youtube-nocookie.com/embed/${m[1]}?rel=0&modestbranding=1` }
  m = url.match(/loom\.com\/(?:share|embed)\/([\w-]+)/)
  if (m) return { kind: 'embed', src: `https://www.loom.com/embed/${m[1]}?hide_owner=true&hideEmbedTopBar=true` }
  m = url.match(/vimeo\.com\/(?:video\/)?(\d+)/)
  if (m) return { kind: 'embed', src: `https://player.vimeo.com/video/${m[1]}?dnt=1` }
  return null // unknown host: don't embed arbitrary pages
}
