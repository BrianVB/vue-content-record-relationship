import { fakeResource } from '@au/vue-api/testing';
import { describe, expect, it } from 'vitest';
import {
    getDefaultRelationshipTypeId,
    getOfferedRelationshipTypes,
    getRelationshipTypeChoices,
    getRelationshipTypeIdsForContent,
    parseRelationshipTypeChoice,
} from '../src/helpers/relationshipTypes';
import { ContentRelationshipDataModel } from '../src/models/ContentRelationshipDataModel';
import type { ContentRelationshipAttributes } from '../src/models/ContentRelationshipDataModel';
import type { ContentRelationshipTypeSetting } from '../src/types';
import { DRAWS_ON, RELATIONSHIP_TYPES } from './fixtures';

/**
 * "led to" for journals, "echoes" for all content.
 */
const SETTINGS: ContentRelationshipTypeSetting[] = [
    { relationshipTypeId: 5, conditions: [{ type: { in: ['journal'] } }] },
    { relationshipTypeId: 6, conditions: [] },
];

const names = (types: { name: string | null }[]) => types.map(type => type.name);

describe('getOfferedRelationshipTypes', () => {
    it('offers every type while nothing is saved', () => {
        expect(
            names(getOfferedRelationshipTypes(RELATIONSHIP_TYPES, [], { type: 'journal' }))
        ).toEqual(['echoes', 'feeds into', 'led to']);
    });

    it("offers the types of the settings whose conditions match, in the types' order", () => {
        expect(
            names(getOfferedRelationshipTypes(RELATIONSHIP_TYPES, SETTINGS, { type: 'journal' }))
        ).toEqual(['echoes', 'led to']);
        expect(
            names(getOfferedRelationshipTypes(RELATIONSHIP_TYPES, SETTINGS, { type: 'workbook' }))
        ).toEqual(['echoes']);
    });

    it('offers none when settings are saved and none matches', () => {
        const journalsOnly = [SETTINGS[0]];
        expect(
            getOfferedRelationshipTypes(RELATIONSHIP_TYPES, journalsOnly, { type: 'workbook' })
        ).toEqual([]);
        expect(getRelationshipTypeIdsForContent(journalsOnly, { type: 'journal' })).toEqual([5]);
    });
});

describe('getDefaultRelationshipTypeId', () => {
    it('is the only type offered, whatever the default', () => {
        expect(
            getDefaultRelationshipTypeId([RELATIONSHIP_TYPES[0]], { journal: 5 }, 'journal')
        ).toBe(6);
    });

    it("is the content type's default when it's offered, else none", () => {
        expect(getDefaultRelationshipTypeId(RELATIONSHIP_TYPES, { journal: 5 }, 'journal')).toBe(5);
        expect(
            getDefaultRelationshipTypeId(RELATIONSHIP_TYPES, { journal: 5 }, 'workbook')
        ).toBeNull();
        expect(
            getDefaultRelationshipTypeId(RELATIONSHIP_TYPES.slice(0, 2), { journal: 5 }, 'journal')
        ).toBeNull();
    });
});

describe('getRelationshipTypeChoices', () => {
    it('offers each type from both sides by name, and a type without an inverse once', () => {
        expect(getRelationshipTypeChoices(RELATIONSHIP_TYPES, 'b')).toEqual([
            { value: '4:b', label: 'draws on' },
            { value: '6:b', label: 'echoes' },
            { value: '4:a', label: 'feeds into' },
            { value: '5:b', label: 'grew out of' },
            { value: '5:a', label: 'led to' },
        ]);
    });

    it("keeps a saved relationship's type that's no longer offered", () => {
        expect(
            getRelationshipTypeChoices([RELATIONSHIP_TYPES[0]], 'b', {
                relationshipTypeId: 4,
                label: 'draws on',
            })
        ).toEqual([
            { value: '4:b', label: 'draws on' },
            { value: '6:b', label: 'echoes' },
        ]);
    });

    it('reads a choice back as the type and the side', () => {
        expect(parseRelationshipTypeChoice('4:b')).toEqual({ relationshipTypeId: 4, side: 'b' });
        expect(parseRelationshipTypeChoice('6:a')).toEqual({ relationshipTypeId: 6, side: 'a' });
    });
});

describe('ContentRelationshipDataModel', () => {
    it('reads its attributes out of a listed row, and which end an entry is', () => {
        const model = new ContentRelationshipDataModel(
            fakeResource<ContentRelationshipAttributes>(),
            ContentRelationshipDataModel.attributesFromListed(DRAWS_ON)
        );
        expect(model.attributes).toEqual({
            id: 29,
            content_id_a: 130,
            content_id_b: 111,
            record_relationship_type_id: 4,
            note: 'From the list',
            create_time: '2026-12-20T04:19:02Z',
        });
        expect(model.sideOf(111)).toBe('b');
        expect(model.sideOf(130)).toBe('a');
    });

    it('sets both ends from one side', () => {
        const model = new ContentRelationshipDataModel(
            fakeResource<ContentRelationshipAttributes>()
        );
        model.setEnds(111, 'b', 130);
        expect([model.attributes.content_id_a, model.attributes.content_id_b]).toEqual([130, 111]);
        model.setEnds(111, 'a', 130);
        expect([model.attributes.content_id_a, model.attributes.content_id_b]).toEqual([111, 130]);
    });
});
