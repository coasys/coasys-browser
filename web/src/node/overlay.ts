/**
 * What the handler map does not say, written by hand: which things a node has, which call lists them,
 * which field names one, which events mean "ask again", and for the few actions an interface should offer
 * first: a label, whether to ask before sending, which field is a secret.
 *
 * This file and `map.json` are the only places where a method of the executor is named.
 */
export interface ActionMeta {
  method: string;
  label: string;
  /** create | edit | delete | start, as in `/CAN`. */
  kind: string;
  /** The question the host asks before it sends. `{title}` is the thing's name. */
  confirm?: string;
  /** Fields that must never be shown or kept. */
  secret?: string[];
  labels?: Record<string, string>;
  /**
   * It takes any of the thing's fields by name, as a map under this param, and the names of those to take
   * away under `unset`. The executor says which fields there are and who may write them, not of what type.
   */
  map?: { set: string; unset: string; types: Record<string, string>; hint: string };
  /** The field of the thing without which it can not be done, and what to say then. */
  needs?: { field: string; why: string };
  /** Where a result that is not an error says what was refused. */
  refusals?: string;
}
export interface NounMeta {
  label: string;
  /** The call that lists them, or answers the one there is. */
  read: string;
  /** There is one, not a list. */
  one?: boolean;
  /** Where in the answer the fields are, and where it lists all there can be, each with who may write it. */
  fields?: { values: string; keys: string };
  /** The field of a row that is its address, and the one that is its name (a path, `auth.appName`). */
  id?: string;
  title?: string;
  /** The `Owner` of the guards whose resource this is: `Owns(<owner> …)`. */
  owner?: string;
  /** Events after which the list is asked again. */
  live?: string[];
  /** Actions on the collection, and on one of them. */
  make?: Record<string, ActionMeta>;
  item?: Record<string, ActionMeta>;
}

/** The one call that writes records of a space: a list of creates, updates and deletes, all or none. */
export const WRITE = 'perspective.mutate';

/** What a space can carry a call with, and the read that says so. A call is offered to who may make one. */
export const CARRIES: Record<string, string> = { signals: 'neighbourhood.hasTelepresence', relay: 'sfu.servesAllMembers' };
export const CALLS = 'sfu.callJoin';
/** Who is in a shared space, and the online status of its agents, where it is written who is at which place. */
export const PEOPLE = { members: 'neighbourhood.otherAgents', online: 'neighbourhood.onlineAgents', own: 'neighbourhood.ownOnlineStatus', set: 'neighbourhood.setOnlineStatus' };

/** The thing of the node that is a space: a new one is made in its group. */
export const SPACES = 'Perspective';

export const NODE_NAME = 'This node';

export const NOUNS: Record<string, NounMeta> = {
  Perspective: {
    label: 'Perspectives',
    read: 'perspective.all',
    id: 'uuid',
    title: 'name',
    owner: 'Perspective',
    live: ['perspective-added', 'perspective-updated', 'perspective-removed', 'sync-state-change'],
    make: {
      create: { method: 'perspective.create', label: 'New perspective', kind: 'create', labels: { name: 'Name' } },
      join: { method: 'neighbourhood.join', label: 'Join a neighbourhood', kind: 'create', labels: { url: 'Address of the neighbourhood' } },
    },
    item: {
      rename: { method: 'perspective.update', label: 'Rename', kind: 'edit', labels: { name: 'Name' } },
      remove: { method: 'perspective.remove', label: 'Remove', kind: 'delete', confirm: 'Remove “{title}” from this node? Its data here is deleted.' },
    },
  },
  Language: {
    label: 'Languages',
    read: 'language.all',
    id: 'address',
    title: 'name',
    item: { remove: { method: 'language.remove', label: 'Remove', kind: 'delete', confirm: 'Remove the language “{title}” from this node?' } },
  },
  App: { label: 'Apps with access', read: 'agent.getApps', id: 'requestId', title: 'auth.appName', live: ['apps-changed'] },
  Agent: {
    label: 'Agent',
    read: 'agent.status',
    one: true,
    title: 'did',
    live: ['agent-status-changed'],
    item: {
      lock: { method: 'agent.lock', label: 'Lock', kind: 'start', secret: ['passphrase'], confirm: 'Lock this node? Nothing can be read or written until it is unlocked.' },
      unlock: { method: 'agent.unlock', label: 'Unlock', kind: 'start', secret: ['passphrase'] },
    },
  },
  Runtime: { label: 'Runtime', read: 'runtime.info', one: true, title: 'ad4mExecutorVersion' },
  Settings: { label: 'Settings', read: 'runtime.config', one: true, live: ['config-changed'], fields: { values: 'values', keys: 'keys' },
    item: {
      set: {
        method: 'runtime.setConfig', label: 'Change a setting', kind: 'edit', refusals: 'refused',
        needs: { field: 'file', why: 'this node was started without a config file, so there is nothing to write to' },
        map: {
          set: 'set', unset: 'unset', hint: 'Takes effect when the node starts again',
          types: {
            auto_permit_cap_requests: 'boolean', local_ai_autostart: 'boolean', localhost: 'boolean', mcp_enabled: 'boolean', run_dapp_server: 'boolean',
            hc_admin_port: 'number', hc_app_port: 'number', mcp_port: 'number', port: 'number', sfu_udp_port: 'number',
            local_ai_device: 'string', local_ai_dir: 'string', log_dir: 'string', sfu_bind_addr: 'string', sfu_public_addr: 'string', sfu_stun_server: 'string',
          },
        },
      },
    },
  },
  Session: { label: 'Who is asking', read: 'user.currentSession', one: true, title: 'role' },
};
