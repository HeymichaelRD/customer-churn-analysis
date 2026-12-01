import { existsSync, readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { definePreparserSetup } from '@slidev/types'

/** Pone el guion (guion.md, que no se sube a GitHub) en las notas del modo presentador.
 *  Solo con "npm run dev": la versión publicada nunca lo incluye. */
export default definePreparserSetup(({ filepath, mode }) => [{
  async transformNote(note, frontmatter) {
    const file = join(dirname(filepath), 'guion.md')
    if (mode !== 'dev' || !frontmatter.guion || !existsSync(file)) return note
    const parts = readFileSync(file, 'utf8').replace(/\r/g, '').split(/^## /m).slice(1)
    const part = parts.find((p) => p.startsWith(`${frontmatter.guion}:`))
    return part?.slice(part.indexOf('\n')).trim() ?? note
  },
}])
