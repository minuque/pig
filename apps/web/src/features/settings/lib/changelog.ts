export interface ChangelogSection {
  title: string
  items: string[]
}

export interface ChangelogEntry {
  version: string
  date?: string
  sections: ChangelogSection[]
}

export function parseChangelog(markdown: string): ChangelogEntry[] {
  const entries: ChangelogEntry[] = []
  let entry: ChangelogEntry | undefined
  let section: ChangelogSection | undefined

  for (const line of markdown.split(/\r?\n/)) {
    const release = /^##\s+v?(\S+)(?:\s+-\s+(.+))?$/.exec(line)

    if (release?.[1]) {
      entry = { version: release[1], sections: [] }

      if (release[2]) entry.date = release[2].trim()
      entries.push(entry)
      section = undefined
      continue
    }

    const heading = /^###\s+(.+)$/.exec(line)

    if (heading?.[1] && entry) {
      section = { title: heading[1].trim(), items: [] }
      entry.sections.push(section)
      continue
    }

    const item = /^[-*]\s+(.+)$/.exec(line)

    if (item?.[1] && section) section.items.push(item[1].trim())
  }

  return entries
}
