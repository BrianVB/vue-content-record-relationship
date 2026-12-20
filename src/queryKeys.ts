/**
 * TanStack query keys of vue-content-record-relationship's queries. Everything starts with
 * `['contentRecordRelationship']`.
 */
export const contentRecordRelationshipQueryKeys = {
    /**
     * Every entry's relationships: an add, save or remove marks them all stale, since it changes
     * two entries' lists.
     * @returns The key
     */
    allRelationships: () => ['contentRecordRelationship', 'relationships'] as const,

    /**
     * One entry's relationships, read from its side.
     * @param contentId The entry
     * @returns The key
     */
    relationships: (contentId: number) =>
        ['contentRecordRelationship', 'relationships', String(contentId)] as const,

    /**
     * The relationship type settings, as saved: the Related Content box reads them, the settings
     * box replaces them when it saves.
     * @returns The key
     */
    relationshipTypeSettings: () =>
        ['contentRecordRelationship', 'relationshipTypeSettings'] as const,

    /**
     * The default relationship types, as saved.
     * @returns The key
     */
    defaultRelationshipTypes: () =>
        ['contentRecordRelationship', 'defaultRelationshipTypes'] as const,
};
