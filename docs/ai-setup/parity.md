# WE parity inventory

Source: fetched WE origin/dev 9f8a2f31aeddb6f1201be0e4b00baecb1c860ff1. The source schema and area were imported from an archived read-only snapshot, not the differing WE working tree.

The live layout is trees/node/ai-setup.tree. A pointer to a native deed is a bridge location, not a claim that the form field exists in tree state. API keys exist only in the native typed-secret control. Pure WE formatters and draft validation remain source-side; no WE JSON renderer, store or bag runs in the AI page.

| WE file:line | browser file:line | same/different |
| --- | --- | --- |
| `packages/templates/shell/src/AiSettings.schema.ts:30` — text: NonNullable<SchemaNode['children']>[number], | `trees/node/ai-setup.tree:50` | source-owned data/deed; surrounding translated layout |
| `packages/templates/shell/src/AiSettings.schema.ts:35` — children: [text], | `trees/node/ai-setup.tree:50` | source-owned data/deed; surrounding translated layout |
| `packages/templates/shell/src/AiSettings.schema.ts:39` — function endpointField(label: string, name: string, placeholder = ''): SchemaNode { | `trees/node/ai-setup.tree:50` | source-owned data/deed; surrounding translated layout |
| `packages/templates/shell/src/AiSettings.schema.ts:43` — children: [ | `trees/node/ai-setup.tree:50` | source-owned data/deed; surrounding translated layout |
| `packages/templates/shell/src/AiSettings.schema.ts:66` — then: { type: 'we-alert', props: { tone: 'danger' }, children: [{ $: 'weApp.ai.error' }] }, | `trees/node/ai-setup.tree:24` | same literal copy in translated tree |
| `packages/templates/shell/src/AiSettings.schema.ts:72` — children: [ | `trees/node/ai-setup.tree:50` | source-owned data/deed; surrounding translated layout |
| `packages/templates/shell/src/AiSettings.schema.ts:74` — { type: 'we-button', props: { text: 'Cancel', variant: 'soft', onClick: close } }, | `trees/node/ai-setup.tree:657` | same literal copy in translated tree |
| `packages/templates/shell/src/AiSettings.schema.ts:78` — text: 'Save', | `trees/node/ai-setup.tree:50` | source-owned data/deed; surrounding translated layout |
| `packages/templates/shell/src/AiSettings.schema.ts:100` — label: 'API key', | `trees/node/ai-setup.tree:50` | source-owned data/deed; surrounding translated layout |
| `packages/templates/shell/src/AiSettings.schema.ts:102` — description: { | `trees/node/ai-setup.tree:50` | source-owned data/deed; surrounding translated layout |
| `packages/templates/shell/src/AiSettings.schema.ts:106` — children: [ | `trees/node/ai-setup.tree:50` | source-owned data/deed; surrounding translated layout |
| `packages/templates/shell/src/AiSettings.schema.ts:110` — children: [ | `trees/node/ai-setup.tree:50` | source-owned data/deed; surrounding translated layout |
| `packages/templates/shell/src/AiSettings.schema.ts:117` — placeholder: { | `trees/node/ai-setup.tree:50` | source-owned data/deed; surrounding translated layout |
| `packages/templates/shell/src/AiSettings.schema.ts:132` — text: { $: "weApp.ai.aiEndpointForm.apiKeyRemoved ? 'Keep key' : 'Remove key'" }, | `trees/node/ai-setup.tree:964` | different presentation: native form via this tree bridge; defaults/validation source-owned |
| `packages/templates/shell/src/AiSettings.schema.ts:154` — title: 'Discard these settings?', | `trees/node/ai-setup.tree:50` | source-owned data/deed; surrounding translated layout |
| `packages/templates/shell/src/AiSettings.schema.ts:162` — children: [ | `trees/node/ai-setup.tree:50` | source-owned data/deed; surrounding translated layout |
| `packages/templates/shell/src/AiSettings.schema.ts:166` — children: [ | `trees/node/ai-setup.tree:50` | source-owned data/deed; surrounding translated layout |
| `packages/templates/shell/src/AiSettings.schema.ts:170` — children: [{ $: "weApp.ai.aiEndpointForm.id ? 'Edit model server' : 'Add a model server'" }], | `trees/node/ai-setup.tree:964` | different presentation: native form via this tree bridge; defaults/validation source-owned |
| `packages/templates/shell/src/AiSettings.schema.ts:174` — props: { label: 'Server' }, | `trees/node/ai-setup.tree:50` | source-owned data/deed; surrounding translated layout |
| `packages/templates/shell/src/AiSettings.schema.ts:175` — children: [ | `trees/node/ai-setup.tree:50` | source-owned data/deed; surrounding translated layout |
| `packages/templates/shell/src/AiSettings.schema.ts:201` — label: 'Context limit', | `trees/node/ai-setup.tree:50` | source-owned data/deed; surrounding translated layout |
| `packages/templates/shell/src/AiSettings.schema.ts:203` — description: | `trees/node/ai-setup.tree:50` | source-owned data/deed; surrounding translated layout |
| `packages/templates/shell/src/AiSettings.schema.ts:206` — children: [ | `trees/node/ai-setup.tree:50` | source-owned data/deed; surrounding translated layout |
| `packages/templates/shell/src/AiSettings.schema.ts:213` — placeholder: 'e.g. 32768', | `trees/node/ai-setup.tree:50` | source-owned data/deed; surrounding translated layout |
| `packages/templates/shell/src/AiSettings.schema.ts:236` — title: 'Discard these settings?', | `trees/node/ai-setup.tree:50` | source-owned data/deed; surrounding translated layout |
| `packages/templates/shell/src/AiSettings.schema.ts:244` — children: [ | `trees/node/ai-setup.tree:50` | source-owned data/deed; surrounding translated layout |
| `packages/templates/shell/src/AiSettings.schema.ts:248` — children: [ | `trees/node/ai-setup.tree:50` | source-owned data/deed; surrounding translated layout |
| `packages/templates/shell/src/AiSettings.schema.ts:252` — children: [{ $: "weApp.ai.aiForm.id ? 'Edit model' : 'Add a model'" }], | `trees/node/ai-setup.tree:96` | different presentation: native form via this tree bridge; defaults/validation source-owned |
| `packages/templates/shell/src/AiSettings.schema.ts:256` — props: { label: 'Used for' }, | `trees/node/ai-setup.tree:50` | source-owned data/deed; surrounding translated layout |
| `packages/templates/shell/src/AiSettings.schema.ts:257` — children: [ | `trees/node/ai-setup.tree:50` | source-owned data/deed; surrounding translated layout |
| `packages/templates/shell/src/AiSettings.schema.ts:263` — { label: 'Chat', value: 'llm' }, | `trees/node/ai-setup.tree:50` | source-owned data/deed; surrounding translated layout |
| `packages/templates/shell/src/AiSettings.schema.ts:264` — { label: 'Search', value: 'embedding' }, | `trees/node/ai-setup.tree:50` | source-owned data/deed; surrounding translated layout |
| `packages/templates/shell/src/AiSettings.schema.ts:265` — { label: 'Transcription', value: 'transcription' }, | `trees/node/ai-setup.tree:50` | source-owned data/deed; surrounding translated layout |
| `packages/templates/shell/src/AiSettings.schema.ts:266` — { label: 'Speech', value: 'speech' }, | `trees/node/ai-setup.tree:50` | source-owned data/deed; surrounding translated layout |
| `packages/templates/shell/src/AiSettings.schema.ts:276` — label: 'Server', | `trees/node/ai-setup.tree:50` | source-owned data/deed; surrounding translated layout |
| `packages/templates/shell/src/AiSettings.schema.ts:277` — description: { | `trees/node/ai-setup.tree:50` | source-owned data/deed; surrounding translated layout |
| `packages/templates/shell/src/AiSettings.schema.ts:281` — children: [ | `trees/node/ai-setup.tree:50` | source-owned data/deed; surrounding translated layout |
| `packages/templates/shell/src/AiSettings.schema.ts:286` — placeholder: 'Choose a server', | `trees/node/ai-setup.tree:50` | source-owned data/deed; surrounding translated layout |
| `packages/templates/shell/src/AiSettings.schema.ts:297` — label: 'Model', | `trees/node/ai-setup.tree:50` | source-owned data/deed; surrounding translated layout |
| `packages/templates/shell/src/AiSettings.schema.ts:300` — description: { | `trees/node/ai-setup.tree:50` | source-owned data/deed; surrounding translated layout |
| `packages/templates/shell/src/AiSettings.schema.ts:304` — children: [ | `trees/node/ai-setup.tree:50` | source-owned data/deed; surrounding translated layout |
| `packages/templates/shell/src/AiSettings.schema.ts:308` — children: [ | `trees/node/ai-setup.tree:50` | source-owned data/deed; surrounding translated layout |
| `packages/templates/shell/src/AiSettings.schema.ts:315` — placeholder: 'e.g. qwen3:8b', | `trees/node/ai-setup.tree:50` | source-owned data/deed; surrounding translated layout |
| `packages/templates/shell/src/AiSettings.schema.ts:327` — children: [ | `trees/node/ai-setup.tree:50` | source-owned data/deed; surrounding translated layout |
| `packages/templates/shell/src/AiSettings.schema.ts:335` — children: [{ type: 'we-icon', props: { name: 'arrows-clockwise' } }], | `trees/node/ai-setup.tree:76` | same literal copy in translated tree |
| `packages/templates/shell/src/AiSettings.schema.ts:357` — children: [ | `trees/node/ai-setup.tree:50` | source-owned data/deed; surrounding translated layout |
| `packages/templates/shell/src/AiSettings.schema.ts:369` — children: [ | `trees/node/ai-setup.tree:50` | source-owned data/deed; surrounding translated layout |
| `packages/templates/shell/src/AiSettings.schema.ts:376` — text: 'Download it to the server', | `trees/node/ai-setup.tree:50` | source-owned data/deed; surrounding translated layout |
| `packages/templates/shell/src/AiSettings.schema.ts:379` — children: [{ type: 'we-icon', props: { name: 'download-simple' } }], | `trees/node/ai-setup.tree:50` | source-owned data/deed; surrounding translated layout |
| `packages/templates/shell/src/AiSettings.schema.ts:389` — props: { label: 'Name' }, | `trees/node/ai-setup.tree:50` | source-owned data/deed; surrounding translated layout |
| `packages/templates/shell/src/AiSettings.schema.ts:390` — children: [ | `trees/node/ai-setup.tree:50` | source-owned data/deed; surrounding translated layout |
| `packages/templates/shell/src/AiSettings.schema.ts:394` — placeholder: 'The model’s id when left empty', | `trees/node/ai-setup.tree:50` | source-owned data/deed; surrounding translated layout |
| `packages/templates/shell/src/AiSettings.schema.ts:420` — children: [ | `trees/node/ai-setup.tree:50` | source-owned data/deed; surrounding translated layout |
| `packages/templates/shell/src/AiSettings.schema.ts:424` — children: [{ type: 'we-icon', props: { name: 'pencil-simple' } }], | `trees/node/ai-setup.tree:253` | same literal copy in translated tree |
| `packages/templates/shell/src/AiSettings.schema.ts:429` — children: [{ type: 'we-icon', props: { name: 'trash' } }], | `trees/node/ai-setup.tree:271` | same literal copy in translated tree |
| `packages/templates/shell/src/AiSettings.schema.ts:446` — children: [ | `trees/node/ai-setup.tree:50` | source-owned data/deed; surrounding translated layout |
| `packages/templates/shell/src/AiSettings.schema.ts:450` — children: [ | `trees/node/ai-setup.tree:50` | source-owned data/deed; surrounding translated layout |
| `packages/templates/shell/src/AiSettings.schema.ts:454` — children: [ | `trees/node/ai-setup.tree:50` | source-owned data/deed; surrounding translated layout |
| `packages/templates/shell/src/AiSettings.schema.ts:455` — { type: 'we-text', props: { variant: 'label' }, children: [{ $: 'endpoint.name' }] }, | `trees/node/ai-setup.tree:492` | same literal copy in translated tree |
| `packages/templates/shell/src/AiSettings.schema.ts:456` — { type: 'we-badge', props: { size: 'xs' }, children: [{ $: 'endpoint.kindLabel' }] }, | `trees/node/ai-setup.tree:50` | source-owned data/deed; surrounding translated layout |
| `packages/templates/shell/src/AiSettings.schema.ts:469` — children: [ | `trees/node/ai-setup.tree:50` | source-owned data/deed; surrounding translated layout |
| `packages/templates/shell/src/AiSettings.schema.ts:496` — children: [ | `trees/node/ai-setup.tree:50` | source-owned data/deed; surrounding translated layout |
| `packages/templates/shell/src/AiSettings.schema.ts:500` — children: [ | `trees/node/ai-setup.tree:50` | source-owned data/deed; surrounding translated layout |
| `packages/templates/shell/src/AiSettings.schema.ts:501` — { type: 'we-text', props: { variant: 'label' }, children: [{ $: 'found.label' }] }, | `trees/node/ai-setup.tree:492` | same literal copy in translated tree |
| `packages/templates/shell/src/AiSettings.schema.ts:514` — text: 'Add', | `trees/node/ai-setup.tree:50` | source-owned data/deed; surrounding translated layout |
| `packages/templates/shell/src/AiSettings.schema.ts:518` — children: [{ type: 'we-icon', props: { name: 'plus' } }], | `trees/node/ai-setup.tree:94` | same literal copy in translated tree |
| `packages/templates/shell/src/AiSettings.schema.ts:530` — title: 'Model servers', | `trees/node/ai-setup.tree:779` | same literal copy in translated tree |
| `packages/templates/shell/src/AiSettings.schema.ts:533` — children: [ | `trees/node/ai-setup.tree:50` | source-owned data/deed; surrounding translated layout |
| `packages/templates/shell/src/AiSettings.schema.ts:541` — children: [ | `trees/node/ai-setup.tree:50` | source-owned data/deed; surrounding translated layout |
| `packages/templates/shell/src/AiSettings.schema.ts:545` — children: [endpointCard], | `trees/node/ai-setup.tree:50` | source-owned data/deed; surrounding translated layout |
| `packages/templates/shell/src/AiSettings.schema.ts:560` — children: [ | `trees/node/ai-setup.tree:50` | source-owned data/deed; surrounding translated layout |
| `packages/templates/shell/src/AiSettings.schema.ts:561` — { type: 'we-text', props: { variant: 'overline', color: 'text-muted' }, children: ['On this machine'] }, | `trees/node/ai-setup.tree:887` | same literal copy in translated tree |
| `packages/templates/shell/src/AiSettings.schema.ts:565` — children: [detectedRow], | `trees/node/ai-setup.tree:50` | source-owned data/deed; surrounding translated layout |
| `packages/templates/shell/src/AiSettings.schema.ts:577` — children: [ | `trees/node/ai-setup.tree:50` | source-owned data/deed; surrounding translated layout |
| `packages/templates/shell/src/AiSettings.schema.ts:582` — children: [ | `trees/node/ai-setup.tree:50` | source-owned data/deed; surrounding translated layout |
| `packages/templates/shell/src/AiSettings.schema.ts:586` — children: [{ $: 'link.label' }], | `trees/node/ai-setup.tree:50` | source-owned data/deed; surrounding translated layout |
| `packages/templates/shell/src/AiSettings.schema.ts:603` — children: [ | `trees/node/ai-setup.tree:50` | source-owned data/deed; surrounding translated layout |
| `packages/templates/shell/src/AiSettings.schema.ts:607` — text: 'Add a server', | `trees/node/ai-setup.tree:955` | same literal copy in translated tree |
| `packages/templates/shell/src/AiSettings.schema.ts:612` — children: [{ type: 'we-icon', props: { name: 'plus' } }], | `trees/node/ai-setup.tree:94` | same literal copy in translated tree |
| `packages/templates/shell/src/AiSettings.schema.ts:617` — text: 'Look on this machine', | `trees/node/ai-setup.tree:968` | same literal copy in translated tree |
| `packages/templates/shell/src/AiSettings.schema.ts:623` — children: [{ type: 'we-icon', props: { name: 'magnifying-glass' } }], | `trees/node/ai-setup.tree:980` | same literal copy in translated tree |
| `packages/templates/shell/src/AiSettings.schema.ts:643` — children: [ | `trees/node/ai-setup.tree:50` | source-owned data/deed; surrounding translated layout |
| `packages/templates/shell/src/AiSettings.schema.ts:647` — children: [ | `trees/node/ai-setup.tree:50` | source-owned data/deed; surrounding translated layout |
| `packages/templates/shell/src/AiSettings.schema.ts:651` — children: [ | `trees/node/ai-setup.tree:50` | source-owned data/deed; surrounding translated layout |
| `packages/templates/shell/src/AiSettings.schema.ts:652` — { type: 'we-text', props: { variant: 'label' }, children: [{ $: 'model.name' }] }, | `trees/node/ai-setup.tree:492` | same literal copy in translated tree |
| `packages/templates/shell/src/AiSettings.schema.ts:657` — then: { type: 'we-badge', props: { tone: 'accent', size: 'xs' }, children: ['Default'] }, | `trees/node/ai-setup.tree:183` | same literal copy in translated tree |
| `packages/templates/shell/src/AiSettings.schema.ts:665` — children: [ | `trees/node/ai-setup.tree:50` | source-owned data/deed; surrounding translated layout |
| `packages/templates/shell/src/AiSettings.schema.ts:675` — text: 'Make default', | `trees/node/ai-setup.tree:50` | source-owned data/deed; surrounding translated layout |
| `packages/templates/shell/src/AiSettings.schema.ts:691` — children: [ | `trees/node/ai-setup.tree:50` | source-owned data/deed; surrounding translated layout |
| `packages/templates/shell/src/AiSettings.schema.ts:701` — { type: 'we-text', props: { variant: 'footnote' }, children: [{ $: 'model.remoteModel' }] }, | `trees/node/ai-setup.tree:324` | same literal copy in translated tree |
| `packages/templates/shell/src/AiSettings.schema.ts:718` — children: [ | `trees/node/ai-setup.tree:50` | source-owned data/deed; surrounding translated layout |
| `packages/templates/shell/src/AiSettings.schema.ts:722` — children: [ | `trees/node/ai-setup.tree:50` | source-owned data/deed; surrounding translated layout |
| `packages/templates/shell/src/AiSettings.schema.ts:723` — { type: 'we-text', props: { variant: 'label' }, children: [{ $: 'task.name' }] }, | `trees/node/ai-setup.tree:492` | same literal copy in translated tree |
| `packages/templates/shell/src/AiSettings.schema.ts:735` — children: [{ type: 'we-icon', props: { name: 'trash' } }], | `trees/node/ai-setup.tree:271` | same literal copy in translated tree |
| `packages/templates/shell/src/AiSettings.schema.ts:746` — children: [ | `trees/node/ai-setup.tree:50` | source-owned data/deed; surrounding translated layout |
| `packages/templates/shell/src/AiSettings.schema.ts:750` — children: [{ $: 'task.systemPrompt' }], | `trees/node/ai-setup.tree:50` | source-owned data/deed; surrounding translated layout |
| `packages/templates/shell/src/AiSettings.schema.ts:767` — function setupChoice(value: string, icon: string, title: string, text: string): SchemaNode { | `trees/node/ai-setup.tree:50` | source-owned data/deed; surrounding translated layout |
| `packages/templates/shell/src/AiSettings.schema.ts:778` — function setupCard(value: string, icon: string, title: string, text: string): SchemaNode { | `trees/node/ai-setup.tree:50` | source-owned data/deed; surrounding translated layout |
| `packages/templates/shell/src/AiSettings.schema.ts:789` — children: [ | `trees/node/ai-setup.tree:50` | source-owned data/deed; surrounding translated layout |
| `packages/templates/shell/src/AiSettings.schema.ts:803` — children: [ | `trees/node/ai-setup.tree:50` | source-owned data/deed; surrounding translated layout |
| `packages/templates/shell/src/AiSettings.schema.ts:808` — { type: 'we-text', props: { fontWeight: 'semibold' }, children: [title] }, | `trees/node/ai-setup.tree:321` | same literal copy in translated tree |
| `packages/templates/shell/src/AiSettings.schema.ts:812` — children: [text], | `trees/node/ai-setup.tree:50` | source-owned data/deed; surrounding translated layout |
| `packages/templates/shell/src/AiSettings.schema.ts:825` — children: [ | `trees/node/ai-setup.tree:50` | source-owned data/deed; surrounding translated layout |
| `packages/templates/shell/src/AiSettings.schema.ts:827` — ? { type: 'we-text', props: { variant: 'heading-md', tag: 'h2' }, children: ['Set up AI'] } | `trees/node/ai-setup.tree:50` | source-owned data/deed; surrounding translated layout |
| `packages/templates/shell/src/AiSettings.schema.ts:828` — : { type: 'we-text', props: { fontWeight: 'semibold' }, children: ['Set up AI'] }, | `trees/node/ai-setup.tree:321` | same literal copy in translated tree |
| `packages/templates/shell/src/AiSettings.schema.ts:833` — children: [ | `trees/node/ai-setup.tree:50` | source-owned data/deed; surrounding translated layout |
| `packages/templates/shell/src/AiSettings.schema.ts:849` — children: [ | `trees/node/ai-setup.tree:50` | source-owned data/deed; surrounding translated layout |
| `packages/templates/shell/src/AiSettings.schema.ts:854` — children: [ | `trees/node/ai-setup.tree:50` | source-owned data/deed; surrounding translated layout |
| `packages/templates/shell/src/AiSettings.schema.ts:887` — children: [ | `trees/node/ai-setup.tree:50` | source-owned data/deed; surrounding translated layout |
| `packages/templates/shell/src/AiSettings.schema.ts:891` — children: [ | `trees/node/ai-setup.tree:50` | source-owned data/deed; surrounding translated layout |
| `packages/templates/shell/src/AiSettings.schema.ts:895` — children: [ | `trees/node/ai-setup.tree:50` | source-owned data/deed; surrounding translated layout |
| `packages/templates/shell/src/AiSettings.schema.ts:897` — { type: 'we-text', props: { variant: 'label', truncate: true }, children: [{ $: 'item.label' }] }, | `trees/node/ai-setup.tree:492` | same literal copy in translated tree |
| `packages/templates/shell/src/AiSettings.schema.ts:911` — children: [ | `trees/node/ai-setup.tree:50` | source-owned data/deed; surrounding translated layout |
| `packages/templates/shell/src/AiSettings.schema.ts:927` — children: [ | `trees/node/ai-setup.tree:50` | source-owned data/deed; surrounding translated layout |
| `packages/templates/shell/src/AiSettings.schema.ts:928` — { type: 'we-text', props: { variant: 'label' }, children: [{ $: 'runtime.label' }] }, | `trees/node/ai-setup.tree:492` | same literal copy in translated tree |
| `packages/templates/shell/src/AiSettings.schema.ts:940` — children: [footnote({ $: 'line' }, color)], | `trees/node/ai-setup.tree:50` | source-owned data/deed; surrounding translated layout |
| `packages/templates/shell/src/AiSettings.schema.ts:948` — text: { $: 'weApp.ai.localAi.installLabel' }, | `trees/node/ai-setup.tree:50` | source-owned data/deed; surrounding translated layout |
| `packages/templates/shell/src/AiSettings.schema.ts:954` — children: [{ type: 'we-icon', props: { name: 'download' } }], | `trees/node/ai-setup.tree:708` | same literal copy in translated tree |
| `packages/templates/shell/src/AiSettings.schema.ts:971` — children: [ | `trees/node/ai-setup.tree:50` | source-owned data/deed; surrounding translated layout |
| `packages/templates/shell/src/AiSettings.schema.ts:980` — children: [ | `trees/node/ai-setup.tree:50` | source-owned data/deed; surrounding translated layout |
| `packages/templates/shell/src/AiSettings.schema.ts:988` — text: 'Stop', | `trees/node/ai-setup.tree:655` | same literal copy in translated tree |
| `packages/templates/shell/src/AiSettings.schema.ts:996` — children: [{ type: 'we-icon', props: { name: 'stop' } }], | `trees/node/ai-setup.tree:672` | same literal copy in translated tree |
| `packages/templates/shell/src/AiSettings.schema.ts:1007` — text: 'Start', | `trees/node/ai-setup.tree:677` | same literal copy in translated tree |
| `packages/templates/shell/src/AiSettings.schema.ts:1013` — children: [{ type: 'we-icon', props: { name: 'play' } }], | `trees/node/ai-setup.tree:693` | same literal copy in translated tree |
| `packages/templates/shell/src/AiSettings.schema.ts:1041` — text: 'Remove', | `trees/node/ai-setup.tree:732` | same literal copy in translated tree |
| `packages/templates/shell/src/AiSettings.schema.ts:1051` — children: [{ type: 'we-icon', props: { name: 'trash' } }], | `trees/node/ai-setup.tree:271` | same literal copy in translated tree |
| `packages/templates/shell/src/AiSettings.schema.ts:1063` — title: 'Remove local AI?', | `trees/node/ai-setup.tree:50` | source-owned data/deed; surrounding translated layout |
| `packages/templates/shell/src/AiSettings.schema.ts:1065` — children: [ | `trees/node/ai-setup.tree:50` | source-owned data/deed; surrounding translated layout |
| `packages/templates/shell/src/AiSettings.schema.ts:1073` — children: ['Also delete the downloaded models and programs'], | `trees/node/ai-setup.tree:50` | source-owned data/deed; surrounding translated layout |
| `packages/templates/shell/src/AiSettings.schema.ts:1094` — children: [ | `trees/node/ai-setup.tree:50` | source-owned data/deed; surrounding translated layout |
| `packages/templates/shell/src/AiSettings.schema.ts:1096` — title: 'Local AI', | `trees/node/ai-setup.tree:466` | same public local-status wording via pure WE formatter; native guarded deeds |
| `packages/templates/shell/src/AiSettings.schema.ts:1099` — children: [ | `trees/node/ai-setup.tree:50` | source-owned data/deed; surrounding translated layout |
| `packages/templates/shell/src/AiSettings.schema.ts:1107` — children: [ | `trees/node/ai-setup.tree:50` | source-owned data/deed; surrounding translated layout |
| `packages/templates/shell/src/AiSettings.schema.ts:1118` — children: [ | `trees/node/ai-setup.tree:50` | source-owned data/deed; surrounding translated layout |
| `packages/templates/shell/src/AiSettings.schema.ts:1122` — children: [{ $: 'weApp.ai.localAi.device' }], | `trees/node/ai-setup.tree:50` | source-owned data/deed; surrounding translated layout |
| `packages/templates/shell/src/AiSettings.schema.ts:1140` — children: [ | `trees/node/ai-setup.tree:50` | source-owned data/deed; surrounding translated layout |
| `packages/templates/shell/src/AiSettings.schema.ts:1144` — children: [planRow], | `trees/node/ai-setup.tree:50` | source-owned data/deed; surrounding translated layout |
| `packages/templates/shell/src/AiSettings.schema.ts:1157` — children: [{ $: 'weApp.ai.localAi.summary' }], | `trees/node/ai-setup.tree:50` | source-owned data/deed; surrounding translated layout |
| `packages/templates/shell/src/AiSettings.schema.ts:1180` — children: [ | `trees/node/ai-setup.tree:50` | source-owned data/deed; surrounding translated layout |
| `packages/templates/shell/src/AiSettings.schema.ts:1208` — children: [ | `trees/node/ai-setup.tree:50` | source-owned data/deed; surrounding translated layout |
| `packages/templates/shell/src/AiSettings.schema.ts:1212` — children: [runtimeRow], | `trees/node/ai-setup.tree:50` | source-owned data/deed; surrounding translated layout |
| `packages/templates/shell/src/AiSettings.schema.ts:1266` — children: [{ $: 'weApp.ai.error' }], | `trees/node/ai-setup.tree:50` | source-owned data/deed; surrounding translated layout |
| `packages/templates/shell/src/AiSettings.schema.ts:1272` — title: 'Models', | `trees/node/ai-setup.tree:50` | same literal copy in translated tree |
| `packages/templates/shell/src/AiSettings.schema.ts:1275` — children: [ | `trees/node/ai-setup.tree:50` | source-owned data/deed; surrounding translated layout |
| `packages/templates/shell/src/AiSettings.schema.ts:1283` — children: [ | `trees/node/ai-setup.tree:50` | source-owned data/deed; surrounding translated layout |
| `packages/templates/shell/src/AiSettings.schema.ts:1287` — children: [modelCard], | `trees/node/ai-setup.tree:50` | source-owned data/deed; surrounding translated layout |
| `packages/templates/shell/src/AiSettings.schema.ts:1302` — children: [ | `trees/node/ai-setup.tree:50` | source-owned data/deed; surrounding translated layout |
| `packages/templates/shell/src/AiSettings.schema.ts:1306` — text: 'Add a model', | `trees/node/ai-setup.tree:96` | same literal copy in translated tree |
| `packages/templates/shell/src/AiSettings.schema.ts:1313` — children: [{ type: 'we-icon', props: { name: 'plus' } }], | `trees/node/ai-setup.tree:94` | same literal copy in translated tree |
| `packages/templates/shell/src/AiSettings.schema.ts:1340` — children: [ | `trees/node/ai-setup.tree:50` | source-owned data/deed; surrounding translated layout |
| `packages/templates/shell/src/AiSettings.schema.ts:1345` — title: 'Tasks', | `trees/node/ai-setup.tree:50` | source-owned data/deed; surrounding translated layout |
| `packages/templates/shell/src/AiSettings.schema.ts:1348` — children: [ | `trees/node/ai-setup.tree:50` | source-owned data/deed; surrounding translated layout |
| `packages/templates/shell/src/AiSettings.schema.ts:1356` — children: [ | `trees/node/ai-setup.tree:50` | source-owned data/deed; surrounding translated layout |
| `packages/templates/shell/src/AiSettings.schema.ts:1360` — children: [taskCard], | `trees/node/ai-setup.tree:50` | source-owned data/deed; surrounding translated layout |
| `packages/app-shell/src/shared/stores/runtime/aiModelDraft.ts:53` — maxContext: string; | `trees/node/ai-setup.tree:964` | different presentation: native form via this tree bridge; defaults/validation source-owned |
| `packages/app-shell/src/shared/stores/runtime/aiModelDraft.ts:64` — export const AI_SERVICES: { id: string; label: string; kind: AiEndpointKind; baseUrl: string }[] = [ | `trees/node/ai-setup.tree:964` | different presentation: native form via this tree bridge; defaults/validation source-owned |
| `packages/app-shell/src/shared/stores/runtime/aiModelDraft.ts:65` — { id: 'ollama', label: 'Ollama', kind: 'ollama', baseUrl: 'http://127.0.0.1:11434' }, | `trees/node/ai-setup.tree:964` | different presentation: native form via this tree bridge; defaults/validation source-owned |
| `packages/app-shell/src/shared/stores/runtime/aiModelDraft.ts:66` — { id: 'llama-server', label: 'llama-server', kind: 'llama-server', baseUrl: 'http://127.0.0.1:9931' }, | `trees/node/ai-setup.tree:964` | different presentation: native form via this tree bridge; defaults/validation source-owned |
| `packages/app-shell/src/shared/stores/runtime/aiModelDraft.ts:67` — { id: 'vllm', label: 'vLLM', kind: 'vllm', baseUrl: 'http://127.0.0.1:8000' }, | `trees/node/ai-setup.tree:964` | different presentation: native form via this tree bridge; defaults/validation source-owned |
| `packages/app-shell/src/shared/stores/runtime/aiModelDraft.ts:68` — { id: 'speech', label: 'Speech server (speaches)', kind: 'openai-audio', baseUrl: 'http://127.0.0.1:8000' }, | `trees/node/ai-setup.tree:964` | different presentation: native form via this tree bridge; defaults/validation source-owned |
| `packages/app-shell/src/shared/stores/runtime/aiModelDraft.ts:69` — { id: 'anthropic', label: 'Anthropic', kind: 'anthropic', baseUrl: 'https://api.anthropic.com' }, | `trees/node/ai-setup.tree:964` | different presentation: native form via this tree bridge; defaults/validation source-owned |
| `packages/app-shell/src/shared/stores/runtime/aiModelDraft.ts:70` — { id: 'openai', label: 'OpenAI', kind: 'openai', baseUrl: 'https://api.openai.com/v1' }, | `trees/node/ai-setup.tree:964` | different presentation: native form via this tree bridge; defaults/validation source-owned |
| `packages/app-shell/src/shared/stores/runtime/aiModelDraft.ts:71` — { id: 'openrouter', label: 'OpenRouter', kind: 'openai-compatible', baseUrl: 'https://openrouter.ai/api/v1' }, | `trees/node/ai-setup.tree:964` | different presentation: native form via this tree bridge; defaults/validation source-owned |
| `packages/app-shell/src/shared/stores/runtime/aiModelDraft.ts:73` — id: 'gemini', | `trees/node/ai-setup.tree:964` | different presentation: native form via this tree bridge; defaults/validation source-owned |
| `packages/app-shell/src/shared/stores/runtime/aiModelDraft.ts:74` — label: 'Google Gemini', | `trees/node/ai-setup.tree:964` | different presentation: native form via this tree bridge; defaults/validation source-owned |
| `packages/app-shell/src/shared/stores/runtime/aiModelDraft.ts:78` — { id: 'groq', label: 'Groq', kind: 'openai-compatible', baseUrl: 'https://api.groq.com/openai/v1' }, | `trees/node/ai-setup.tree:964` | different presentation: native form via this tree bridge; defaults/validation source-owned |
| `packages/app-shell/src/shared/stores/runtime/aiModelDraft.ts:84` — export const EMPTY_ENDPOINT_FORM: AiEndpointForm = { | `trees/node/ai-setup.tree:964` | different presentation: native form via this tree bridge; defaults/validation source-owned |
| `packages/app-shell/src/shared/stores/runtime/aiModelDraft.ts:93` — maxContext: '', | `trees/node/ai-setup.tree:964` | different presentation: native form via this tree bridge; defaults/validation source-owned |
| `packages/app-shell/src/shared/stores/runtime/aiModelDraft.ts:124` — maxContext: endpoint.maxContext ? String(endpoint.maxContext) : '', | `trees/node/ai-setup.tree:964` | different presentation: native form via this tree bridge; defaults/validation source-owned |
| `packages/app-shell/src/shared/stores/runtime/aiModelDraft.ts:232` — export const EMPTY_MODEL_FORM: AiModelForm = { name: '', kind: 'llm', endpointId: '', remoteModel: '' }; | `trees/node/ai-setup.tree:964` | different presentation: native form via this tree bridge; defaults/validation source-owned |
| `packages/app-shell/src/shared/stores/runtime/aiModelDraft.ts:446` — label: string; | `trees/node/ai-setup.tree:964` | different presentation: native form via this tree bridge; defaults/validation source-owned |
| `packages/app-shell/src/shared/stores/runtime/aiModelDraft.ts:454` — label: ${ENDPOINT_KIND_LABELS[found.kind]} at ${hostOf(found.baseUrl)}, | `trees/node/ai-setup.tree:964` | different presentation: native form via this tree bridge; defaults/validation source-owned |
| `packages/backend-system/ad4m/src/modelAdminAdapter.ts:123` — ...(endpoint.maxNumCtx ? { maxContext: endpoint.maxNumCtx } : {}), | `trees/node/ai-setup.tree:964` | different presentation: native form via this tree bridge; defaults/validation source-owned |
| `packages/backend-system/ad4m/src/modelAdminAdapter.ts:303` — { label: 'Ollama', url: AI_SERVER_INSTALL_LINKS.ollama }, | `trees/node/ai-setup.tree:50` | source-owned data/deed; surrounding translated layout |
| `packages/backend-system/ad4m/src/modelAdminAdapter.ts:304` — { label: 'speaches', url: AI_SERVER_INSTALL_LINKS.speaches }, | `trees/node/ai-setup.tree:50` | source-owned data/deed; surrounding translated layout |
| `packages/backend-system/ad4m/src/modelAdminAdapter.ts:344` — const models = await client.ai.getModels(); | `trees/node/ai-setup.tree:50` | different call owner: node source only; tree reads public snapshot or requests native deed |
| `packages/backend-system/ad4m/src/modelAdminAdapter.ts:348` — client.ai.getDefaultModel(type).catch(() => null), | `trees/node/ai-setup.tree:50` | different call owner: node source only; tree reads public snapshot or requests native deed |
| `packages/backend-system/ad4m/src/modelAdminAdapter.ts:356` — return toModelStatus(await client.ai.modelStatus(id)); | `trees/node/ai-setup.tree:50` | different call owner: node source only; tree reads public snapshot or requests native deed |
| `packages/backend-system/ad4m/src/modelAdminAdapter.ts:360` — const tasks = await client.ai.tasks(); | `trees/node/ai-setup.tree:1005` | different call owner: node source only; tree reads public snapshot or requests native deed |
| `packages/backend-system/ad4m/src/modelAdminAdapter.ts:385` — return (await client.ai.endpoints()).map(toEndpoint); | `trees/node/ai-setup.tree:779` | different call owner: node source only; tree reads public snapshot or requests native deed |
| `packages/backend-system/ad4m/src/modelAdminAdapter.ts:389` — return (await client.ai.detectEndpoints()).map((found) => ({ | `trees/node/ai-setup.tree:779` | different call owner: node source only; tree reads public snapshot or requests native deed |
| `packages/backend-system/ad4m/src/modelAdminAdapter.ts:420` — const id = await client.ai.addModel(toModelInput(draft)); | `trees/node/ai-setup.tree:50` | different call owner: node source only; tree reads public snapshot or requests native deed |
| `packages/backend-system/ad4m/src/modelAdminAdapter.ts:422` — const existing = await client.ai.getDefaultModel(type).catch(() => null); | `trees/node/ai-setup.tree:50` | different call owner: node source only; tree reads public snapshot or requests native deed |
| `packages/backend-system/ad4m/src/modelAdminAdapter.ts:423` — if (!existing) await client.ai.setDefaultModel(type, id); | `trees/node/ai-setup.tree:50` | different call owner: node source only; tree reads public snapshot or requests native deed |
| `packages/backend-system/ad4m/src/modelAdminAdapter.ts:427` — await client.ai.updateModel(id, toModelInput(draft)); | `trees/node/ai-setup.tree:50` | different call owner: node source only; tree reads public snapshot or requests native deed |
| `packages/backend-system/ad4m/src/modelAdminAdapter.ts:431` — await client.ai.removeModel(id); | `trees/node/ai-setup.tree:50` | different call owner: node source only; tree reads public snapshot or requests native deed |
| `packages/backend-system/ad4m/src/modelAdminAdapter.ts:437` — const model = (await client.ai.getModels()).find((m) => m.id === id); | `trees/node/ai-setup.tree:50` | different call owner: node source only; tree reads public snapshot or requests native deed |
| `packages/backend-system/ad4m/src/modelAdminAdapter.ts:439` — await client.ai.setDefaultModel(model.modelType, id); | `trees/node/ai-setup.tree:50` | different call owner: node source only; tree reads public snapshot or requests native deed |
| `packages/backend-system/ad4m/src/modelAdminAdapter.ts:443` — await client.ai.removeTask(id); | `trees/node/ai-setup.tree:1005` | different call owner: node source only; tree reads public snapshot or requests native deed |
| `packages/backend-system/ad4m/src/modelAdminAdapter.ts:456` — return (await client.ai.discoverModels(params)).map((model) => ({ | `trees/node/ai-setup.tree:50` | different call owner: node source only; tree reads public snapshot or requests native deed |
| `packages/backend-system/ad4m/src/modelAdminAdapter.ts:463` — return toEndpoint(await client.ai.addEndpoint(toEndpointInput(draft))); | `trees/node/ai-setup.tree:779` | different call owner: node source only; tree reads public snapshot or requests native deed |
| `packages/backend-system/ad4m/src/modelAdminAdapter.ts:467` — return toEndpoint(await client.ai.updateEndpoint(id, toEndpointInput(draft))); | `trees/node/ai-setup.tree:779` | different call owner: node source only; tree reads public snapshot or requests native deed |
| `packages/backend-system/ad4m/src/modelAdminAdapter.ts:471` — await client.ai.removeEndpoint(id); | `trees/node/ai-setup.tree:779` | different call owner: node source only; tree reads public snapshot or requests native deed |
| `packages/backend-system/ad4m/src/modelAdminAdapter.ts:479` — await client.ai.pullModel(endpointId, remoteModel); | `trees/node/ai-setup.tree:50` | different call owner: node source only; tree reads public snapshot or requests native deed |
| `packages/backend-system/ad4m/src/modelAdminAdapter.ts:490` — return toLocalHardware(await client.ai.localHardware()); | `trees/node/ai-setup.tree:466` | different call owner: node source only; tree reads public snapshot or requests native deed |
| `packages/backend-system/ad4m/src/modelAdminAdapter.ts:493` — return toLocalPlan(await client.ai.localPlan()); | `trees/node/ai-setup.tree:466` | different call owner: node source only; tree reads public snapshot or requests native deed |
| `packages/backend-system/ad4m/src/modelAdminAdapter.ts:496` — return toLocalStatus(await client.ai.localStatus()); | `trees/node/ai-setup.tree:466` | different call owner: node source only; tree reads public snapshot or requests native deed |
| `packages/backend-system/ad4m/src/modelAdminAdapter.ts:514` — return toLocalStatus(await client.ai.localInstall(services ? { services } : {})); | `trees/node/ai-setup.tree:466` | different call owner: node source only; tree reads public snapshot or requests native deed |
| `packages/backend-system/ad4m/src/modelAdminAdapter.ts:518` — return toLocalStatus(await client.ai.localStart()); | `trees/node/ai-setup.tree:466` | different call owner: node source only; tree reads public snapshot or requests native deed |
| `packages/backend-system/ad4m/src/modelAdminAdapter.ts:524` — return toLocalStatus(await client.ai.localStop()); | `trees/node/ai-setup.tree:466` | different call owner: node source only; tree reads public snapshot or requests native deed |
| `packages/backend-system/ad4m/src/modelAdminAdapter.ts:527` — await client.ai.localRemove(deleteFiles); | `trees/node/ai-setup.tree:466` | different call owner: node source only; tree reads public snapshot or requests native deed |
| `packages/templates/shell/src/appSettings/ai.ts:73` — The chat model an app gets when it asks for one. | `trees/node/ai-setup.tree:126` | same area order/copy/layout |
| `packages/templates/shell/src/appSettings/ai.ts:162` — Models | `trees/node/ai-setup.tree:50` | same area order/copy/layout |
| `packages/templates/shell/src/appSettings/ai.ts:163` — The models your apps use, and the server each runs on. Change the default and every app that asks follows. | `trees/node/ai-setup.tree:54` | same area order/copy/layout |
| `packages/templates/shell/src/appSettings/ai.ts:195` — Where models run | `trees/node/ai-setup.tree:303` | same area order/copy/layout |
| `packages/templates/shell/src/appSettings/ai.ts:196` — A server on this computer keeps your words here. A server elsewhere, or a service with your own key, is the fallback when a model cannot run here. | `trees/node/ai-setup.tree:307` | same area order/copy/layout |
| `packages/templates/shell/src/appSettings/ai.ts:235` — Prompts apps use | `trees/node/ai-setup.tree:1005` | same area order/copy/layout |
| `packages/templates/shell/src/appSettings/ai.ts:236` — What each app asks the model to do. | `trees/node/ai-setup.tree:1009` | same area order/copy/layout |

## Remaining parity gaps

- Secret, model and consent forms use native browser chrome, not WE modals. Native steps do not reproduce the modal layout, discard guard or conditional field visibility. The same service labels, URLs, default naming and validation functions are used.
- Model remote-name entry is a native text field. WE’s inline discovered-model combobox and pull control are not reproduced in this form. The existing native endpoint pull deed remains on its own page.
- Native endpoint Address can be left empty to use the chosen preset. WE fills its Address field immediately when the service changes. Saving uses the same preset URL.
- Native Install delegates to the available chooser when the desktop offers model choices, otherwise to Install. Real installation and persistence still require Marvin’s desktop QA.
- Snapshot lists are capped at 100 models/endpoints/tasks. The whole structured field is not truncated mid-JSON.
- Connected apps remains the native Settings card, with the current WE sentence and the same revoke/remove deeds.
