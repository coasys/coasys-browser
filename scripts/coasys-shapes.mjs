/**
 * The shapes a space of the Coasys app has today, as We's own code makes them: read from a checkout of it, written to
 * `web/src/ad4m/coasys.json`. Only those somebody makes something of, and where things stand.
 *
 * And the social DNA of the Coasys app, to `web/src/ad4m/discussion.json`: its kinds compiled by We's compiler, the notes We
 * keeps at each (with ours in the same note: the colour, the word, what a call is read for), and its flows lowered to the
 * links We installs. So a space made here reads in We as one that We set up.
 *
 *   WE_DIR=… node scripts/coasys-shapes.mjs      (`we-checkout.mjs`)
 */
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { weCheckout } from './we-checkout.mjs';

const KINDS = ['Topic', 'CollectionBlock', 'TextBlock', 'TaskBlock', 'EventBlock', 'LinkBlock', 'Relationship', 'Placement'];
/** Ours, beside what We says of each: the word, the colour, and in which order a call's things are shown. 0: not looked for by itself. */
const OURS = {
  DiscussionTopic: { label: 'topic', colour: 265, first: 1 }, ActionItem: { label: 'action item', colour: 150, first: 2 }, AgendaItem: { label: 'agenda item', colour: 320, first: 3 },
  Question: { label: 'question', colour: 45, first: 4 }, Position: { label: 'statement', colour: 205, first: 0 },
};
const we = weCheckout();
const pnpm = path.join(we, 'node_modules/.pnpm');
const esbuild = path.join(pnpm, readdirSync(pnpm).filter((d) => d.startsWith('esbuild@')).at(-1), 'node_modules/esbuild/bin/esbuild');
const dir = mkdtempSync(path.join(tmpdir(), 'coasys-shapes-'));
try {
  writeFileSync(`${dir}/in.ts`, `import { SPACE_MODELS } from ${JSON.stringify(`${we}/packages/backend-system/ad4m/src/sdnaEntities.ts`)};
const kinds = ${JSON.stringify(KINDS)};
process.stdout.write(JSON.stringify(SPACE_MODELS.map((m: any) => m.generateSHACL()).filter((s: any) => kinds.includes(s.name)).map((s: any) => s.shape.toJSON())));`);
  // We's classes are written for the older kind of decorators.
  writeFileSync(`${dir}/tsconfig.json`, JSON.stringify({ compilerOptions: { experimentalDecorators: true, useDefineForClassFields: false } }));
  execFileSync(esbuild, [`${dir}/in.ts`, '--bundle', '--platform=node', '--format=cjs', `--tsconfig=${dir}/tsconfig.json`, `--outfile=${dir}/out.cjs`, '--log-level=error'], { env: { ...process.env, NODE_PATH: `${we}/packages/backend-system/ad4m/node_modules` }, stdio: ['ignore', 'inherit', 'inherit'] });
  const shapes = JSON.parse(execFileSync(process.execPath, [`${dir}/out.cjs`], { encoding: 'utf8', maxBuffer: 1 << 26 }));
  const commit = execFileSync('git', ['-C', we, 'rev-parse', 'HEAD'], { encoding: 'utf8' }).trim();
  if (shapes.length !== KINDS.length) throw new Error(`We has ${shapes.length} of the ${KINDS.length}`);
  writeFileSync(new URL('../web/src/ad4m/coasys.json', import.meta.url), `${JSON.stringify({ from: `coasys/we@${commit}`, shapes })}\n`);
  console.log(`${shapes.length} shapes of We ${commit.slice(0, 9)}`);

  const from = (file) => JSON.stringify(`${we}/packages/${file}`);
  writeFileSync(`${dir}/dna.ts`, `import { conversationShapes, conversationTopicWorkflow, deliveryWorkflow } from ${from('templates/cartridges/src/coasys/conversation.ts')};
import { compileManifest } from ${from('backend-system/ad4m/src/manifestCompiler.ts')};
import { annotationLinks, ANNOTATION } from ${from('backend-system/ad4m/src/shapeCodec.ts')};
import { toShaclFlow } from ${from('backend-system/ad4m/src/workflowPort.ts')};
import { Literal } from '@coasys/ad4m';
const ours: any = ${JSON.stringify(OURS)};
const classes: any = {};
const shapes: any[] = [], links: any[] = [];
for (const type of conversationShapes as any[]) {
  Object.assign(classes, compileManifest(type.manifest, { moduleId: 'shape/bundle/coasys/' + type.name, resolveExternal: (n: string) => classes[n] }));
  const shape = classes[type.name].generateSHACL().shape;
  shapes.push(shape.toJSON());
  const input = { name: type.name, description: type.description ?? '', icon: type.icon ?? 'shapes', shapeId: 'we://shapes/bundle/coasys/' + type.name, version: 1, forkedFrom: '', manifest: type.manifest };
  for (const l of annotationLinks(input, shape.toLinks())) {
    const more = l.predicate === ANNOTATION.annotations && l.source.endsWith('Shape') ? { ...ours[type.name], say: { '': type.description } } : undefined;
    links.push({ source: l.source, predicate: l.predicate, target: more ? Literal.from({ ...(Literal.fromUrl(l.target).get() as object), ...more }).toUrl() : l.target });
  }
}
for (const way of [conversationTopicWorkflow, deliveryWorkflow]) {
  const flow = toShaclFlow(way as any);
  const at = Literal.from(flow.name).toUrl();
  links.push(...flow.toLinks().map((l: any) => ({ source: l.source, predicate: l.predicate, target: l.target })), { source: 'ad4m://self', predicate: 'ad4m://has_flow', target: at }, { source: at, predicate: 'ad4m://flow_uri', target: flow.flowUri });
}
process.stdout.write(JSON.stringify({ shapes, links }));`);
  execFileSync(esbuild, [`${dir}/dna.ts`, '--bundle', '--platform=node', '--format=cjs', `--tsconfig=${dir}/tsconfig.json`, `--outfile=${dir}/dna.cjs`, '--log-level=error'], { env: { ...process.env, NODE_PATH: `${we}/packages/backend-system/ad4m/node_modules` }, stdio: ['ignore', 'inherit', 'inherit'] });
  const dna = JSON.parse(execFileSync(process.execPath, [`${dir}/dna.cjs`], { encoding: 'utf8', maxBuffer: 1 << 26 }));
  writeFileSync(new URL('../web/src/ad4m/discussion.json', import.meta.url), `${JSON.stringify({ from: `coasys/we@${commit}`, ...dna })}\n`);
  console.log(`${dna.shapes.length} kinds and ${dna.links.length} statements of the Coasys app`);
} finally {
  rmSync(dir, { recursive: true });
}
