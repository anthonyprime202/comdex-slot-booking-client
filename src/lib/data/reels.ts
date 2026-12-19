import mapping from '../../assets/thumbnails/mappings.txt?raw'
import type { Reel } from '../types'

const thumbnails = import.meta.glob('../../assets/thumbnails/*.jpg', {
  eager: true,
  import: 'default',
  query: '?url',
}) as Record<string, string>

const brands = {
  Comdex: { brand: 'COMDEX Reach', filePrefix: 'Comdex', tone: 0 },
  'Jindal Steel': { brand: 'JSTL', filePrefix: 'Jindal_Steel_Tubes_Ltd', tone: 1 },
  Sarswati: { brand: 'Saraswati Wire', filePrefix: 'Saraswati_Wire', tone: 2 },
  'Deepak Iron': { brand: 'Deepak Iron Store', filePrefix: 'Deepak_Iron_Store', tone: 3 },
}

export const filters = ['All', ...Object.values(brands).map(({ brand }) => brand)]

const mappedReels = mapping.trim().split(/\r?\n/).filter(line => line.trim()).flatMap(line => {
  const [label, url] = line.trim().split(' - ')
  const [name, views] = label.split('_')
  const { brand, filePrefix, tone } = brands[name as keyof typeof brands]
  const id = new URL(url).pathname.split('/').filter(Boolean).at(-1)!
  const viewLabel = views.toUpperCase()
  const thumbnail = thumbnails[`../../assets/thumbnails/${filePrefix}_${viewLabel}_views_thumb.jpg`]
  if (!thumbnail) return []
  return [{ id, brand, url, thumbnail, views: viewLabel, tone, viewsInThousands: Number.parseInt(views, 10) }]
})

export const reels: Reel[] = mappedReels.sort((a, b) => b.viewsInThousands - a.viewsInThousands)
