// @vitest-environment happy-dom
import { ConditionalSettingsEditor } from '@au/vue-conditional-settings';
import { flushPromises } from '@vue/test-utils';
import type { VueWrapper } from '@vue/test-utils';
import Select from 'primevue/select';
import { afterEach, describe, expect, it } from 'vitest';
import ContentRelationshipTypeSettingsBox from '../src/components/ContentRelationshipTypeSettingsBox.vue';
import DefaultRelationshipTypesSettingsBox from '../src/components/DefaultRelationshipTypesSettingsBox.vue';
import { mountPage, unmountPages } from './support';

afterEach(unmountPages);

/**
 * @param wrapper The page
 * @returns Its Save button
 */
const saveButtonOf = (wrapper: VueWrapper) =>
    wrapper.findAll('button').find(button => button.text().includes('Save'))!;

describe('ContentRelationshipTypeSettingsBox', () => {
    it('saves the settings, with Save off until something changes', async () => {
        const { wrapper, settingsResource, queryClient } = await mountPage(
            ContentRelationshipTypeSettingsBox,
            { settings: [{ relationshipTypeId: 5, conditions: [{ type: { in: ['journal'] } }] }] }
        );
        expect(saveButtonOf(wrapper).attributes('disabled')).toBeDefined();
        // ~ Each type is named both ways
        expect(
            wrapper
                .findComponent(Select)
                .props('options')!
                .map((option: { label: string }) => option.label)
        ).toEqual(['echoes', 'feeds into / draws on', 'led to / grew out of']);

        // ~ As the editor's Add does
        const editor = wrapper.findComponent(ConditionalSettingsEditor as never) as VueWrapper;
        (editor.props() as { settings: unknown[] }).settings.push({
            relationshipTypeId: 6,
            conditions: [],
        });
        await flushPromises();
        await saveButtonOf(wrapper).trigger('click');
        await flushPromises();

        expect(settingsResource.update).toHaveBeenCalledWith('content/relationshipTypes', {
            value: [
                { relationshipTypeId: 5, conditions: [{ and: [{ type: { in: ['journal'] } }] }] },
                { relationshipTypeId: 6, conditions: [] },
            ],
        });
        expect(
            queryClient.getQueryData(['contentRecordRelationship', 'relationshipTypeSettings'])
        ).toHaveLength(2);
        expect(saveButtonOf(wrapper).attributes('disabled')).toBeDefined();
    });
});

describe('DefaultRelationshipTypesSettingsBox', () => {
    it("sets each content type's default, leaving out the ones set to none", async () => {
        const { wrapper, defaultsResource, queryClient } = await mountPage(
            DefaultRelationshipTypesSettingsBox,
            { defaults: { workbook: 4 } }
        );
        const [journal, workbook] = wrapper.findAllComponents(Select);
        expect(wrapper.text()).toContain('Journal Entries');
        expect([journal.props('modelValue'), workbook.props('modelValue')]).toEqual([null, 4]);
        expect(saveButtonOf(wrapper).attributes('disabled')).toBeDefined();

        journal.vm.$emit('update:modelValue', 5);
        workbook.vm.$emit('update:modelValue', null);
        await flushPromises();
        await saveButtonOf(wrapper).trigger('click');
        await flushPromises();

        expect(defaultsResource.update).toHaveBeenCalledWith(
            'content/defaultRelationshipIdForContentType',
            { value: { journal: 5 } }
        );
        expect(
            queryClient.getQueryData(['contentRecordRelationship', 'defaultRelationshipTypes'])
        ).toEqual({ journal: 5 });
    });

    it('sees no change in setting a default and taking it away again', async () => {
        const { wrapper } = await mountPage(DefaultRelationshipTypesSettingsBox, {
            defaults: { journal: 5, workbook: 4 },
        });
        const [journal] = wrapper.findAllComponents(Select);

        journal.vm.$emit('update:modelValue', null);
        await flushPromises();
        expect(saveButtonOf(wrapper).attributes('disabled')).toBeUndefined();
        journal.vm.$emit('update:modelValue', 5);
        await flushPromises();
        expect(saveButtonOf(wrapper).attributes('disabled')).toBeDefined();
    });

    it('reads nothing saved, or an empty list from PHP, as no defaults', async () => {
        const { wrapper } = await mountPage(DefaultRelationshipTypesSettingsBox, {
            defaults: [] as never,
        });
        expect(wrapper.findAllComponents(Select).map(select => select.props('modelValue'))).toEqual(
            [null, null]
        );
    });
});
