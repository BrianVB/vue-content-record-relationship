// ~ The test data, apart from tests/support.ts: the helpers' tests run without a DOM, and
// ~ support.ts loads components
import type { RelationshipTypeAttributes } from '@au/vue-record-relationship';
import type { ListedContentRelationship } from '../src/types';

/**
 * The user's relationship types, by name: "echoes" (no inverse), "feeds into" / "draws on" and
 * "led to" / "grew out of".
 */
export const RELATIONSHIP_TYPES: RelationshipTypeAttributes[] = [
    relationshipType(6, 'echoes', null),
    relationshipType(4, 'feeds into', 'draws on'),
    relationshipType(5, 'led to', 'grew out of'),
];

/**
 * @param id Its id
 * @param name Its name
 * @param inverseName Its inverse name
 * @returns A relationship type
 */
export function relationshipType(
    id: number,
    name: string,
    inverseName: string | null
): RelationshipTypeAttributes {
    return {
        id,
        name,
        inverse_name: inverseName,
        prevent_circular_relationships: 0,
        optimistic_lock_version: 0,
        created_by: 3,
        updated_by: 3,
        create_time: null,
        update_time: null,
    };
}

/**
 * Journal entry 111 "led to" workbook entry 128, listed from 111.
 */
export const LED_TO: ListedContentRelationship = {
    id: 28,
    content_id_a: 111,
    content_id_b: 128,
    record_relationship_type_id: 5,
    note: null,
    create_time: '2026-12-20T04:19:02Z',
    isInverse: false,
    label: 'led to',
    otherContent: {
        id: 128,
        type: 'workbook',
        typeLabel: 'Workbook Entries',
        name: 'Read the novels',
    },
};

/**
 * Workbook entry 130 "feeds into" journal entry 111, listed from 111 ("draws on"), with a note.
 */
export const DRAWS_ON: ListedContentRelationship = {
    id: 29,
    content_id_a: 130,
    content_id_b: 111,
    record_relationship_type_id: 4,
    note: 'From the list',
    create_time: '2026-12-20T04:19:02Z',
    isInverse: true,
    label: 'draws on',
    otherContent: {
        id: 130,
        type: 'workbook',
        typeLabel: 'Workbook Entries',
        name: 'Fix the gutters',
    },
};
