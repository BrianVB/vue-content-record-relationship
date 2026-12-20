// @vitest-environment happy-dom
import { createBlockRegistry, getBlockRegistry } from '@au/vue-block';
import { CONTENT_SETTINGS_BLOCK_NODE } from '@au/vue-content-settings';
import { VueDataModel } from '@au/vue-data-model';
import { describe, expect, it, vi } from 'vitest';
import { createApp } from 'vue';
import { getContentRecordRelationship } from '../src/context';
import { createContentRecordRelationship } from '../src/plugin';

const get = vi.fn(async () => ({ response: new Response(), body: [{ id: 28 }] }));
const resource = vi.fn((baseUrl: string, name: string) => ({ baseUrl, name }));
vi.mock('@au/vue-api', () => ({ getApi: () => ({ client: { get }, resource }) }));

/**
 * A setting's data model, as a storage package's would be.
 */
class Setting extends VueDataModel<{ value: unknown }> {
    override get attributeDefaults() {
        return { value: null };
    }

    override get resource() {
        return {} as never;
    }
}

/**
 * @param app The app
 * @returns The content settings boxes that show, in order
 */
function settingsBoxesOf(app: ReturnType<typeof createApp>) {
    return getBlockRegistry(app)
        .resolve({ name: CONTENT_SETTINGS_BLOCK_NODE, scope: {} }, {}, false)
        .map(entry => [entry.key, entry.position]);
}

describe('createContentRecordRelationship', () => {
    it("adds the box to the content form's left column, after the text", () => {
        const app = createApp({});
        app.use(createBlockRegistry()).use(createContentRecordRelationship());
        const scope = { contentDataModel: {}, contentType: {} };
        const [entry] = getBlockRegistry(app).resolve(
            { name: 'contentFormLeftCol', scope },
            {},
            false
        );
        expect(entry).toMatchObject({
            key: 'related-content-box',
            position: 30,
            props: { contentDataModel: scope.contentDataModel, contentType: scope.contentType },
        });
    });

    it("lists an entry's relationships by its id, and makes its relationships' resource", async () => {
        const app = createApp({});
        app.use(createBlockRegistry()).use(createContentRecordRelationship());
        const context = getContentRecordRelationship(app);

        expect(await context.listContentRelationships(111)).toEqual([{ id: 28 }]);
        expect(get).toHaveBeenCalledWith(
            '/content-record-relationship/api/v1/content-relationships',
            { query: { contentId: 111 }, signal: undefined }
        );
        expect(context.relationshipResource).toEqual({
            baseUrl: '/content-record-relationship/api/v1',
            name: 'content-relationships',
        });
    });

    it('shows each settings box only once something keeps its setting', () => {
        const app = createApp({});
        app.use(createBlockRegistry()).use(createContentRecordRelationship());
        const context = getContentRecordRelationship(app);
        expect(settingsBoxesOf(app)).toEqual([]);
        expect(context.createContentRelationshipTypeSettingsDataModel()).toBeNull();

        context.setContentRelationshipTypeSettingsDataModel(() => new Setting() as never);
        context.setDefaultRelationshipTypesDataModel(() => new Setting() as never);

        // ~ After Classification (20)
        expect(settingsBoxesOf(app)).toEqual([
            ['relationshipTypes', 30],
            ['defaultRelationshipTypes', 40],
        ]);
        expect(context.createDefaultRelationshipTypesDataModel()).toBeInstanceOf(Setting);
    });
});
