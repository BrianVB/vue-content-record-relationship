import type { Condition, ConditionalSetting } from '@au/vue-conditional-settings';
import type { VueDataModel } from '@au/vue-data-model';

/**
 * One content relationship type setting: a relationship type, and the content its conditions say
 * it's offered for (none: all content). The `content/relationshipTypes` setting is a list of
 * these.
 */
export interface ContentRelationshipTypeSetting extends ConditionalSetting {
    /** The relationship type; null only while a new setting has none to choose */
    relationshipTypeId: number | null;
    /** Any of them matching offers the type for the content; none: all content */
    conditions?: Condition[];
}

/**
 * The default relationship type of each content type, by its ID (`{ journal: 2 }`): the type a
 * new relationship starts with. A content type without one is left out.
 */
export type DefaultRelationshipTypeIds = Record<string, number>;

/**
 * What a data model for the relationship type settings needs: the settings as its `value`, null
 * while nothing is saved. A meta or site option record (`{ key, value }`) has it; its other
 * attributes are its own.
 */
export interface ContentRelationshipTypeSettingsAttributes {
    /** The settings */
    value: ContentRelationshipTypeSetting[] | null;
}

/**
 * What a data model for the default relationship types needs: them as its `value`, null while
 * nothing is saved.
 */
export interface DefaultRelationshipTypesAttributes {
    /** The defaults, by content type */
    value: DefaultRelationshipTypeIds | null;
}

/**
 * A data model for the relationship type settings, from wherever the app keeps them (e.g.
 * vue-user-meta's `UserMetaDataModel`): loaded with its own primary key, edited, and saved. The
 * boxes only use its `value`.
 */
export type ContentRelationshipTypeSettingsDataModel =
    VueDataModel<ContentRelationshipTypeSettingsAttributes>;

/**
 * A data model for the default relationship types, from wherever the app keeps them.
 */
export type DefaultRelationshipTypesDataModel = VueDataModel<DefaultRelationshipTypesAttributes>;

/**
 * Makes a new data model for a setting, not loaded yet, with its primary key set (a meta record's
 * key is known before it's saved). Set by the package that keeps the settings.
 * @typeParam A The data model's attributes: the setting's `value` and its own
 */
export type SettingDataModelFactory<A extends { value: unknown }> = () => VueDataModel<A>;

/**
 * The entry at the other end of a relationship, as the relationships API lists it.
 */
export interface RelatedContent {
    id: number;
    /** Its content type's ID */
    type: string;
    /** Its content type's plural label, as the server knows it */
    typeLabel: string;
    name: string;
}

/**
 * A relationship as the API lists it for one entry: the record, and how it reads from that entry.
 */
export interface ListedContentRelationship {
    id: number;
    content_id_a: number;
    content_id_b: number;
    record_relationship_type_id: number;
    note: string | null;
    create_time: string | null;
    /** Whether the entry is content B, so the type's inverse name says how it relates */
    isInverse: boolean;
    /** How the entry relates to the other: the type's name, or its inverse name */
    label: string;
    /** The entry at the other end */
    otherContent: RelatedContent;
}
