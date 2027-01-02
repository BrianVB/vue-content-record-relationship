# vue-content-record-relationship (`@au/vue-content-record-relationship`)

How content relates to other content: the content form's Related Content box, which relationship types are offered for which content, the type a new relationship starts with on each content type, and the boxes to set those up on the content settings page. Where the settings are kept (user meta, site options) is up to another package. Plan: `../plans/completed/2026-12-20-content-relationships.md`.

## Setup

Install after vue-api's plugin, vue-block, vue-content, vue-record-relationship and vue-content-settings, then the package that keeps the settings:

```ts
app.use(createContentRecordRelationshipPlugin());
app.use(createContentRecordRelationshipUserMetaPlugin()); // ~ keeps them per user
```

Add `@import '@au/vue-content-record-relationship/source.css';` to the app's Tailwind stylesheet.

## The API

The relationships are at `/content-record-relationship/api/v1/content-relationships` (`apiBaseUrl` changes the base). `useContentRecordRelationshipContext()` gives:

- `listContentRelationships(contentId)`: every relationship of an entry, read from its side (`GET ?contentId=`): the record, `isInverse`, `label` (the type's name or inverse name) and `otherContent` (`{ id, type, name }`, named by its registered content type, or "Content" for a type the app doesn't register);
- `createContentRelationshipDataModel(attributes?)`: a `ContentRelationshipDataModel` (`content_id_a`, `content_id_b`, `record_relationship_type_id`, `note`), saved and deleted through `relationshipResource`. Content A relates to content B by the type's name, B to A by its inverse name. `sideOf(contentId)` says which end an entry is, and `setEnds(contentId, side, otherContentId)` sets both.

`useContentRelationshipsQuery(contentId)` is an entry's list (TanStack, key `contentRecordRelationshipQueryKeys.relationships(contentId)`). An add, save or remove marks every entry's list stale (`allRelationships()`), since it changes two.

## The settings

- `content/relationshipTypes` (`CONTENT_RELATIONSHIP_TYPE_SETTINGS_KEY`) is a list of conditional settings (vue-conditional-settings), one per relationship type: `{ relationshipTypeId, conditions }`. With nothing saved every type is offered; otherwise a type is offered for the content its conditions match (or all content, without conditions), so content no setting matches is offered none.
- `content/defaultRelationshipIdForContentType` (`DEFAULT_RELATIONSHIP_TYPES_KEY`) is the default type of each content type, by its ID: `{ "journal": 5 }`. A content type without one is left out.

Matched as the server does:

- `getOfferedRelationshipTypes(types, settings, attributes)`: the types offered for an entry, in the order given;
- `getDefaultRelationshipTypeId(offered, defaults, contentType)`: the only type offered, else the content type's default if it's offered, else none;
- `getRelationshipTypeChoices(offered, side, saved?)`: what a line's type select offers: each type from both sides (`4:a` "feeds into", `4:b` "draws on"), once for a type without an inverse, by name; a saved relationship keeps its type when it's no longer offered.

## Where they're kept

A storage package sets a function that makes a data model for each setting:

```ts
const contentRecordRelationshipContext = getContentRecordRelationshipContext(app);
const userMetaContext = getUserMetaContext(app);
contentRecordRelationshipContext.setContentRelationshipTypeSettingsDataModel(() =>
    userMetaContext.createUserMetaDataModel<ContentRelationshipTypeSetting[]>(
        CONTENT_RELATIONSHIP_TYPE_SETTINGS_KEY
    )
);
contentRecordRelationshipContext.setDefaultRelationshipTypesDataModel(() =>
    userMetaContext.createUserMetaDataModel<DefaultRelationshipTypeIds>(
        DEFAULT_RELATIONSHIP_TYPES_KEY
    )
);
```

Each model is a vue-data-model `VueDataModel` whose attributes have `value` (null while nothing is saved), and whatever else it has, such as a meta record's `key`. It isn't loaded yet but knows its primary key: the boxes load it with that key, change only `value`, and save it. vue-user-meta's `UserMetaDataModel` fits. The app can also pass them as `createContentRecordRelationshipPlugin({ relationshipTypeSettingsDataModel, defaultRelationshipTypesDataModel })`. Without them every type is offered, a new relationship only starts on a type when it's the only one, and the settings boxes don't show.

`useContentRelationshipTypeSettingsQuery()` and `useDefaultRelationshipTypesQuery()` are the settings as saved, shared by the boxes. An empty default list comes back from PHP as `[]`; the query reads it as `{}`.

## The content form's box

`ContentRelationshipsBox`, block key `related-content-box` at position 30 of vue-content's `contentFormLeftCol` (after the text): a vue-components `CollapsibleContentBox` titled "Related Content", with a line to add a relationship, then a line for each of the entry's relationships, sorted by how they read from it, the other entry's type, then its name. A new entry says to save it first. With no relationship types it links to them (their empty list offers "is related to" in one click); with types the settings don't offer for the entry, it links to the content settings.

Each line (`ContentRelationshipForm`) saves on its own, apart from the entry's Save:

- the type, from either side: choosing a side sets which end the entry is, so on a saved line it swaps the two entries;
- the other entry: for a new line, a PrimeVue `AutoComplete` that searches entries of every type by name (vue-content's `useContentSearchQuery()`, the server's page size), without the entry itself; for a saved one, its type (the registered type's label) and its name, linked to its update page;
- Note, which shows the note's own line, or hides it and clears the note;
- Add (once a type and an entry are chosen), or Save (vue-data-model's `saveButtonState()`: a check while nothing changed);
- Remove on a saved line, after PrimeVue's confirm dialog (vue-crud's `useDeleteRecord()`).

The server's errors show under the line (an entry related to itself, the same relationship twice, a circle of a type that prevents them, …). A new line starts on the default type, and again after each add.

## The settings boxes

On vue-content-settings' page (`contentSettings`), after Classification, each only when something keeps its setting:

- `ContentRelationshipTypeSettingsBox` (key `relationshipTypes`, position 30), "Relationship Types": `ConditionalSettingsEditor`, a type per setting (named both ways; one another setting has can't be chosen), conditions on what the page's condition context offers (the content type).
- `DefaultRelationshipTypesSettingsBox` (key `defaultRelationshipTypes`, position 40), "Default Relationship Types": a row per registered content type with a select, "None" or a type. None is left out of what's saved.

Both save with their Save button, show the server's validation errors, ask before leaving with unsaved changes (vue-crud's `useUnsavedChangesGuard()`), and put what they save in the shared queries, so the Related Content box has it. Saved settings are made the clean state in the editors' shape (`toEditableSettings()`, and the defaults in key order), so opening the page changes nothing. With no relationship types, both link to them.

## Development

```sh
npm install
npm run typecheck
npm test   # Vitest with happy-dom: the matching, the data model, the plugin, the box and its lines, and both settings boxes
```
