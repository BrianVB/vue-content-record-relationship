// @vitest-environment happy-dom
import { ApiError } from '@au/vue-api';
import { flushPromises } from '@vue/test-utils';
import type { VueWrapper } from '@vue/test-utils';
import AutoComplete from 'primevue/autocomplete';
import Select from 'primevue/select';
import { afterEach, describe, expect, it } from 'vitest';
import ContentRelationshipForm from '../src/components/ContentRelationshipForm.vue';
import ContentRelationshipsBox from '../src/components/ContentRelationshipsBox.vue';
import { DRAWS_ON, LED_TO } from './fixtures';
import { JournalType, journalEntry, mountPage, unmountPages } from './support';
import type { PageOptions } from './support';

afterEach(unmountPages);

/**
 * Mounts the box for journal entry 111 (or a new entry).
 * @param options What the fakes answer, and `id`: the entry's (null: a new one)
 * @returns What mountPage returns
 */
function mountBox(options: PageOptions & { id?: number | null } = {}) {
    return mountPage(ContentRelationshipsBox, {
        relationships: [LED_TO, DRAWS_ON],
        ...options,
        props: {
            contentDataModel: journalEntry(options.id === undefined ? 111 : options.id),
            contentType: new JournalType(),
        },
    });
}

/**
 * @param wrapper The page
 * @returns The lines: the new one first, then one per relationship
 */
const linesOf = (wrapper: VueWrapper) => wrapper.findAllComponents(ContentRelationshipForm);

/**
 * @param line A line
 * @returns Its type select's value and what it offers
 */
const typeSelectOf = (line: VueWrapper) => line.findComponent(Select);

/**
 * @param line A line
 * @param label A button's label
 * @returns The button
 */
const buttonOf = (line: VueWrapper, label: string) =>
    line.findAll('button').find(button => button.text().includes(label))!;

