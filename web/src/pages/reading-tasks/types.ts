export type DraftFields = { title: string; requirements: string; content: string }

export function toDraftFields(draft: { title: string; requirements?: string | null; content?: string }): DraftFields {
  return {
    title: draft.title,
    requirements: draft.requirements ?? '',
    content: draft.content ?? '',
  }
}
