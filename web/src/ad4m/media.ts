/**
 * The sound and pictures of a call, by the client's own session. Beside `reader.ts` the only file that
 * uses the client, over a line of its own that is open during a call and sends only what a call needs.
 * Nothing of it is content of a space.
 */
import type { MediaSession } from '../call';
import { client } from './reader';

const CALLS = new Set([
  'ping', 'request.cancel', 'events.watch', 'runtime.info', 'agent.status', 'agent.get', 'perspective.all',
  'neighbourhood.hasTelepresence', 'neighbourhood.otherAgents', 'neighbourhood.onlineAgents', 'neighbourhood.ownOnlineStatus',
  'neighbourhood.setOnlineStatus', 'neighbourhood.sendSignal', 'neighbourhood.sendBroadcast',
  'sfu.status', 'sfu.getConfig', 'sfu.servesAllMembers', 'sfu.callJoin', 'sfu.callLeave', 'sfu.callAnswerServerOffer',
  'sfu.callRestartIce', 'sfu.callResume', 'sfu.callSetQualityPreference', 'sfu.addIceCandidate',
]);

/** `relay`: everybody is at this executor, so it can pass the media on. Otherwise from person to person, by signals. */
export async function joinMedia(at: { url: string; token: string }, uuid: string, address: string, room: string, relay: boolean, own: MediaStream): Promise<MediaSession> {
  const ad4m = client(at.url, at.token, CALLS);
  try {
    const space = (await ad4m.perspective.all()).find((p) => p.uuid === uuid);
    if (!space) throw new Error('this space is gone');
    const near = space.getNeighbourhoodProxy();
    const sfuConfig = await near.sfuConfig(address).catch(() => undefined);
    const session = await near.createSession(room, { neighbourhoodUrl: address, topology: relay ? 'sfu' : 'mesh', ...(sfuConfig ? { sfuConfig } : {}) });
    const seen = new Set<() => void>();
    for (const e of ['participant-joined', 'participant-left', 'participant-updated', 'stream-added', 'stream-removed', 'ended'] as const) session.on(e, () => seen.forEach((f) => f()));
    session.onTrack(() => seen.forEach((f) => f()));
    await session.join(own);
    return {
      others: () => session.participants.map((p) => ({ id: p.participantId, who: p.agentDid, stream: p.stream })),
      changed: (f) => void seen.add(f),
      leave: async () => {
        await session.destroy().catch(() => {});
        ad4m.close();
      },
    };
  } catch (e) {
    ad4m.close();
    throw e;
  }
}
