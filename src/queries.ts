import type { VueDataModel } from '@au/vue-data-model';
import { copyJsonData } from '@au/vue-utilities';
import { useQuery } from '@tanstack/vue-query';
import { computed, toValue } from 'vue';
import type { MaybeRefOrGetter } from 'vue';
import type { ContentRecordRelationshipContext } from './context';
import { useContentRecordRelationshipContext } from './context';
import { contentRecordRelationshipQueryKeys } from './queryKeys';
import type { ContentRelationshipTypeSetting, DefaultRelationshipTypeIds } from './types';

/**
 * Loads a setting's data model from where it's kept, with its own primary key.
 * @param dataModel The data model, not loaded yet
 * @returns The setting's value as saved, or null while nothing is
 */
export async function loadSettingValue<V>(dataModel: VueDataModel<{ value: V | null }>) {
    const primaryKey = dataModel.primaryKeyValue;
    if (primaryKey === null) {
        throw new Error(
            "vue-content-record-relationship: the setting's data model has no primary key to load."
        );
    }
    await dataModel.load(primaryKey);
    return dataModel.attributes.value === null ? null : copyJsonData(dataModel.attributes.value);
}

/**
 * The default relationship types as saved, as an object. An empty one comes back from PHP as a
 * list (`[]`), which has no entries either.
 * @param value The saved value
 * @returns The defaults, by content type
 */
export function toDefaultRelationshipTypeIds(value: unknown): DefaultRelationshipTypeIds {
    if (!value || typeof value !== 'object') {
        return {};
    }
    return Object.fromEntries(
        Object.entries(value as Record<string, unknown>)
            .filter(([, id]) => id !== null && id !== '' && !Number.isNaN(Number(id)))
            .map(([contentType, id]) => [contentType, Number(id)])
    );
}

/**
 * The TanStack query options for the relationship type settings, as saved. Without storage, no
 * settings.
 * @param contentRecordRelationshipContext The content record relationship context
 * @returns The query options
 */
export function contentRelationshipTypeSettingsQueryOptions(
    contentRecordRelationshipContext: ContentRecordRelationshipContext
) {
    return {
        queryKey: contentRecordRelationshipQueryKeys.relationshipTypeSettings(),
        queryFn: async (): Promise<ContentRelationshipTypeSetting[]> => {
            const contentRelationshipTypeSettingsDataModel =
                contentRecordRelationshipContext.createContentRelationshipTypeSettingsDataModel();
            return contentRelationshipTypeSettingsDataModel
                ? ((await loadSettingValue(contentRelationshipTypeSettingsDataModel)) ?? [])
                : [];
        },
    };
}

/**
 * The TanStack query for the relationship type settings, as saved.
 * @returns The query's result: the settings in `data`, with `isLoading`, `error` and the rest
 */
export function useContentRelationshipTypeSettingsQuery() {
    return useQuery(
        contentRelationshipTypeSettingsQueryOptions(useContentRecordRelationshipContext())
    );
}

/**
 * The TanStack query options for the default relationship types, as saved. Without storage,
 * none.
 * @param contentRecordRelationshipContext The content record relationship context
 * @returns The query options
 */
export function defaultRelationshipTypesQueryOptions(
    contentRecordRelationshipContext: ContentRecordRelationshipContext
) {
    return {
        queryKey: contentRecordRelationshipQueryKeys.defaultRelationshipTypes(),
        queryFn: async (): Promise<DefaultRelationshipTypeIds> => {
            const defaultRelationshipTypesDataModel =
                contentRecordRelationshipContext.createDefaultRelationshipTypesDataModel();
            return defaultRelationshipTypesDataModel
                ? toDefaultRelationshipTypeIds(
                      await loadSettingValue(defaultRelationshipTypesDataModel)
                  )
                : {};
        },
    };
}

/**
 * The TanStack query for the default relationship types, as saved.
 * @returns The query's result: the defaults by content type in `data`, with `isLoading`, `error`
 * and the rest
 */
export function useDefaultRelationshipTypesQuery() {
    return useQuery(defaultRelationshipTypesQueryOptions(useContentRecordRelationshipContext()));
}

/**
 * The TanStack query for an entry's relationships, read from its side.
 * @param contentId The entry, or null for a new one (nothing to load)
 * @returns The query's result: the relationships as listed in `data`, with `isLoading`, `error`
 * and the rest
 */
export function useContentRelationshipsQuery(contentId: MaybeRefOrGetter<number | null>) {
    const contentRecordRelationshipContext = useContentRecordRelationshipContext();
    return useQuery(
        computed(() => {
            const id = toValue(contentId);
            return {
                queryKey: contentRecordRelationshipQueryKeys.relationships(id ?? 0),
                queryFn: ({ signal }: { signal: AbortSignal }) =>
                    contentRecordRelationshipContext.listContentRelationships(id as number, {
                        signal,
                    }),
                enabled: id !== null,
            };
        })
    );
}
