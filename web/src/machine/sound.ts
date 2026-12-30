/** The microphone and the camera a call begins with, on this computer: in a program and in a web page alike. */
import { chosen } from '../calls/devices';
import type { Thing } from './index';

export class Sound {
  private list: { kind: 'audio' | 'video'; id: string; label: string }[] = [];
  private named = false;
  constructor(private changed: () => void) {
    void this.read();
    navigator.mediaDevices?.addEventListener('devicechange', () => void this.read());
  }
  private async read(): Promise<void> {
    const all = (await navigator.mediaDevices?.enumerateDevices().catch(() => [])) ?? [];
    this.named = all.some((d) => d.label);
    this.list = all.filter((d) => d.deviceId && ['audioinput', 'videoinput'].includes(d.kind)).map((d) => ({ kind: d.kind === 'audioinput' ? 'audio' : 'video', id: d.deviceId, label: d.label }));
    this.changed();
  }
  private pick(kind: 'audio' | 'video', label: string) {
    const options = this.list.filter((d) => d.kind === kind).map((d, i) => ({ value: d.id, label: d.label || `${label} ${i + 1}` }));
    return { now: options.find((o) => o.value === chosen(kind))?.label ?? (options.length ? 'the one the system chooses' : 'none was found'), deeds: options.length ? [{ name: kind, label: `Choose the ${label}`, params: [{ name: 'id', label, type: 'choice', options: [{ value: ' ', label: 'the one the system chooses' }, ...options] }], run: async (v: Record<string, unknown>) => (chosen(kind, String(v.id).trim()), this.changed()) }] : [] };
  }
  thing(): Thing {
    const [mic, camera] = [this.pick('audio', 'microphone'), this.pick('video', 'camera')];
    return { name: 'Sound', label: 'Microphone and camera', oneLabel: 'choice', one: true, whatFor: 'What a call begins with on this computer', fields: [{ name: 'mic', label: 'microphone' }, { name: 'camera', label: 'camera' }],
      all: [{ id: '-', title: 'Microphone and camera', values: { mic: mic.now, camera: camera.now }, deeds: [...mic.deeds, ...camera.deeds, ...(this.named || !navigator.mediaDevices ? [] : [{ name: 'names', label: 'Show their names', whatFor: 'They are opened for a moment', run: async () => { const s = await navigator.mediaDevices.getUserMedia({ audio: true, video: true }).catch(() => navigator.mediaDevices.getUserMedia({ audio: true })).catch(() => { throw new Error('None could be opened'); }); for (const t of s.getTracks()) t.stop(); await this.read(); } }])] }] };
  }
}
