import type { ApiResource } from '@au/vue-api';
import { fakeResource } from '@au/vue-api/testing';
import { provideConditionContext } from '@au/vue-conditional-settings';
import { CONTENT_INJECTION_KEY, ContentDataModel, ContentType } from '@au/vue-content';
import type { ContentAttributes, ContentSearchResult } from '@au/vue-content';
import { contentTypeFilterProperty } from '@au/vue-content-settings';
import { VueDataModel } from '@au/vue-data-model';
import { RECORD_RELATIONSHIP_INJECTION_KEY } from '@au/vue-record-relationship';
import type { RelationshipTypeAttributes } from '@au/vue-record-relationship';
import { QueryClient, VueQueryPlugin } from '@tanstack/vue-query';
import { flushPromises, mount } from '@vue/test-utils';
import type { VueWrapper } from '@vue/test-utils';
import PrimeVue from 'primevue/config';
import ConfirmDialog from 'primevue/confirmdialog';
import ConfirmationService from 'primevue/confirmationservice';
import ToastService from 'primevue/toastservice';
import { vi } from 'vitest';
import { defineComponent, h } from 'vue';
import type { Component } from 'vue';
import { createMemoryHistory, createRouter, RouterView } from 'vue-router';
import { CONTENT_RECORD_RELATIONSHIP_INJECTION_KEY } from '../src/context';
import type { ContentRecordRelationshipContext } from '../src/context';
import { ContentRelationshipDataModel } from '../src/models/ContentRelationshipDataModel';
import type { ContentRelationshipAttributes } from '../src/models/ContentRelationshipDataModel';
import type {
    ContentRelationshipTypeSetting,
    DefaultRelationshipTypeIds,
    ListedContentRelationship,
} from '../src/types';

/**
 * The Journal Entry content type.
 */
export class JournalType extends ContentType {
    override get id() {
        return 'journal';
    }

    override get label() {
        return 'Journal Entry';
    }
}

/**
 * The Workbook Entry content type.
 */
export class WorkbookType extends ContentType {
    override get id() {
        return 'workbook';
    }

    override get label() {
        return 'Workbook Entry';
    }
}

/**
 * The user's relationship types, by name: "echoes" (no inverse), "feeds into" / "draws on" and
 * "led to" / "grew out of".
 */
export const RELATIONSHIP_TYPES: RelationshipTypeAttributes[] = [
    relationshipType(6, 'echoes', null),
    relationshipType(4, 'feeds into', 'draws on'),
    relationshipType(5, 'led to', 'grew out of'),
];

/**
 * @param id Its id
 * @param name Its name
 * @param inverseName Its inverse name
 * @returns A relationship type
 */
export function relationshipType(
    id: number,
    name: string,
    inverseName: string | null
): RelationshipTypeAttributes {
    return {
        id,
        name,
        inverse_name: inverseName,
        prevent_circular_relationships: 0,
        optimistic_lock_version: 0,
        created_by: 3,
        updated_by: 3,
        create_time: null,
        update_time: null,
    };
}

/**
 * Journal entry 111 "led to" workbook entry 128, listed from 111.
 */
export const LED_TO: ListedContentRelationship = {
    id: 28,
    content_id_a: 111,
    content_id_b: 128,
    record_relationship_type_id: 5,
    note: null,
    create_time: '2026-12-20T04:19:02Z',
    isInverse: false,
    label: 'led to',
    otherContent: {
        id: 128,
        type: 'workbook',
        typeLabel: 'Workbook Entries',
        name: 'Read the novels',
    },
};

/**
 * Workbook entry 130 "feeds into" journal entry 111, listed from 111 ("draws on"), with a note.
 */
export const DRAWS_ON: ListedContentRelationship = {
    id: 29,
    content_id_a: 130,
    content_id_b: 111,
    record_relationship_type_id: 4,
    note: 'From the list',
    create_time: '2026-12-20T04:19:02Z',
    isInverse: true,
    label: 'draws on',
    otherContent: {
        id: 130,
        type: 'workbook',
        typeLabel: 'Workbook Entries',
        name: 'Fix the gutters',
    },
};

/**
 * A setting kept as a meta record would be: `{ key, value }`, its key known before it's saved.
 */
export interface SettingRecordAttributes<V> {
    key: string;
    value: V | null;
}

/**
 * A setting's data model, as a storage package's would be.
 */
export class SettingRecord<V> extends VueDataModel<SettingRecordAttributes<V>> {
    constructor(
        key: string,
        private readonly apiResource: ApiResource<SettingRecordAttributes<V>>
    ) {
        super({ key, value: null });
    }

    override get attributeDefaults(): SettingRecordAttributes<V> {
        return { key: '', value: null };
    }

    override get primaryKey(): (keyof SettingRecordAttributes<V> & string)[] {
        return ['key'];
    }

    override get resource() {
        return this.apiResource;
    }
}

/**
 * A fake resource for a setting kept at a key: it answers what's saved, and keeps what's saved.
 * @param key The key
 * @param saved What's saved at first (null: nothing)
 * @returns The resource
 */
export function fakeSettingResource<V>(key: string, saved: V | null) {
    const resource = fakeResource<SettingRecordAttributes<V>>();
    let value = saved;
    resource.view.mockImplementation(async () =>
        value === null ? (null as never) : { key, value: JSON.parse(JSON.stringify(value)) }
    );
    resource.update.mockImplementation(async (_id, data) => {
        value = (data as Partial<SettingRecordAttributes<V>>).value ?? null;
        return { key, value: JSON.parse(JSON.stringify(value)) };
    });
    return resource;
}

