<script setup lang="ts">
import { contentRoute, useContentContext, useContentSearchQuery } from '@au/vue-content';
import { useDeleteRecord } from '@au/vue-crud';
import { DataModelText, saveButtonState, useFormModelSubmit } from '@au/vue-data-model';
import type { RelationshipTypeAttributes } from '@au/vue-record-relationship';
import AutoComplete from 'primevue/autocomplete';
import type { AutoCompleteCompleteEvent } from 'primevue/autocomplete';
import Button from 'primevue/button';
import Message from 'primevue/message';
import Select from 'primevue/select';
import Tag from 'primevue/tag';
import { computed, nextTick, ref, useTemplateRef, watch } from 'vue';
import { RouterLink } from 'vue-router';
import { useContentRecordRelationshipContext } from '../context';
import {
    getRelationshipTypeChoices,
    parseRelationshipTypeChoice,
} from '../helpers/relationshipTypes';
import { ContentRelationshipDataModel } from '../models/ContentRelationshipDataModel';
import type { ContentRelationshipAttributes } from '../models/ContentRelationshipDataModel';
import type { ListedContentRelationship } from '../types';

// ~ One relationship of the entry, or a new one, on a line: how the entry relates (a type from
// ~ either side), the other entry (a search for a new one; its type and a link for a saved one),
// ~ Note, Add or Save, and Remove for a saved one. The note and the server's errors have lines of
// ~ their own. Choosing a type's side sets which end the entry is, also for a saved relationship
// ~ (its ends swap).

const props = withDefaults(
    defineProps<{
        /** The entry the relationship is read from (the one being edited) */
        contentId: number;
        /** The relationship as the API lists it; none for a new one */
        contentRelationship?: ListedContentRelationship | null;
        /** The relationship types offered for the entry */
        relationshipTypes: RelationshipTypeAttributes[];
        /** The type a new relationship starts with (one of `relationshipTypes`), from its side */
        defaultRelationshipTypeId?: number | null;
    }>(),
    { contentRelationship: null, defaultRelationshipTypeId: null }
);

const emit = defineEmits<{
    saved: [relationship: ContentRelationshipAttributes];
    deleted: [id: number];
}>();

const contentContext = useContentContext();
const contentRelationshipDataModel =
    useContentRecordRelationshipContext().createContentRelationshipDataModel(
        props.contentRelationship
            ? ContentRelationshipDataModel.attributesFromListed(props.contentRelationship)
            : undefined
    );
const isNew = props.contentRelationship === null;

/**
 * The entry at the other end, as the line shows it.
 */
interface OtherContent {
    id: number;
    type: string;
    name: string;
    /** What the server calls its type, for a type the app doesn't register */
    typeLabel: string;
}

/**
 * Which end the entry is.
 */
const side = ref(contentRelationshipDataModel.sideOf(props.contentId));

/**
 * The entry at the other end, once chosen.
 */
const otherContent = ref<OtherContent | null>(props.contentRelationship?.otherContent ?? null);

/**
 * @param type A content type's ID
 * @param fallback What the server calls it
 * @returns The registered type's label, or the fallback
 */
const typeLabelOf = (type: string, fallback: string) =>
    contentContext.getType(type)?.label ?? fallback;

/**
 * Sets the entries at both ends, from the side and the other entry.
 */
const setEnds = () =>
    contentRelationshipDataModel.setEnds(
        props.contentId,
        side.value,
        otherContent.value?.id ?? null
    );

/**
 * The types to choose from, from both sides.
 */
const typeChoices = computed(() =>
    getRelationshipTypeChoices(
        props.relationshipTypes,
        side.value,
        props.contentRelationship
            ? {
                  relationshipTypeId: props.contentRelationship.record_relationship_type_id,
                  label: props.contentRelationship.label,
              }
            : null
    )
);

/**
 * The chosen type and side, as `<id>:<side>`. Choosing one sets the type and which end the entry
 * is.
 */
const typeChoice = computed<string | null>({
    get: () => {
        const relationshipTypeId =
            contentRelationshipDataModel.attributes.record_relationship_type_id;
        return relationshipTypeId === null ? null : `${relationshipTypeId}:${side.value}`;
    },
    set: choice => {
        if (choice === null) {
            return;
        }
        const parsed = parseRelationshipTypeChoice(choice);
        contentRelationshipDataModel.attributes.record_relationship_type_id =
            parsed.relationshipTypeId;
        side.value = parsed.side;
        setEnds();
    },
});

