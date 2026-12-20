import type { ApiResource } from '@au/vue-api';
import { VueDataModel } from '@au/vue-data-model';
import type { ListedContentRelationship } from '../types';

/**
 * Which end of a relationship an entry is: `a` reads the type's name from it ("led to"), `b` its
 * inverse name ("grew out of").
 */
export type RelationshipSide = 'a' | 'b';

/**
 * A content relationship's attributes, as the API saves them.
 */
export interface ContentRelationshipAttributes {
    id: number | null;
    content_id_a: number | null;
    content_id_b: number | null;
    record_relationship_type_id: number | null;
    note: string | null;
    create_time: string | null;
}

/**
 * A content relationship: content A relates to content B in the way its relationship type names
 * (B relates to A by the type's inverse name). Once it's saved its entries can't change, only its
 * type, its note and which end each entry is (A and B swapped).
 */
export class ContentRelationshipDataModel extends VueDataModel<ContentRelationshipAttributes> {
    private readonly apiResource: ApiResource<ContentRelationshipAttributes>;

    /**
     * @param apiResource The relationships API resource
     * @param attributes A saved relationship's attributes, or nothing for a new one
     */
    constructor(
        apiResource: ApiResource<ContentRelationshipAttributes>,
        attributes?: ContentRelationshipAttributes
    ) {
        super(attributes ?? ContentRelationshipDataModel.defaults());
        this.apiResource = apiResource;
    }

    /**
     * @returns A new relationship's attributes
     */
    static defaults(): ContentRelationshipAttributes {
        return {
            id: null,
            content_id_a: null,
            content_id_b: null,
            record_relationship_type_id: null,
            note: null,
            create_time: null,
        };
    }

    /**
     * The record's attributes out of a row of the API's list, which adds how it reads from the
     * entry it was listed for (`isInverse`, `label`, `otherContent`).
     * @param listed A row of the API's list
     * @returns The attributes
     */
    static attributesFromListed(listed: ListedContentRelationship): ContentRelationshipAttributes {
        return {
            id: listed.id,
            content_id_a: listed.content_id_a,
            content_id_b: listed.content_id_b,
            record_relationship_type_id: listed.record_relationship_type_id,
            note: listed.note,
            create_time: listed.create_time,
        };
    }

    override get attributeDefaults(): ContentRelationshipAttributes {
        return ContentRelationshipDataModel.defaults();
    }

    override get attributeLabels() {
        return {
            content_id_a: 'Content',
            content_id_b: 'Related Content',
            record_relationship_type_id: 'Relationship Type',
            note: 'Note',
        };
    }

    override isAttributeRequired(attribute: keyof ContentRelationshipAttributes & string): boolean {
        return ['content_id_a', 'content_id_b', 'record_relationship_type_id'].includes(attribute);
    }

    override get resource(): ApiResource<ContentRelationshipAttributes> {
        return this.apiResource;
    }

    /**
     * @param contentId An entry
     * @returns Which end the entry is: `b` when it's content B (and not also A)
     */
    sideOf(contentId: number): RelationshipSide {
        return this.attributes.content_id_b === contentId &&
            this.attributes.content_id_a !== contentId
            ? 'b'
            : 'a';
    }

    /**
     * Sets both ends from one entry's side: `a` makes it content A, `b` content B.
     * @param contentId The entry the relationship is read from
     * @param side Which end it is
     * @param otherContentId The entry at the other end, or null while none is chosen
     */
    setEnds(contentId: number, side: RelationshipSide, otherContentId: number | null): void {
        this.attributes.content_id_a = side === 'b' ? otherContentId : contentId;
        this.attributes.content_id_b = side === 'b' ? contentId : otherContentId;
    }
}
