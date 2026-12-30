/**
 * Whether a kind comes with the browser, decided by the address of the kind alone.
 * One list, the classes We keeps for itself (`WE_PLUMBING_CLASSES`), written as the
 * addresses this browser already uses, plus anything that lives under `ad4m://`.
 * A later map can ask the same question. Nothing here is named by what people call it.
 */
const PLUMBING = new Set([
  'we://Space',
  'we://CollectionBlock',
  'we://SpaceLandmark',
  'we://Shape',
  'we://AgentSettings',
  'we://SpacePreference',
  'we://SpaceTemplatePreference',
  'we://Template',
  'we://Theme',
  'we://BundleListing',
  'we://ReadMarker',
  'we://MutedAgent',
  'we://Conversation',
  'we://DirectMessage',
  'we://Policy',
  'we://Role',
  'we://RoleGrant',
  'we://RoleRevocation',
  'we://Wiring',
  'we://SignalType',
  'we://TaskState',
  'we://RelationshipType',
  'we://InvolvementType',
  'we://Signal',
  'we://Involvement',
  'we://Placement',
  'we://TypeStyle',
  'we://EdgeRoute',
  'we://ModelRun',
  'we://Amendment',
  'we://TextBlock',
]);

export function builtIn(address: string): boolean {
  return address.startsWith('ad4m://') || PLUMBING.has(address);
}

/**
 * Whether We writes this kind itself, and puts it back to how it wrote it whenever somebody opens the place there: a field that was
 * added to it would be gone. What a bundle of We's or a person there made has a longer address.
 */
export const keptByWe = (address: string): boolean => /^we:\/\/[^/]+$/.test(address);
/** What every kind of We's is one of: it says nothing about any of them. */
const ANY = 'we://WeNodeShape';
/** Of We's own, and all of it is something said: such a kind came with the chat of a place. It stands in that, and is no thing one makes or looks through. */
export const ofTheChat = (i: { at?: string; is?: { what?: string; field?: string }[] }): boolean => Boolean(i.at && keptByWe(i.at) && i.is?.length && i.is.every((x) => !x.field) && (builtIn(i.at) || i.is.some((x) => x.what !== ANY)));