/**
 * Starts a new relationship on the default type, if one is offered and none is chosen yet.
 */
const chooseDefaultType = () => {
    const defaultId = props.defaultRelationshipTypeId;
    if (
        isNew &&
        defaultId !== null &&
        contentRelationshipDataModel.attributes.record_relationship_type_id === null &&
        props.relationshipTypes.some(type => Number(type.id) === defaultId)
    ) {
        typeChoice.value = `${defaultId}:a`;
    }
};
chooseDefaultType();
watch(() => props.defaultRelationshipTypeId, chooseDefaultType);

// ~ A new relationship's other entry: found with the content search, by name

/**
 * What's typed in the search.
 */
const searchPhrase = ref('');

/**
 * Bumped on every search, so the picker always gets a new list and opens: a phrase searched
 * before answers with the same cached results, which it wouldn't see as new.
 */
const searchCount = ref(0);

/**
 * What the picker holds: the chosen entry, or the text typed.
 */
const picked = ref<OtherContent | string | null>(null);

const contentSearchQuery = useContentSearchQuery(
    () => ({ search: searchPhrase.value }),
    () => isNew && searchPhrase.value.trim() !== ''
);

/**
 * The entries found, without the entry itself.
 */
const suggestions = computed<OtherContent[]>(() => {
    void searchCount.value;
    return (contentSearchQuery.data.value?.records ?? [])
        .filter(record => record.id !== props.contentId)
        .map(record => ({
            id: record.id,
            type: record.type ?? '',
            name: record.name ?? '',
            typeLabel: typeLabelOf(record.type ?? '', record.type ?? ''),
        }));
});

/**
 * Searches for what's typed.
 * @param event The picker's search
 */
const search = (event: AutoCompleteCompleteEvent) => {
    searchPhrase.value = event.query;
    searchCount.value++;
};

/**
 * Chooses the other entry of a new relationship.
 * @param chosen An entry found, or null to clear it
 */
const chooseOtherContent = (chosen: OtherContent | null) => {
    otherContent.value = chosen;
    setEnds();
};

// ~ Typing again after choosing drops the choice
watch(picked, value => {
    if (typeof value !== 'object' || value === null) {
        if (otherContent.value !== null) {
            chooseOtherContent(null);
        }
    }
});

// ~ The note

/**
 * Whether the note's line shows: once there's a note, or the Note button is clicked.
 */
const isNoteShown = ref(!!contentRelationshipDataModel.attributes.note);
const noteRef = useTemplateRef<HTMLElement>('note');

/**
 * Shows the note's line and puts the cursor in it, or hides it and clears the note (saved with
 * the next save).
 */
const toggleNote = () => {
    isNoteShown.value = !isNoteShown.value;
    if (isNoteShown.value) {
        nextTick(() => noteRef.value?.querySelector('input')?.focus());
    } else {
        contentRelationshipDataModel.attributes.note = null;
    }
};

// ~ Saving and removing

const { submit, isSubmitting, formError } = useFormModelSubmit(contentRelationshipDataModel, {
    onSuccess: saved => {
        emit('saved', saved);
        if (isNew) {
            // ~ Cleared for the next one
            contentRelationshipDataModel.reset();
            side.value = 'a';
            otherContent.value = null;
            picked.value = null;
            searchPhrase.value = '';
            isNoteShown.value = false;
            chooseDefaultType();
        }
    },
});

const { confirmDelete, deleting } = useDeleteRecord<ListedContentRelationship>({
    label: 'Relationship',
    remove: () => contentRelationshipDataModel.delete(),
    message: relationship =>
        `Remove "${relationship.label} ${relationship.otherContent.name}"? The entries themselves stay.`,
    onDeleted: relationship => emit('deleted', relationship.id),
});

/**
 * Whether there's a change to save: for a new relationship, once a type and the other entry are
 * chosen.
 */
const canSave = computed(
    () =>
        contentRelationshipDataModel.hasUnsavedChanges &&
        (!isNew ||
            (otherContent.value !== null &&
                contentRelationshipDataModel.attributes.record_relationship_type_id !== null))
);

const busy = computed(() => isSubmitting.value || deleting.value);

/**
 * The Add or Save button.
 */
const saveButton = computed(() =>
    isNew
        ? {
              label: 'Add',
              icon: 'pi pi-plus',
              loading: isSubmitting.value,
              disabled: !canSave.value || busy.value,
          }
        : {
              label: 'Save',
              ...saveButtonState(contentRelationshipDataModel, {
                  saving: isSubmitting.value,
                  blocked: deleting.value,
              }),
          }
);

