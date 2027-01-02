import type { ApiResource } from '@au/vue-api';
import { createContextAccessors } from '@au/vue-utilities';
import type { App, InjectionKey } from 'vue';
import type {
    ContentRelationshipAttributes,
    ContentRelationshipDataModel,
} from './models/ContentRelationshipDataModel';
import type {
    ContentRelationshipTypeSettingsAttributes,
    ContentRelationshipTypeSettingsDataModel,
    DefaultRelationshipTypesAttributes,
    DefaultRelationshipTypesDataModel,
    ListedContentRelationship,
    SettingDataModelFactory,
} from './types';

// ~ The plugin's context, apart from the plugin, which imports the components that use it

/**
 * The key the relationship type settings are kept at, wherever a storage package keeps them (user
 * meta, a site option), as yii2-content-record-relationship's
 * `AbstractContentRelationshipTypeHelper::KEY`.
 */
export const CONTENT_RELATIONSHIP_TYPE_SETTINGS_KEY = 'content/relationshipTypes';

/**
 * The key the default relationship types are kept at, wherever a storage package keeps them, as
 * yii2-content-record-relationship's `AbstractContentRelationshipTypeHelper::DEFAULT_KEY`.
 */
export const DEFAULT_RELATIONSHIP_TYPES_KEY = 'content/defaultRelationshipIdForContentType';

/**
 * The content record relationship context.
 */
export interface ContentRecordRelationshipContext {
    /**
     * The API resource for content relationships (`{apiBaseUrl}/content-relationships`).
     */
    readonly relationshipResource: ApiResource<ContentRelationshipAttributes>;

    /**
     * Loads every relationship of an entry, read from its side.
     * @param contentId The entry
     * @param options `signal` to cancel the request
     * @returns The relationships, as the API lists them
     */
    listContentRelationships(
        contentId: number,
        options?: { signal?: AbortSignal }
    ): Promise<ListedContentRelationship[]>;

    /**
     * Creates a data model for a relationship.
     * @param attributes A saved relationship's attributes, or nothing for a new one
     * @returns The data model
     */
    createContentRelationshipDataModel(
        attributes?: ContentRelationshipAttributes
    ): ContentRelationshipDataModel;

    /**
     * Sets where the relationship type settings are kept: a storage package's plugin calls it,
     * e.g. vue-content-record-relationship-user-meta's. Null takes it away.
     * @param factory Makes a new data model for the settings
     * @typeParam A The data model's attributes: the settings' `value` and its own (e.g. `key`)
     */
    setContentRelationshipTypeSettingsDataModel<
        A extends ContentRelationshipTypeSettingsAttributes,
    >(
        factory: SettingDataModelFactory<A> | null
    ): void;

    /**
     * @returns A new data model for the relationship type settings, not loaded yet; null when no
     * storage is set (then every type is offered, and the settings box doesn't show)
     */
    createContentRelationshipTypeSettingsDataModel(): ContentRelationshipTypeSettingsDataModel | null;

    /**
     * Sets where the default relationship types are kept. Null takes it away.
     * @param factory Makes a new data model for them
     * @typeParam A The data model's attributes: the defaults' `value` and its own
     */
    setDefaultRelationshipTypesDataModel<A extends DefaultRelationshipTypesAttributes>(
        factory: SettingDataModelFactory<A> | null
    ): void;

    /**
     * @returns A new data model for the default relationship types, not loaded yet; null when no
     * storage is set (then a new relationship only starts with a type when one is offered, and
     * the settings box doesn't show)
     */
    createDefaultRelationshipTypesDataModel(): DefaultRelationshipTypesDataModel | null;
}

/**
 * Injection key for the content record relationship context.
 */
export const CONTENT_RECORD_RELATIONSHIP_INJECTION_KEY: InjectionKey<ContentRecordRelationshipContext> =
    Symbol('vue-content-record-relationship');

const contextAccessors = createContextAccessors<ContentRecordRelationshipContext>(
    CONTENT_RECORD_RELATIONSHIP_INJECTION_KEY,
    'vue-content-record-relationship',
    'createContentRecordRelationshipPlugin()'
);

/**
 * The content record relationship context, inside a component's `setup()`.
 * @returns The context
 */
export const useContentRecordRelationshipContext: () => ContentRecordRelationshipContext =
    contextAccessors.use;

/**
 * The content record relationship context of an app, for another package's plugin.
 * @param app The app
 * @returns The context
 */
export const getContentRecordRelationshipContext: (app: App) => ContentRecordRelationshipContext =
    contextAccessors.get;
