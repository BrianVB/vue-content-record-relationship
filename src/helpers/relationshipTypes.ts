import { getApplyingSettings } from '@au/vue-conditional-settings';
import type { ConditionAttributes } from '@au/vue-conditional-settings';
import type { RelationshipTypeAttributes } from '@au/vue-record-relationship';
import type { RelationshipSide } from '../models/ContentRelationshipDataModel';
import type { ContentRelationshipTypeSetting, DefaultRelationshipTypeIds } from '../types';

// ~ Which relationship types the content form offers, and the type a new relationship starts
// ~ with: port of the server's `AbstractContentRelationshipTypeHelper` and
// ~ `ContentRelationshipHelper::getOfferedRelationshipTypes()`, with vue-conditional-settings'
// ~ matcher, so the form offers what the server would.

/**
 * @param settings The relationship type settings
 * @param contentAttributes The entry's attributes, as the conditions test them
 * @returns The relationship types the settings offer for the entry, each once, in the settings'
 * order
 */
export function getRelationshipTypeIdsForContent(
    settings: readonly ContentRelationshipTypeSetting[],
    contentAttributes: ConditionAttributes
): number[] {
    const relationshipTypeIds = getApplyingSettings(settings, contentAttributes)
        .map(setting => setting.relationshipTypeId)
        .filter((relationshipTypeId): relationshipTypeId is number => relationshipTypeId !== null)
        .map(Number);
    return [...new Set(relationshipTypeIds)];
}

/**
 * The relationship types offered for an entry: with no settings saved, every type; otherwise the
 * types of the settings whose conditions match it (possibly none).
 * @param relationshipTypes Every relationship type the API lists, in the order to offer them
 * @param settings The relationship type settings
 * @param contentAttributes The entry's attributes, as the conditions test them
 * @returns The offered types, in the order given
 */
export function getOfferedRelationshipTypes(
    relationshipTypes: readonly RelationshipTypeAttributes[],
    settings: readonly ContentRelationshipTypeSetting[],
    contentAttributes: ConditionAttributes
): RelationshipTypeAttributes[] {
    if (!settings.length) {
        return [...relationshipTypes];
    }
    const offeredIds = getRelationshipTypeIdsForContent(settings, contentAttributes);
    return relationshipTypes.filter(relationshipType =>
        offeredIds.includes(Number(relationshipType.id))
    );
}

/**
 * The relationship type a new relationship starts with: the only one offered, else the content
 * type's default if it's offered, else none.
 * @param offeredTypes The relationship types offered for the entry
 * @param defaults The default relationship types, by content type
 * @param contentType The entry's content type
 * @returns The type's id, or null
 */
export function getDefaultRelationshipTypeId(
    offeredTypes: readonly RelationshipTypeAttributes[],
    defaults: DefaultRelationshipTypeIds,
    contentType: string
): number | null {
    const defaultId =
        offeredTypes.length === 1 ? Number(offeredTypes[0].id) : (defaults[contentType] ?? null);
    return defaultId !== null && offeredTypes.some(type => Number(type.id) === Number(defaultId))
        ? Number(defaultId)
        : null;
}

/**
 * A relationship type read from one side, as the line's type select offers it.
 */
export interface RelationshipTypeChoice {
    /** `<id>:<side>`, e.g. `4:b` */
    value: string;
    /** The type's name from that side, e.g. "draws on" */
    label: string;
}

/**
 * The types a relationship's line offers: each type from both sides, by name. A type without an
 * inverse reads the same both ways, so it's offered once, from the entry's current side. A saved
 * relationship keeps its type even when it's no longer offered, labeled as the API listed it.
 * @param offeredTypes The relationship types offered for the entry
 * @param side Which end the entry is now
 * @param saved A saved relationship's type and label, if it's one
 * @returns The choices, sorted by label
 */
export function getRelationshipTypeChoices(
    offeredTypes: readonly RelationshipTypeAttributes[],
    side: RelationshipSide,
    saved: { relationshipTypeId: number; label: string } | null = null
): RelationshipTypeChoice[] {
    const choices: RelationshipTypeChoice[] = [];
    for (const relationshipType of offeredTypes) {
        if (relationshipType.inverse_name) {
            choices.push({ value: `${relationshipType.id}:a`, label: relationshipType.name ?? '' });
            choices.push({
                value: `${relationshipType.id}:b`,
                label: relationshipType.inverse_name,
            });
        } else {
            choices.push({
                value: `${relationshipType.id}:${side}`,
                label: relationshipType.name ?? '',
            });
        }
    }
    if (saved && !offeredTypes.some(type => Number(type.id) === saved.relationshipTypeId)) {
        choices.push({ value: `${saved.relationshipTypeId}:${side}`, label: saved.label });
    }
    return choices.sort((first, second) => first.label.localeCompare(second.label));
}

/**
 * @param choice A choice's value, `<id>:<side>`
 * @returns The relationship type and the side
 */
export function parseRelationshipTypeChoice(choice: string): {
    relationshipTypeId: number;
    side: RelationshipSide;
} {
    const [id, side] = choice.split(':');
    return { relationshipTypeId: Number(id), side: side === 'b' ? 'b' : 'a' };
}
