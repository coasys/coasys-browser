/** What this page asks for at a sign-in, and nothing beside it. */
import { AI_BY_CONNECT } from '../node/byConnect';

const may = (domain: string, can: string[]) => ({ with: { domain, pointers: ['*'] }, can });
/**
 * `expression` is for the pictures of people, which are files of a language, and to keep the text of a view as one; `language` to
 * find which. `artificial intelligence` is for the agent of the node: to begin a conversation and read it,
 * and to write down what is said in a call.
 */
export const ASK = {
  read: [may('agent', ['READ']), may('expression', ['READ']), may('perspective', ['READ', 'SUBSCRIBE'])],
  // `agent` UPDATE is the only right by which one's own public profile is written. It opens more than that: docs/me.md has the list.
  write: [may('agent', ['READ', 'UPDATE']), may('expression', ['READ', 'CREATE']), may('perspective', ['READ', 'SUBSCRIBE', 'CREATE', 'UPDATE', 'DELETE']), may('neighbourhood', ['READ', 'CREATE', 'UPDATE']),
    // To share a space the node makes a link language for it, from a template it knows.
    may('language', ['READ', 'CREATE']), may('runtime.known_link_languages', ['READ']),
    // What one used at a host and what is left, to read only.
    may('runtime.hosting', ['READ']), ...(AI_BY_CONNECT ? [may('artificial intelligence', ['READ', 'CREATE', 'PROMPT', 'TRANSCRIBE'])] : [])],
};
