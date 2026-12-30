/**
 * Every RPC method of the executor, sorted by what it is to an interface. The rule comes first (a read is
 * something to ask for, anything else an action); the lists below it are the exceptions, set by hand.
 * The scope column is read from the guard alone.
 *
 *   node scripts/node-sort.mjs            prints the counts and the table (markdown)
 */
import { readFileSync } from 'node:fs';

const map = JSON.parse(readFileSync(new URL('../web/src/node/map.json', import.meta.url), 'utf8'));

const KINDS = { N: 'noun to ASK', A: 'action (CAN, EMIT)', L: 'live subscription', S: 'stream or session', K: 'secret or key ceremony', X: 'internal' };
/** The exceptions. A name ending in `*` is a prefix. */
const BY_HAND = {
  L: ['perspective.subscribe', 'perspective.disposeQuery', 'perspective.resyncSubscription', 'events.*'],
  S: [
    // A call: WebRTC setup and its data channel.
    'sfu.addIceCandidate', 'sfu.callAnswerServerOffer', 'sfu.callJoin', 'sfu.callLeave', 'sfu.callRestartIce', 'sfu.callResume', 'sfu.callSetQualityPreference', 'sfu.sendData',
    // Speech in, text out; a model's answer in pieces; an agent run.
    'ai.transcriptionOpen', 'ai.transcriptionClose', 'ai.sessionSend', 'ai.sessionCancel', 'ai.prompt', 'ai.embed', 'perspective.runAgent',
    // Files in pieces.
    'data.*',
    // A transaction held open on the executor.
    'perspective.createBatch', 'perspective.commitBatch', 'perspective.discardBatch',
    // SIGNAL: passed on, not stored.
    'neighbourhood.sendSignal', 'neighbourhood.sendBroadcast',
  ],
  K: [
    'agent.generate', 'agent.import', 'agent.lock', 'agent.unlock', 'agent.sign', 'agent.signSessionStatement',
    'agent.requestCapability', 'agent.permitCapability', 'agent.generateJwt',
    'agent.entanglementProofPreflight', 'agent.addEntanglementProofs', 'agent.deleteEntanglementProofs',
    'identity.acceptJoin', 'identity.cancelJoin', 'identity.claimOffer', 'identity.cosignIncept', 'identity.openOffer', 'identity.postRequest', 'identity.deleteRequest',
    'identity.prepareDevice', 'identity.endPrepared', 'identity.publish', 'identity.rekey', 'identity.signHolderFact', 'identity.unwrapRecordKey', 'identity.unlinkSelf',
    'identity.recordPut', 'identity.resetLog', 'identity.joinStatus',
    'user.loginWithKey', 'user.redeemCode', 'user.sessionChallenge', 'user.renewSession', 'user.logout', 'user.endAllSessions', 'user.revokeAllSessions',
    'host.join', 'runtime.setUnytMembraneProof', 'runtime.unytAgentKey', 'runtime.unytHotAgentPubkey',
  ],
  X: [
    'runtime.addHcAgentInfos', 'runtime.hcAgentInfos', 'runtime.networkMetrics', 'runtime.openLink', 'runtime.unytReinstallDna', 'runtime.unytInitializeNetwork',
    'sfu.ensureMembership', 'sfu.cascadeStatus', 'sfu.sfuPeerForNeighbourhood', 'sfu.sfuPeersForNeighbourhood', 'sfu.servesAllMembers', 'sfu.servesAgents',
    'identity.inboxPut', 'identity.inboxAck', 'identity.inboxSealed', 'identity.keyOwner',
    'perspective.evaluateGetters', 'perspective.getSubjectData', 'perspective.subjectClassesOf', 'perspective.languageLog', 'perspective.publishSnapshot',
    'expression.getRaw', 'language.source',
  ],
  // Not reads to the client, yet they change nothing: they answer a question.
  N: ['agent.isLocked'],
};
/** Inside a space these become ASK and EMIT of the space, not of the node. */
const IN_SPACE_LOW = /^perspective\.(addLink|addLinks|addLinkExpression|removeLink|removeLinks|updateLink|linkMutations|queryLinks|queryProlog|querySparql|modelQuery|mutate)$/;

const byHand = (name) => Object.entries(BY_HAND).find(([, list]) => list.some((p) => (p.endsWith('*') ? name.startsWith(p.slice(0, -1)) : p === name)))?.[0];
const scope = (g) =>
  ({ Operator: 'node', Executor: 'node', Open: 'anyone', Inline: 'connection', Cap: 'home', CapAnyPointer: 'home', UserOrOperator: 'home', UserLoginOrOperator: 'home' })[g.kind] ??
  (g.owner === 'Perspective' ? 'space' : `home/${g.owner}`);
const guardText = (g) => (g.kind === 'Owns' ? `Owns ${g.owner} by ${g.id}` : g.kind) + (g.cap ? ` ${g.cap.domain}:${g.cap.action}` : '') + (g.localOnly ? ', local' : '');

export const sorted = Object.entries(map.methods).map(([name, m]) => {
  const kind = byHand(name) ?? (m.read ? 'N' : 'A');
  return { name, kind, scope: scope(m.guard), guard: guardText(m.guard), flags: [m.read && 'read', m.long && 'long', m.opens && 'opens'].filter(Boolean).join(' '), low: IN_SPACE_LOW.test(name) };
});

if (import.meta.url === `file://${process.argv[1]}`) {
  const count = (key) => sorted.reduce((all, m) => ((all[m[key]] = (all[m[key]] ?? 0) + 1), all), {});
  const kinds = count('kind');
  console.log(`${sorted.length} methods at ${map.commit.slice(0, 10)} (${sorted.filter((m) => m.scope === 'connection').length} of them handled on the socket itself, not in the guard table)\n`);
  console.log('| Kind | Count | By rule | By hand |\n|---|---|---|---|');
  for (const [k, label] of Object.entries(KINDS)) {
    const hand = sorted.filter((m) => m.kind === k && byHand(m.name)).length;
    console.log(`| ${label} | ${kinds[k] ?? 0} | ${(kinds[k] ?? 0) - hand} | ${hand} |`);
  }
  console.log(`\nScopes, from the guard: ${Object.entries(count('scope')).map(([k, v]) => `${k} ${v}`).join(', ')}`);
  console.log(`Low-level reads and writes inside a space (links, queries, mutate): ${sorted.filter((m) => m.low).length}`);
  const cross = {};
  for (const m of sorted) ((cross[m.scope.split('/')[0]] ??= {})[m.kind] = (cross[m.scope.split('/')[0]][m.kind] ?? 0) + 1);
  console.log(`\n| Scope | ${Object.keys(KINDS).join(' | ')} |\n|---|${Object.keys(KINDS).map(() => '---').join('|')}|`);
  for (const [s, row] of Object.entries(cross)) console.log(`| ${s} | ${Object.keys(KINDS).map((k) => row[k] ?? 0).join(' | ')} |`);
  console.log('\n| Method | Kind | Scope | Guard | Flags |\n|---|---|---|---|---|');
  for (const m of sorted) console.log(`| ${m.name} | ${m.kind}${m.low ? '*' : ''} | ${m.scope} | ${m.guard} | ${m.flags} |`);
}