/**
 * The server's errors, on the line's own lines.
 */
const errors = computed(() =>
    (['record_relationship_type_id', 'content_id_a', 'content_id_b'] as const).flatMap(attribute =>
        contentRelationshipDataModel.getErrors(attribute)
    )
);
</script>

<template>
    <div class="content-relationship-form flex flex-col gap-2">
        <div class="content-relationship-form__line flex flex-wrap items-center gap-2">
            <Select
                v-model="typeChoice"
                class="content-relationship-form__type"
                :options="typeChoices"
                option-label="label"
                option-value="value"
                placeholder="Relationship type…"
                aria-label="Relationship type"
                size="small"
                :invalid="
                    contentRelationshipDataModel.getErrors('record_relationship_type_id').length > 0
                "
                :disabled="busy" />
            <div v-if="!isNew && otherContent" class="content-relationship-form__other">
                <Tag
                    class="content-relationship-form__badge shrink-0"
                    :class="`content-relationship-form__badge--${otherContent.type}`"
                    severity="secondary"
                    :value="typeLabelOf(otherContent.type, otherContent.typeLabel)" />
                <RouterLink
                    class="content-relationship-form__name truncate italic"
                    :to="contentRoute(otherContent.type, 'update', { id: otherContent.id })"
                    :title="otherContent.name">
                    {{ otherContent.name }}
                </RouterLink>
            </div>
            <AutoComplete
                v-else
                v-model="picked"
                class="content-relationship-form__other"
                :suggestions="suggestions"
                :loading="contentSearchQuery.isFetching.value"
                option-label="name"
                placeholder="Start typing an entry's name…"
                aria-label="Related entry"
                size="small"
                fluid
                :invalid="
                    contentRelationshipDataModel.getErrors('content_id_a').length > 0 ||
                    contentRelationshipDataModel.getErrors('content_id_b').length > 0
                "
                :disabled="busy"
                @complete="search"
                @option-select="event => chooseOtherContent(event.value)">
                <template #option="{ option }">
                    <span class="content-relationship-form__option inline-flex items-center gap-2">
                        <Tag severity="secondary" :value="option.typeLabel" />
                        {{ option.name }}
                    </span>
                </template>
            </AutoComplete>
            <div class="content-relationship-form__buttons flex gap-2 ml-auto">
                <!-- ~ One + icon that turns 45° into an × while the note shows -->
                <Button
                    icon="pi pi-plus"
                    :pt="{
                        icon: {
                            class: [
                                'transition-transform duration-200 motion-reduce:transition-none',
                                { 'rotate-45': isNoteShown },
                            ],
                        },
                    }"
                    label="Note"
                    :title="isNoteShown ? 'Remove the note' : 'Add a note'"
                    :aria-expanded="isNoteShown"
                    severity="secondary"
                    outlined
                    size="small"
                    :disabled="busy"
                    @click="toggleNote" />
                <Button
                    :label="saveButton.label"
                    :icon="saveButton.icon"
                    :loading="saveButton.loading"
                    :disabled="saveButton.disabled"
                    severity="success"
                    size="small"
                    @click="submit" />
                <Button
                    v-if="!isNew && contentRelationship"
                    label="Remove"
                    icon="pi pi-trash"
                    severity="danger"
                    outlined
                    size="small"
                    :loading="deleting"
                    :disabled="busy"
                    @click="confirmDelete(contentRelationship)" />
            </div>
        </div>
        <Message
            v-for="error in errors"
            :key="error"
            severity="error"
            variant="simple"
            size="small">
            {{ error }}
        </Message>
        <Message v-if="formError" severity="error" variant="simple" size="small" role="alert">
            {{ formError }}
        </Message>
        <div v-if="isNoteShown" ref="note" class="content-relationship-form__note">
            <DataModelText
                :data-model="contentRelationshipDataModel"
                attribute="note"
                :label="null"
                :hint="null"
                placeholder="Note" />
        </div>
    </div>
</template>

<style lang="scss">
// ~ The other entry, shown as a link or picked with PrimeVue's AutoComplete (whose own display
// ~ beats utility classes), and its share of the line. The rest is utility classes in the
// ~ template.
.content-relationship-form__other {
    display: flex;
    flex: 1 1 12rem;
    align-items: center;
    gap: 0.5rem;
    min-width: 0;
}

.content-relationship-form__note .data-model-field {
    margin-bottom: 0;
}
</style>
