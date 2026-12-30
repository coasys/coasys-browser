/**
 * The sound and pictures of a call, by the client's own session. Beside `reader.ts` the only file that
 * uses the client, over a line of its own that is open during a call and sends only what a call needs.
 * Nothing of it is content of a space.
 */
import { withOwn } from '../calls/ice';
import type { MediaSession, Says } from '../calls/call';
import { renewed } from './connectClient';
import { client } from './reader';
import { type Signal, Unlisted } from './unlisted';

const CALLS = new Set([
  'ping', 'request.cancel', 'events.watch', 'runtime.info', 'agent.status', 'agent.get', 'perspective.all',
  'neighbourhood.hasTelepresence', 'neighbourhood.otherAgents', 'neighbourhood.onlineAgents', 'neighbourhood.ownOnlineStatus',
  'neighbourhood.setOnlineStatus', 'neighbourhood.sendSignal', 'neighbourhood.sendBroadcast',
  'sfu.status', 'sfu.getConfig', 'sfu.servesAllMembers', 'sfu.callJoin', 'sfu.callLeave', 'sfu.callAnswerServerOffer',
  'sfu.callRestartIce', 'sfu.callResume', 'sfu.callSetQualityPreference', 'sfu.addIceCandidate', 'sfu.sendData',
]);
/** The label of what each one says about their own sound and picture. */
const SAYS = 'coasys-browser/media';

/** `relay`: everybody is at this executor, so it can pass the media on. Otherwise from person to person, by signals. */
export async function joinMedia(at: { url: string; token: string }, uuid: string, address: string, in_: string | Promise<string>, relay: boolean, sends: Promise<MediaStream>): Promise<MediaSession> {
  const ad4m = client(at.url, at.token, CALLS);
  // A session of an hour that goes on: the node closes a line whose token ended.
  const renew = (token: string) => ad4m.setToken(token);
  const close = () => (renewed.delete(renew), ad4m.close());
  renewed.add(renew);
  sends.catch(() => {});
  try {
    const room = await in_;
    const space = (await ad4m.perspective.all()).find((p) => p.uuid === uuid);
    if (!space) throw new Error('this space is gone');
    const near = space.getNeighbourhoodProxy();
    const sfuConfig = withOwn(await near.sfuConfig(address).catch(() => undefined));
    let mesh = new Map<string, string>();
    if (!relay) {
      const { did } = await ad4m.agent.status();
      const unlisted = new Unlisted(room, () => did ?? '');
      near.addSignalHandler((signal) => unlisted.hear(signal as Signal));
      const listed = near.onlineAgents.bind(near);
      const up = (peer: string) => mesh.get(peer) === 'connected';
      // A list the node can not give, as when its network is slow, is no reason to miss who speaks.
      near.onlineAgents = () => listed().then((l) => unlisted.add(l, up), (e) => { const known = unlisted.add([] as Awaited<ReturnType<typeof listed>>, up); if (known.length) return known; throw e; });
    }
    const session = await near.createSession(room, { neighbourhoodUrl: address, topology: relay ? 'sfu' : 'mesh', ...(sfuConfig ? { sfuConfig } : {}) });
    session.on('peer-state', () => (mesh = session.peerStates()));
    const seen = new Set<() => void>();
    for (const e of ['participant-joined', 'participant-left', 'participant-updated', 'stream-added', 'stream-removed', 'peer-state', 'ended'] as const) session.on(e, () => seen.forEach((f) => f()));
    const tell = () => seen.forEach((f) => f());
    session.onTrack(tell);
    // What somebody says they send: a track that is there and silent looks like one that is muted.
    const says = new Map<string, Says>();
    let mine: Says | undefined;
    const say = () => { if (mine) void session.sendData(SAYS, JSON.stringify(mine)).catch(() => {}); };
    session.onData((m) => {
      if (m.channelLabel !== SAYS || m.data.length > 200) return;
      try {
        const { muted, camera, screen } = JSON.parse(m.data) as Says;
        says.set(m.senderParticipantId, { muted: muted === true, camera: camera === true, screen: screen === true });
        tell();
      } catch { /* not from this browser */ }
    });
    // Who comes later has heard nothing. The first ones get lost while the line to them is made, and from person to person they
    // listen only once they have seen me on the list, which they read every three seconds.
    // Somebody comes and their line connects in one breath: it is said once for both. From person to person every saying is a
    // message to the link server, which drops what a node sends beyond so many a minute, offers of a next call among them.
    let due: ReturnType<typeof setTimeout>[] = [];
    const again = () => { due.forEach(clearTimeout); due = [300, 2500, 5500].map((ms) => setTimeout(say, ms)); };
    session.on('participant-joined', again);
    session.on('peer-state', (_: string, state: string) => state === 'connected' && again());
    // This call goes on in another window, or it could not be kept up.
    let over = '';
    session.on('ended', (e: { reason?: string }) => {
      over = e?.reason === 'replaced' ? 'This call goes on in another window of this device.' : 'The connection of this call is gone. Leave it and join again.';
      tell();
    });
    /** What went wrong at one of them is told as an event, and the call to all of them does not fail. */
    let failed: unknown;
    session.on('error', (e: unknown) => (failed = e ?? true));
    // Till here nobody was told anything.
    await session.join(await sends);
    return {
      others: () => {
        // The relay itself lets go of who is gone. From person to person only the line says it.
        const lines = session.peerStates();
        return session.participants.map((p) => ({ id: p.participantId, who: p.agentDid, stream: p.stream, says: says.get(p.participantId), up: relay || lines.get(p.participantId) === 'connected' }));
      },
      unheard: () => (relay ? session.participants.filter((p) => { const now = says.get(p.participantId); return (!now || !now.muted || now.camera || now.screen) && !p.stream.getTracks().some((t) => t.readyState === 'live' && !t.muted); }).map((p) => p.agentDid) : []),
      send: async (kind, track) => {
        failed = undefined;
        await session.replaceTrack(kind, track);
        if (failed) throw failed;
      },
      say: (now) => ((mine = now), say()),
      relay: Boolean(sfuConfig?.iceServers?.some((s) => s.urls.some((u) => /^turns?:/i.test(u)))),
      over: () => over,
      changed: (f) => void seen.add(f),
      leave: async () => {
        await session.destroy().catch(() => {});
        close();
      },
    };
  } catch (e) {
    close();
    throw e;
  }
}