/**
 * A saved journal entry, 111 unless the id is null (a new one).
 * @param id Its id
 * @returns Its data model
 */
export function journalEntry(id: number | null = 111) {
    return new ContentDataModel(
        fakeResource<ContentAttributes>(),
        'journal',
        id === null ? undefined : ({ id, type: 'journal', name: 'Rainy' } as ContentAttributes)
    );
}

/**
 * The pages mounted by the test running.
 */
const mountedPages: VueWrapper[] = [];

/**
 * Unmounts the pages the test mounted, so none answers what the next test does (PrimeVue's
 * confirm dialogs share one event bus). Call it after each test.
 */
export function unmountPages(): void {
    mountedPages.splice(0).forEach(page => page.unmount());
    document.body.innerHTML = '';
}

/**
 * What a test page starts with.
 */
export interface PageOptions {
    props?: Record<string, unknown>;
    /** The entry's relationships, as listed */
    relationships?: ListedContentRelationship[];
    relationshipTypes?: RelationshipTypeAttributes[];
    /** The relationship type settings saved (null: nothing; false: no storage) */
    settings?: ContentRelationshipTypeSetting[] | null | false;
    /** The default relationship types saved (null: nothing; false: no storage) */
    defaults?: DefaultRelationshipTypeIds | null | false;
    /** What the content search finds */
    found?: ContentSearchResult[];
}

/**
 * Mounts a component as a routed page, with what the package needs: PrimeVue with its confirm
 * and toast services, a router, TanStack Query, and fake vue-content, vue-record-relationship and
 * content record relationship contexts. The content settings page's condition context is
 * provided, with Journal and Workbook.
 * @param component The component
 * @param options Its props and what the fakes answer
 * @returns The wrapper, the router, the query client and the fakes
 */
export async function mountPage(component: Component, options: PageOptions = {}) {
    const types = new Map<string, ContentType>([
        ['journal', new JournalType()],
        ['workbook', new WorkbookType()],
    ]);
    const searchResource = fakeResource<ContentSearchResult>();
    searchResource.list.mockImplementation(async () => ({
        records: options.found ?? [],
        pagination: null,
    }));
    const relationshipResource = fakeResource<ContentRelationshipAttributes>();
    const listContentRelationships = vi.fn(
        async () =>
            JSON.parse(JSON.stringify(options.relationships ?? [])) as ListedContentRelationship[]
    );
    const settingsResource = fakeSettingResource<ContentRelationshipTypeSetting[]>(
        'content/relationshipTypes',
        options.settings === false ? null : (options.settings ?? null)
    );
    const defaultsResource = fakeSettingResource<DefaultRelationshipTypeIds>(
        'content/defaultRelationshipIdForContentType',
        options.defaults === false ? null : (options.defaults ?? null)
    );
    const context = {
        relationshipResource,
        listContentRelationships,
        createContentRelationshipDataModel: attributes =>
            new ContentRelationshipDataModel(relationshipResource, attributes),
        setContentRelationshipTypeSettingsDataModel: () => undefined,
        createContentRelationshipTypeSettingsDataModel: () =>
            options.settings === false
                ? null
                : (new SettingRecord('content/relationshipTypes', settingsResource) as never),
        setDefaultRelationshipTypesDataModel: () => undefined,
        createDefaultRelationshipTypesDataModel: () =>
            options.defaults === false
                ? null
                : (new SettingRecord(
                      'content/defaultRelationshipIdForContentType',
                      defaultsResource
                  ) as never),
    } satisfies ContentRecordRelationshipContext;

    const Page = defineComponent({
        setup() {
            provideConditionContext({
                propertyOptions: () => [contentTypeFilterProperty([...types.values()])],
            });
            return () => h(component, options.props ?? {});
        },
    });
    const router = createRouter({
        history: createMemoryHistory(),
        routes: [
            { path: '/', component: Page },
            { path: '/elsewhere', component: { render: () => h('p', 'Elsewhere') } },
            {
                path: '/content/:contentType/:action?',
                name: 'content',
                component: { render: () => h('p', 'An entry') },
            },
            {
                path: '/classification/relationship-type',
                name: 'relationshipTypeIndex',
                component: { render: () => h('p', 'Relationship types') },
            },
            {
                path: '/settings/content',
                name: 'contentSettings',
                component: { render: () => h('p', 'Content settings') },
            },
        ],
    });
    await router.push('/');
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const wrapper = mount(
        // ~ With the confirm dialog, as au-sakai's layout has it
        defineComponent({ setup: () => () => [h(RouterView), h(ConfirmDialog)] }),
        {
            attachTo: document.body,
            global: {
                plugins: [
                    PrimeVue,
                    ConfirmationService,
                    ToastService,
                    router,
                    [VueQueryPlugin, { queryClient }],
                ] as never,
                provide: {
                    [CONTENT_INJECTION_KEY as symbol]: {
                        types,
                        getType: (id: string) => types.get(id),
                        searchResource: () => searchResource,
                    },
                    [RECORD_RELATIONSHIP_INJECTION_KEY as symbol]: {
                        listRelationshipTypes: async () =>
                            options.relationshipTypes ?? RELATIONSHIP_TYPES,
                    },
                    [CONTENT_RECORD_RELATIONSHIP_INJECTION_KEY as symbol]: context,
                },
            },
        }
    );
    mountedPages.push(wrapper);
    await flushPromises();
    return {
        wrapper,
        router,
        queryClient,
        relationshipResource,
        listContentRelationships,
        searchResource,
        settingsResource,
        defaultsResource,
    };
}
