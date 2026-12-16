import { startupIdeas } from './startupIdeas.js'

export const ideaPageMetadata = Object.fromEntries(
  startupIdeas.map(({ slug, title, problem }) => [
    `/ideas/${slug}`,
    { title: `${title} — Startup Idea | Tenor`, description: problem },
  ]),
)
