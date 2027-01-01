import { getApiContext } from '@au/vue-api';
import { getBlockRegistry } from '@au/vue-block';
import type { BlockEntries } from '@au/vue-block';
import type { ContentFormScope } from '@au/vue-content';
import { CONTENT_SETTINGS_BLOCK_NODE } from '@au/vue-content-settings';
import { shallowRef } from 'vue';
import type { App, Plugin } from 'vue';
import ContentRelationshipsBox from './components/ContentRelationshipsBox.vue';
import ContentRelationshipTypeSettingsBox from './components/ContentRelationshipTypeSettingsBox.vue';
import DefaultRelationshipTypesSettingsBox from './components/DefaultRelationshipTypesSettingsBox.vue';
import { CONTENT_RECORD_RELATIONSHIP_INJECTION_KEY } from './context';
import type { ContentRecordRelationshipContext } from './context';
import { ContentRelationshipDataModel } from './models/ContentRelationshipDataModel';
import type { ContentRelationshipAttributes } from './models/ContentRelationshipDataModel';
import type {
    ContentRelationshipTypeSettingsAttributes,
    DefaultRelationshipTypesAttributes,
    ListedContentRelationship,
    SettingDataModelFactory,
} from './types';

/**
 * Options for {@link createContentRecordRelationshipPlugin}.
 */
export interface ContentRecordRelationshipPluginOptions {
    /**
     * Base URL of the content relationships API. Defaults to
     * `/content-record-relationship/api/v1`.
     */
    apiBaseUrl?: string;

    /**
     * Makes the relationship type settings' data model, if the app sets it here rather than
     * through a storage package's plugin.
     */
    relationshipTypeSettingsDataModel?: SettingDataModelFactory<ContentRelationshipTypeSettingsAttributes>;

    /**
     * Makes the default relationship types' data model, if the app sets it here.
     */
    defaultRelationshipTypesDataModel?: SettingDataModelFactory<DefaultRelationshipTypesAttributes>;
}

/**
 * The save page's Related Content box (`contentFormLeftCol`, after the text).
 */
const formEntries: BlockEntries<ContentFormScope> = {
    'related-content-box': {
        component: ContentRelationshipsBox,
        label: 'Related Content',
        props: scope => ({
            contentDataModel: scope.contentDataModel,
            contentType: scope.contentType,
        }),
        position: 30,
    },
};

/**
 * A storage's factory as the boxes see its data models: they read and change only `value`, and
 * keep the rest of the attributes as they are.
 * @param factory The storage's factory
 * @returns The same factory
 */
function asSettingFactory<A extends { value: unknown }, B extends { value: unknown }>(
    factory: SettingDataModelFactory<A> | null
): SettingDataModelFactory<B> | null {
    return factory as unknown as SettingDataModelFactory<B> | null;
}

/**
 * Creates the content record relationship plugin: how content relates to other content. It adds
 * the Related Content box to content's save page, and the relationship type settings boxes to the
 * content settings page. Install it after vue-api's plugin, vue-block, vue-content,
 * vue-record-relationship and vue-content-settings, and before the package that keeps the
 * settings.
 * @param options The API's base URL, and the settings' storage, if set here
 * @returns The plugin
 */
export function createContentRecordRelationshipPlugin(
    options: ContentRecordRelationshipPluginOptions = {}
): Plugin {
    return {
        install(app: App) {
            const apiContext = getApiContext(app);
            const baseUrl = options.apiBaseUrl ?? '/content-record-relationship/api/v1';
            const relationshipResource = apiContext.resource<ContentRelationshipAttributes>(
                baseUrl,
                'content-relationships'
            );

            // ~ Refs, so the settings boxes show when a storage package sets them
            const typeSettingsFactory =
                shallowRef<SettingDataModelFactory<ContentRelationshipTypeSettingsAttributes> | null>(
                    options.relationshipTypeSettingsDataModel ?? null
                );
            const defaultTypesFactory =
                shallowRef<SettingDataModelFactory<DefaultRelationshipTypesAttributes> | null>(
                    options.defaultRelationshipTypesDataModel ?? null
                );

            const contentRecordRelationshipContext: ContentRecordRelationshipContext = {
                relationshipResource,
                async listContentRelationships(contentId, callOptions = {}) {
                    const { body } = await apiContext.client.get<
                        ListedContentRelationship[] | null
                    >(`${baseUrl}/content-relationships`, {
                        query: { contentId },
                        signal: callOptions.signal,
                    });
                    return body ?? [];
                },
                createContentRelationshipDataModel(attributes) {
                    return new ContentRelationshipDataModel(relationshipResource, attributes);
                },
                setContentRelationshipTypeSettingsDataModel(factory) {
                    typeSettingsFactory.value = asSettingFactory(factory);
                },
                createContentRelationshipTypeSettingsDataModel() {
                    return typeSettingsFactory.value ? typeSettingsFactory.value() : null;
                },
                setDefaultRelationshipTypesDataModel(factory) {
                    defaultTypesFactory.value = asSettingFactory(factory);
                },
                createDefaultRelationshipTypesDataModel() {
                    return defaultTypesFactory.value ? defaultTypesFactory.value() : null;
                },
            };
            app.provide(
                CONTENT_RECORD_RELATIONSHIP_INJECTION_KEY,
                contentRecordRelationshipContext
            );

            const blockRegistry = getBlockRegistry(app);
            blockRegistry.add('contentFormLeftCol', formEntries);
            // ~ After Classification (20), each only when the app keeps its setting
            blockRegistry.add(CONTENT_SETTINGS_BLOCK_NODE, {
                relationshipTypes: {
                    component: ContentRelationshipTypeSettingsBox,
                    position: 30,
                    visible: () => typeSettingsFactory.value !== null,
                },
                defaultRelationshipTypes: {
                    component: DefaultRelationshipTypesSettingsBox,
                    position: 40,
                    visible: () => defaultTypesFactory.value !== null,
                },
            });
        },
    };
}