describe('ContentRelationshipsBox', () => {
    it('asks to save a new entry first, and loads nothing', async () => {
        const { wrapper, listContentRelationships } = await mountBox({ id: null });

        expect(wrapper.text()).toContain('Save the entry to relate it to other entries.');
        expect(listContentRelationships).not.toHaveBeenCalled();
    });

    it("lists the entry's relationships by how they read, with the registered type's label and icon and a link", async () => {
        const { wrapper, listContentRelationships } = await mountBox();

        expect(listContentRelationships).toHaveBeenCalledWith(111, expect.anything());
        const saved = linesOf(wrapper).slice(1);
        expect(saved.map(line => typeSelectOf(line).props('modelValue'))).toEqual(['4:b', '5:a']);
        expect(saved[0].text()).toContain('Workbook Entry');
        expect(saved[0].text()).not.toContain('Workbook Entries');
        // ~ The type's badge has its icon
        expect(saved[0].find('.p-tag .p-tag-icon').classes()).toContain('pi-briefcase');
        expect(saved[0].find('a').attributes('href')).toBe('/content/workbook/update?id=130');
        // ~ A saved note shows on its own line
        expect((saved[0].find('input[placeholder="Note"]').element as HTMLInputElement).value).toBe(
            'From the list'
        );
    });

    it('adds a relationship from the entry: a type from either side, and an entry found by name', async () => {
        const { wrapper, relationshipResource, listContentRelationships, searchResource } =
            await mountBox({
                found: [
                    { id: 111, type: 'journal', name: 'Rainy' },
                    { id: 140, type: 'workbook', name: 'Rain barrel' },
                ] as never,
            });
        const newLine = linesOf(wrapper)[0];
        expect(buttonOf(newLine, 'Add').attributes('disabled')).toBeDefined();

        // ~ "grew out of": the entry is content B
        typeSelectOf(newLine).vm.$emit('update:modelValue', '5:b');
        const picker = newLine.findComponent(AutoComplete);
        picker.vm.$emit('complete', { query: 'Rain' });
        await flushPromises();
        expect(searchResource.list).toHaveBeenCalledWith({ search: 'Rain' }, expect.anything());
        // ~ The entry itself isn't offered
        expect(picker.props('suggestions')).toEqual([
            { id: 140, type: 'workbook', name: 'Rain barrel' },
        ]);
        picker.vm.$emit('option-select', { value: picker.props('suggestions')![0] });
        await flushPromises();

        listContentRelationships.mockClear();
        await buttonOf(newLine, 'Add').trigger('click');
        await flushPromises();

        expect(relationshipResource.create).toHaveBeenCalledWith(
            expect.objectContaining({
                content_id_a: 140,
                content_id_b: 111,
                record_relationship_type_id: 5,
            })
        );
        // ~ The list loads again, and the line is cleared for the next
        expect(listContentRelationships).toHaveBeenCalled();
        expect(typeSelectOf(linesOf(wrapper)[0]).props('modelValue')).toBeNull();

        // ~ Searching the same again gives the picker a new list, so it opens again (a cached
        // ~ search's results are the same object)
        const before = picker.props('suggestions');
        picker.vm.$emit('complete', { query: 'Rain' });
        await flushPromises();
        expect(picker.props('suggestions')).toEqual(before);
        expect(picker.props('suggestions')).not.toBe(before);
    });

    it('starts a new relationship on the default type, and offers only the types the settings do', async () => {
        const { wrapper } = await mountBox({
            settings: [
                { relationshipTypeId: 5, conditions: [{ type: { in: ['journal'] } }] },
                { relationshipTypeId: 4, conditions: [{ type: { in: ['workbook'] } }] },
            ],
            defaults: { journal: 5 },
        });
        const newLine = linesOf(wrapper)[0];

        expect(typeSelectOf(newLine).props('modelValue')).toBe('5:a');
        expect(typeSelectOf(newLine).props('options')).toEqual([
            { value: '5:b', label: 'grew out of' },
            { value: '5:a', label: 'led to' },
        ]);
        // ~ A saved relationship keeps its type, though it's no longer offered here
        expect(
            typeSelectOf(linesOf(wrapper)[1]!)
                .props('options')!
                .map((option: { label: string }) => option.label)
        ).toContain('draws on');
    });

    it('saves a changed side by swapping the ends', async () => {
        const { wrapper, relationshipResource } = await mountBox();
        const ledTo = linesOf(wrapper)[2];
        expect(buttonOf(ledTo, 'Save').attributes('disabled')).toBeDefined();

        // ~ "grew out of": 111 grew out of 128, so 128 is content A now
        typeSelectOf(ledTo).vm.$emit('update:modelValue', '5:b');
        await flushPromises();
        await buttonOf(ledTo, 'Save').trigger('click');
        await flushPromises();

        expect(relationshipResource.update).toHaveBeenCalledWith(28, {
            content_id_a: 128,
            content_id_b: 111,
        });
    });

    it("shows the server's refusal under the line", async () => {
        const { wrapper, relationshipResource } = await mountBox();
        relationshipResource.update.mockRejectedValueOnce(
            new ApiError(new Response(null, { status: 422 }), null, 'Data validation failed', {
                record_relationship_type_id: ['These entries are already related this way.'],
            })
        );
        const ledTo = linesOf(wrapper)[2];

        typeSelectOf(ledTo).vm.$emit('update:modelValue', '6:a');
        await flushPromises();
        await buttonOf(ledTo, 'Save').trigger('click');
        await flushPromises();

        expect(ledTo.text()).toContain('These entries are already related this way.');
    });

    it('removes a relationship once the user confirms', async () => {
        const { wrapper, relationshipResource, listContentRelationships } = await mountBox();
        listContentRelationships.mockClear();

        await buttonOf(linesOf(wrapper)[2], 'Remove').trigger('click');
        await flushPromises();
        expect(document.body.textContent).toContain('Remove "led to Read the novels"?');
        expect(relationshipResource.delete).not.toHaveBeenCalled();

        const accept = [...document.querySelectorAll('.p-confirmdialog button')].find(button =>
            button.textContent?.includes('Delete')
        ) as HTMLButtonElement;
        accept.click();
        await flushPromises();

        expect(relationshipResource.delete).toHaveBeenCalledWith(28);
        expect(listContentRelationships).toHaveBeenCalled();
    });

    it('links to the relationship types when there are none', async () => {
        const { wrapper } = await mountBox({ relationships: [], relationshipTypes: [] });

        expect(wrapper.text()).toContain('There are no relationship types yet.');
        expect(wrapper.find('a').attributes('href')).toBe('/classification/relationship-type');
    });
});
