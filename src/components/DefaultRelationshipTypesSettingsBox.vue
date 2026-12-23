<script setup lang="ts">
import { CollapsibleContentBox } from '@au/vue-components';
import { useContentContext } from '@au/vue-content';
import { useUnsavedChangesGuard } from '@au/vue-crud';
import { saveButtonState, useFormModelSubmit } from '@au/vue-data-model';
import { relationshipTypeRoute, useRelationshipTypesQuery } from '@au/vue-record-relationship';
import { copyJsonData } from '@au/vue-utilities';
import { useQueryClient } from '@tanstack/vue-query';
import Button from 'primevue/button';
import Message from 'primevue/message';
import Select from 'primevue/select';
import Skeleton from 'primevue/skeleton';
import { useToast } from 'primevue/usetoast';
import { computed, ref, watch } from 'vue';
import { RouterLink } from 'vue-router';
import { useContentRecordRelationshipContext } from '../context';
import { toDefaultRelationshipTypeIds, useDefaultRelationshipTypesQuery } from '../queries';
import { contentRecordRelationshipQueryKeys } from '../queryKeys';
import type { DefaultRelationshipTypeIds } from '../types';

// ~ The content settings page's Default Relationship Types box: the type a new relationship
// ~ starts with on each content type's entries. A content type set to none is left out of what's
// ~ saved, as the server drops it.

const toast = useToast();
const queryClient = useQueryClient();
const contentContext = useContentContext();
const defaultRelationshipTypesQuery = useDefaultRelationshipTypesQuery();
const relationshipTypesQuery = useRelationshipTypesQuery();

// ~ The plugin only shows the box when the app keeps the setting
const defaultRelationshipTypesDataModel =
    useContentRecordRelationshipContext().createDefaultRelationshipTypesDataModel() ??
    throwSettingsNotKept();

/**
 * Stops the box when nothing keeps the setting, which the plugin rules out.
 * @returns Never: it throws
 */
function throwSettingsNotKept(): never {
    throw new Error(
        'vue-content-record-relationship: nothing keeps the default relationship types.'
    );
}

/**
 * The defaults with their keys in order, so the same defaults always compare the same, however
 * they were set.
 * @param defaults The defaults, by content type
 * @returns A copy, by content type ID
 */
const inKeyOrder = (defaults: DefaultRelationshipTypeIds): DefaultRelationshipTypeIds =>
    Object.fromEntries(
        Object.entries(defaults).sort(([first], [second]) => first.localeCompare(second))
    );

/**
 * Whether the data model has the saved defaults yet.
 */
const loaded = ref(false);

// ~ The saved defaults become the data model's clean state, unless there are changes to keep
watch(
    () => defaultRelationshipTypesQuery.data.value,
    saved => {
        if (!saved || defaultRelationshipTypesDataModel.hasUnsavedChanges) {
            return;
        }
        defaultRelationshipTypesDataModel.setNewCleanState({
            ...copyJsonData(defaultRelationshipTypesDataModel.attributes),
            value: inKeyOrder(saved),
        });
        loaded.value = true;
    },
    { immediate: true }
);

/**
 * The registered content types, by label.
 */
const contentTypes = computed(() =>
    [...contentContext.types.values()].sort((first, second) =>
        first.label.localeCompare(second.label)
    )
);

/**
 * "None", then every relationship type the API lists, by name. (PrimeVue's Select shows a null
 * value as its placeholder, so that says "None" too.)
 */
const relationshipTypeOptions = computed(() => [
    { value: null, label: 'None' },
    ...(relationshipTypesQuery.data.value ?? []).map(relationshipType => ({
        value: relationshipType.id as number | null,
        label: relationshipType.name ?? '',
    })),
]);

/**
 * @param contentType A content type's ID
 * @returns Its default relationship type, or null
 */
const defaultOf = (contentType: string) =>
    defaultRelationshipTypesDataModel.attributes.value?.[contentType] ?? null;

/**
 * Sets a content type's default; none leaves it out.
 * @param contentType A content type's ID
 * @param relationshipTypeId The type, or null for none
 */
