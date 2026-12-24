<script setup lang="ts">
import { CollapsibleContentBox, HelpButton, ListTransition } from '@au/vue-components';
import { useContentContext } from '@au/vue-content';
import type { ContentDataModel, ContentType } from '@au/vue-content';
import { contentSettingsRoute } from '@au/vue-content-settings';
import { relationshipTypeRoute, useRelationshipTypesQuery } from '@au/vue-record-relationship';
import { useQueryClient } from '@tanstack/vue-query';
import Message from 'primevue/message';
import Skeleton from 'primevue/skeleton';
import { computed } from 'vue';
import { RouterLink } from 'vue-router';
import {
    getDefaultRelationshipTypeId,
    getOfferedRelationshipTypes,
} from '../helpers/relationshipTypes';
import {
    useContentRelationshipsQuery,
    useContentRelationshipTypeSettingsQuery,
    useDefaultRelationshipTypesQuery,
} from '../queries';
import { contentRecordRelationshipQueryKeys } from '../queryKeys';
import ContentRelationshipForm from './ContentRelationshipForm.vue';

// ~ The content form's Related Content box: a line to add a relationship, then one for each of
// ~ the entry's relationships, sorted by how they read from it, the other entry's type, then its
// ~ name. Each line saves on its own, apart from the entry's Save.

const props = defineProps<{
    contentDataModel: ContentDataModel;
    contentType: ContentType;
}>();

const contentContext = useContentContext();
const queryClient = useQueryClient();

/**
 * The entry's id, once it's saved.
 */
const contentId = computed(() => props.contentDataModel.attributes.id);

const contentRelationshipsQuery = useContentRelationshipsQuery(contentId);
const relationshipTypesQuery = useRelationshipTypesQuery(() => contentId.value !== null);
const contentRelationshipTypeSettingsQuery = useContentRelationshipTypeSettingsQuery();
const defaultRelationshipTypesQuery = useDefaultRelationshipTypesQuery();

const loading = computed(
    () =>
        contentRelationshipsQuery.isLoading.value ||
        relationshipTypesQuery.isLoading.value ||
        contentRelationshipTypeSettingsQuery.isLoading.value ||
        defaultRelationshipTypesQuery.isLoading.value
);
const loadError = computed(
    () =>
        contentRelationshipsQuery.error.value?.message ??
        relationshipTypesQuery.error.value?.message ??
        contentRelationshipTypeSettingsQuery.error.value?.message ??
        defaultRelationshipTypesQuery.error.value?.message ??
        null
);

/**
 * Every relationship type the API lists.
 */
const relationshipTypes = computed(() => relationshipTypesQuery.data.value ?? []);

/**
 * The types the settings offer for the entry as it is now.
 */
const offeredTypes = computed(() =>
    getOfferedRelationshipTypes(
        relationshipTypes.value,
        contentRelationshipTypeSettingsQuery.data.value ?? [],
        props.contentDataModel.attributes
    )
);

/**
 * The type a new relationship starts with.
 */
const defaultRelationshipTypeId = computed(() =>
    getDefaultRelationshipTypeId(
        offeredTypes.value,
        defaultRelationshipTypesQuery.data.value ?? {},
        props.contentType.id
    )
);

/**
 * @param type A content type's ID
 * @param fallback What the server calls it
 * @returns The registered type's label, or the fallback for a type the app doesn't register
 */
const typeLabelOf = (type: string, fallback: string) =>
    contentContext.getType(type)?.label ?? fallback;

/**
 * The relationships by how they read from the entry, the other entry's type, then its name.
 */
const sortedRelationships = computed(() =>
    [...(contentRelationshipsQuery.data.value ?? [])].sort(
        (first, second) =>
            first.label.localeCompare(second.label) ||
            typeLabelOf(first.otherContent.type, first.otherContent.typeLabel).localeCompare(
                typeLabelOf(second.otherContent.type, second.otherContent.typeLabel)
            ) ||
            first.otherContent.name.localeCompare(second.otherContent.name)
    )
);

/**
 * After an add, save or remove: every entry's relationships are stale, since two entries' lists
 * changed (the other entry's box may be in the cache).
 */
const markRelationshipsStale = () =>
    queryClient.invalidateQueries({
        queryKey: contentRecordRelationshipQueryKeys.allRelationships(),
    });

/**
 * The box's help, shown in the heading's tooltip.
 */
const help =
    'How this entry relates to other entries, read from this entry: choose how it relates, then the other entry. The note is for you.';
</script>

<template>
    <CollapsibleContentBox
        class="content-relationships-box"
        header="Related Content"
        :remember-collapsed-key="`content-relationships-box-${contentType.id}`">
        <template #actions>
            <HelpButton
                class="collapsible-content-box__header-item collapsible-content-box__header-item--icon"
                label="About related content"
                :text="help" />
        </template>
        <p
            v-if="contentId === null"
            class="content-relationships-box__muted text-muted-color italic">
            Save the entry to relate it to other entries.
        </p>
        <Skeleton v-else-if="loading" height="4rem" />
        <Message v-else-if="loadError" severity="error" variant="simple">
            The relationships couldn't be loaded: {{ loadError }}
        </Message>
        <p
            v-else-if="!relationshipTypes.length && !sortedRelationships.length"
            class="content-relationships-box__muted text-muted-color italic">
            There are no relationship types yet.
            <RouterLink :to="relationshipTypeRoute()">Add one</RouterLink>
            to relate entries.
        </p>
        <template v-else>
            <h3 class="content-relationships-box__heading">Add Related Content</h3>
            <p
                v-if="!offeredTypes.length"
                class="content-relationships-box__muted text-muted-color italic">
                No relationship types are offered for this entry.
                <RouterLink :to="contentSettingsRoute()">Change that</RouterLink>
                in the content settings.
            </p>
            <ContentRelationshipForm
                v-else
                :content-id="contentId"
                :relationship-types="offeredTypes"
                :default-relationship-type-id="defaultRelationshipTypeId"
                @saved="markRelationshipsStale" />
            <!-- ~ An added relationship grows in and fades in, and a removed one shrinks away and
                 ~ fades out, so the list's height changes smoothly -->
            <ListTransition
                tag="ul"
                class="content-relationships-box__list flex flex-col mt-4 mb-0 p-0 list-none border border-surface rounded-border">
                <li
                    v-if="!sortedRelationships.length"
                    key="none"
                    class="content-relationships-box__muted p-3 text-muted-color italic">
                    No related content yet.
                </li>
                <li
                    v-for="relationship in sortedRelationships"
                    :key="relationship.id"
                    class="content-relationships-box__item p-3 not-first:border-t border-surface">
                    <ContentRelationshipForm
                        :content-id="contentId"
                        :content-relationship="relationship"
                        :relationship-types="offeredTypes"
                        @saved="markRelationshipsStale"
                        @deleted="markRelationshipsStale" />
                </li>
            </ListTransition>
        </template>
    </CollapsibleContentBox>
</template>

<style lang="scss">
// ~ What's kept here has no utility that works: Sakai's own `p` and heading rules aren't in a
// ~ layer, so they beat utility classes. The list's layout is utility classes in the template.
.content-relationships-box__muted {
    margin: 0;
}

.content-relationships-box__heading {
    margin: 0 0 0.5rem;
    font-size: 1rem;
    font-weight: 600;
}
</style>
