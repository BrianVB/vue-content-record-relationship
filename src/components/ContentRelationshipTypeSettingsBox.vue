<script setup lang="ts">
import { CollapsibleContentBox } from '@au/vue-components';
import {
    ConditionalSettingsEditor,
    toEditableSettings,
    useConditionContext,
} from '@au/vue-conditional-settings';
import { useUnsavedChangesGuard } from '@au/vue-crud';
import { saveButtonState, useFormModelSubmit } from '@au/vue-data-model';
import { relationshipTypeRoute, useRelationshipTypesQuery } from '@au/vue-record-relationship';
import { copyJsonData } from '@au/vue-utilities';
import type { FieldCondition } from '@au/vue-utilities';
import { useQueryClient } from '@tanstack/vue-query';
import Button from 'primevue/button';
import Message from 'primevue/message';
import Select from 'primevue/select';
import Skeleton from 'primevue/skeleton';
import { useToast } from 'primevue/usetoast';
import { computed, ref, watch } from 'vue';
import { RouterLink } from 'vue-router';
import { useContentRecordRelationshipContext } from '../context';
import { useContentRelationshipTypeSettingsQuery } from '../queries';
import { contentRecordRelationshipQueryKeys } from '../queryKeys';
import type { ContentRelationshipTypeSetting } from '../types';

// ~ The content settings page's Relationship Types box: which relationship types are offered for
// ~ which content. It edits the settings' data model from wherever the app keeps them, and saves
// ~ it with its Save button, so the Related Content boxes see the change.

const toast = useToast();
const queryClient = useQueryClient();
const contentRelationshipTypeSettingsQuery = useContentRelationshipTypeSettingsQuery();
const relationshipTypesQuery = useRelationshipTypesQuery();

// ~ The plugin only shows the box when the app keeps the settings
const contentRelationshipTypeSettingsDataModel =
    useContentRecordRelationshipContext().createContentRelationshipTypeSettingsDataModel() ??
    throwSettingsNotKept();

/**
 * Stops the box when nothing keeps the setting, which the plugin rules out.
 * @returns Never: it throws
 */
function throwSettingsNotKept(): never {
    throw new Error(
        'vue-content-record-relationship: nothing keeps the relationship type settings.'
    );
}

// ~ What conditions may test, from the page (the content type, so far)
const conditionContext = useConditionContext();
const defaultNewFilterCondition = computed<FieldCondition>(() => ({
    [conditionContext.propertyOptions.value[0]?.value ?? 'type']: { in: [] },
}));

/**
 * Whether the data model has the saved settings yet.
 */
const loaded = ref(false);

// ~ The saved settings become the data model's clean state, unless there are changes to keep
watch(
    () => contentRelationshipTypeSettingsQuery.data.value,
    saved => {
        if (!saved || contentRelationshipTypeSettingsDataModel.hasUnsavedChanges) {
            return;
        }
        // ~ In the editors' shape, which they'd otherwise change to as they mount
        contentRelationshipTypeSettingsDataModel.setNewCleanState({
            ...copyJsonData(contentRelationshipTypeSettingsDataModel.attributes),
            value: toEditableSettings(saved),
        });
        loaded.value = true;
    },
    { immediate: true }
);

/**
 * The settings being edited, changed in place by the editor: the data model's, once loaded.
 */
const settings = computed(() =>
    loaded.value ? contentRelationshipTypeSettingsDataModel.attributes.value : null
);

const { submit, isSubmitting, formError } = useFormModelSubmit(
    contentRelationshipTypeSettingsDataModel,
    {
        onSuccess: saved => {
            queryClient.setQueryData(
                contentRecordRelationshipQueryKeys.relationshipTypeSettings(),
                copyJsonData(saved.value ?? [])
            );
            toast.add({
                severity: 'success',
                summary: 'Relationship type settings saved.',
                life: 3000,
            });
        },
    }
);
const saveButton = computed(() =>
    saveButtonState(contentRelationshipTypeSettingsDataModel, {
        saving: isSubmitting.value,
        blocked: !loaded.value,
    })
);
useUnsavedChangesGuard(
    () => contentRelationshipTypeSettingsDataModel.hasUnsavedChanges && !isSubmitting.value
);

const loading = computed(
    () =>
        contentRelationshipTypeSettingsQuery.isLoading.value ||
        relationshipTypesQuery.isLoading.value
);
const loadError = computed(
    () =>
        contentRelationshipTypeSettingsQuery.error.value?.message ??
        relationshipTypesQuery.error.value?.message ??
        null
);
const valueErrors = computed(() => contentRelationshipTypeSettingsDataModel.getErrors('value'));

/**
 * Every relationship type the API lists, by name, read both ways.
 */
const relationshipTypeOptions = computed(() =>
    (relationshipTypesQuery.data.value ?? []).map(relationshipType => ({
        value: relationshipType.id as number,
        label: relationshipType.inverse_name
            ? `${relationshipType.name} / ${relationshipType.inverse_name}`
            : (relationshipType.name ?? ''),
    }))
);

/**
 * @param relationshipTypeId A relationship type
 * @param setting The setting choosing, or null for a new one
 * @returns Whether another setting has the type already
 */
const isTypeTaken = (relationshipTypeId: number, setting: ContentRelationshipTypeSetting | null) =>
    (settings.value ?? []).some(
        other => other !== setting && other.relationshipTypeId === relationshipTypeId
    );

/**
 * @param setting A setting
 * @returns The types it may choose: those another setting has are off
 */
const relationshipTypeOptionsFor = (setting: ContentRelationshipTypeSetting) =>
    relationshipTypeOptions.value.map(option => ({
        ...option,
        disabled: isTypeTaken(option.value, setting),
    }));

/**
 * @returns A new setting, with the first type no setting has yet
 */
const makeNewSetting = () => ({
    relationshipTypeId:
        relationshipTypeOptions.value.find(option => !isTypeTaken(option.value, null))?.value ??
        null,
});
</script>

<template>
    <CollapsibleContentBox
        class="content-relationship-type-settings-box"
        header="Relationship Types"
        remember-collapsed-key="content-settings-relationship-types">
        <p class="mt-0">
            A relationship type is offered in the Related Content box of the entries its conditions
            match.
        </p>
        <Skeleton v-if="loading" height="6rem" />
        <Message v-else-if="loadError" severity="error" variant="simple">
            Could not load the settings: {{ loadError }}
        </Message>
        <p
            v-else-if="!relationshipTypeOptions.length"
            class="content-relationship-type-settings-box__empty text-muted-color">
            There are no relationship types yet.
            <RouterLink :to="relationshipTypeRoute()">Add one</RouterLink>
            to relate entries.
        </p>
        <template v-else-if="settings">
            <ConditionalSettingsEditor
                :settings="settings"
                :make-new-setting="makeNewSetting"
                :property-options="conditionContext.propertyOptions.value"
                :default-new-filter-condition="defaultNewFilterCondition"
                setting-label="relationship type"
                empty-text="With none here, every relationship type is offered for all content."
                everything-text="It's offered for all content.">
                <template #setting="{ setting }">
                    <Select
                        v-model="setting.relationshipTypeId"
                        :options="relationshipTypeOptionsFor(setting)"
                        option-label="label"
                        option-value="value"
                        option-disabled="disabled"
                        placeholder="Choose a relationship type"
                        aria-label="Relationship type" />
                </template>
            </ConditionalSettingsEditor>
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
// ~ Its margin: Sakai's own `p` rule isn't in a layer, so it beats a utility class
.content-relationship-type-settings-box__empty {
    margin: 0;
}
</style>