const setDefault = (contentType: string, relationshipTypeId: number | null) => {
    const defaults = { ...(defaultRelationshipTypesDataModel.attributes.value ?? {}) };
    if (relationshipTypeId === null) {
        delete defaults[contentType];
    } else {
        defaults[contentType] = relationshipTypeId;
    }
    defaultRelationshipTypesDataModel.attributes.value = inKeyOrder(defaults);
};

const { submit, isSubmitting, formError } = useFormModelSubmit(defaultRelationshipTypesDataModel, {
    onSuccess: saved => {
        queryClient.setQueryData(
            contentRecordRelationshipQueryKeys.defaultRelationshipTypes(),
            toDefaultRelationshipTypeIds(saved.value)
        );
        // ~ An empty object is saved as a list (`[]`): back to the shape the box edits
        defaultRelationshipTypesDataModel.setNewCleanState({
            ...copyJsonData(defaultRelationshipTypesDataModel.attributes),
            value: inKeyOrder(toDefaultRelationshipTypeIds(saved.value)),
        });
        toast.add({
            severity: 'success',
            summary: 'Default relationship types saved.',
            life: 3000,
        });
    },
});
const saveButton = computed(() =>
    saveButtonState(defaultRelationshipTypesDataModel, {
        saving: isSubmitting.value,
        blocked: !loaded.value,
    })
);
useUnsavedChangesGuard(
    () => defaultRelationshipTypesDataModel.hasUnsavedChanges && !isSubmitting.value
);

const loading = computed(
    () => defaultRelationshipTypesQuery.isLoading.value || relationshipTypesQuery.isLoading.value
);
const loadError = computed(
    () =>
        defaultRelationshipTypesQuery.error.value?.message ??
        relationshipTypesQuery.error.value?.message ??
        null
);
const valueErrors = computed(() => defaultRelationshipTypesDataModel.getErrors('value'));
</script>

<template>
    <CollapsibleContentBox
        class="default-relationship-types-settings-box"
        header="Default Relationship Types"
        remember-collapsed-key="content-settings-default-relationship-types">
        <p class="mt-0">
            The relationship type a new relationship starts with on each content type's entries, if
            it's offered there.
        </p>
        <Skeleton v-if="loading" height="6rem" />
        <Message v-else-if="loadError" severity="error" variant="simple">
            Could not load the settings: {{ loadError }}
        </Message>
        <p
            v-else-if="relationshipTypeOptions.length === 1"
            class="default-relationship-types-settings-box__empty text-muted-color">
            There are no relationship types yet.
            <RouterLink :to="relationshipTypeRoute()">Add one</RouterLink>
            to relate entries.
        </p>
        <template v-else-if="loaded">
            <div
                class="default-relationship-types-settings-box__rows grid items-center gap-x-4 gap-y-3">
                <template v-for="contentType in contentTypes" :key="contentType.id">
                    <label :for="`default-relationship-type-${contentType.id}`">
                        {{ contentType.labelPlural }}
                    </label>
                    <Select
                        :model-value="defaultOf(contentType.id)"
                        :input-id="`default-relationship-type-${contentType.id}`"
                        :options="relationshipTypeOptions"
                        option-label="label"
                        option-value="value"
                        placeholder="None"
                        @update:model-value="setDefault(contentType.id, $event)" />
                </template>
            </div>
            <Message
                v-for="error in valueErrors"
                :key="error"
                severity="error"
                variant="simple"
                class="mt-4">
                {{ error }}
            </Message>
            <Message v-if="formError" severity="error" class="mt-4" role="alert">
                {{ formError }}
            </Message>
            <div class="flex justify-end mt-4">
                <Button
                    label="Save"
                    :icon="saveButton.icon"
                    :loading="saveButton.loading"
                    :disabled="saveButton.disabled"
                    @click="submit" />
            </div>
        </template>
    </CollapsibleContentBox>
</template>

<style lang="scss">
// ~ What has no utility: the note's margin (Sakai's own `p` rule isn't in a layer, so it beats a
// ~ utility class) and the rows' columns. The rest is utility classes in the template.
.default-relationship-types-settings-box__empty {
    margin: 0;
}

.default-relationship-types-settings-box__rows {
    grid-template-columns: max-content minmax(12rem, 20rem);
}
</style>
