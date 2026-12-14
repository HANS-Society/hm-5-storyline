import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = file => readFileSync(new URL('../../../storyline/' + file, import.meta.url), 'utf8');
const story = read('STORYLINE.md').replaceAll('\r\n', '\n');
const manifest = JSON.parse(read('scenes.json'));
const section = name => story.split('\n## ' + name + '\n')[1].split(/^## /m)[0];
const [intro, ...blocks] = section('Scenes').split(/^### Scene \d{2}\b.*$/m);
const scenes = blocks.map(block => block.replaceAll('**', '').trim());
const timing = /^(\d+)\s*[-–]\s*(\d+) seconds?\s*·\s*(\d+) seconds?$/gm;

function cuts() {
  return scenes.map((scene, i) => {
    const matches = [...scene.matchAll(timing)];
    assert.equal(matches.length, 1, 'Expected one range in scene ' + (i + 1));
    const [start, end, duration] = matches[0].slice(1).map(Number);
    return { start, end, duration };
  });
}

test('The manifest counts timed scenes, including the closing card', () => {
  const count = cuts().length;
  assert.ok(count >= 2 && count <= 6);
  assert.deepEqual(manifest, { scenes: count });
  const words = ['zero', 'one', 'two', 'three', 'four', 'five', 'six'];
  const stated = intro.match(/\b(\w+) scenes\b/i)?.[1];
  assert.ok(stated === words[count] || stated === String(count), 'Scene count in the intro is stale');
});

test('No reversed, zero-length or mislabelled shot can hide inside the total', () => {
  for (const { start, end, duration } of cuts()) {
    assert.ok(start < end, 'Empty or reversed shot at ' + start);
    assert.equal(end - start, duration, 'Wrong duration at ' + start);
  }
});

test('A missing second and a repeated second cannot cancel each other out', () => {
  let next = 0;
  for (const { start, end } of cuts()) {
    assert.equal(start, next, 'Unexpected cut before second ' + end);
    next = end;
  }
});

test('The final cut and both runtime promises agree with the full running time', () => {
  const timeline = cuts();
  const total = timeline.reduce((sum, cut) => sum + cut.duration, 0);
  assert.ok(total >= 30 && total <= 60, 'Outside the requested 30 to 60 seconds');
  assert.equal(timeline.at(-1).end, total);
  for (const note of [section('TL;DR'), intro]) {
    const runtime = note.match(/\b(\d+)[- ]seconds?\b/i);
    assert.ok(runtime, 'Missing runtime');
    assert.equal(Number(runtime[1]), total, runtime[0]);
  }
});

test('Neither the time range nor the voiceover alone counts as picture direction', () => {
  for (const [i, scene] of scenes.entries()) {
    const picture = scene.split(/^Voice\b/m)[0].replace(timing, '');
    assert.match(picture, /\p{L}/u, 'No picture in scene ' + (i + 1));
  }
});

test('Each scene has spoken words to caption, separate from quoted screen labels', () => {
  for (const [i, scene] of scenes.entries()) {
    assert.match(scene, /^Voice\s+["“][^"”\n]*\p{L}[^"”\n]*["”]/mu, 'Missing voice in scene ' + (i + 1));
  }
});

test('The control shown for the agent handoff matches the instruction the viewer hears', () => {
  const handoff = scenes.find(scene => /link github/i.test(scene));
  assert.ok(handoff, 'Missing GitHub setup');
  const [picture, voice] = handoff.split(/^Voice\b/m);
  const label = picture.match(/["“](Copy [^"”]+)["”]/i);
  assert.ok(label, 'Missing copy control');
  assert.ok(voice.includes(label[1]), 'The voiceover names a different control');
  assert.match(voice, /paste.*private line.*chat.*send/is);
});

test('The fourth note waits for the narrower screen test, even with the sound off', () => {
  const pictures = scenes.map(scene => scene.split(/^Voice\b/m)[0]);
  const proposal = pictures.findIndex(text => /pull request/i.test(text));
  const trial = pictures.findIndex(text => /narrower/i.test(text));
  assert.ok(proposal >= 0 && trial > proposal, 'Test the smaller screen after the proposal');
  assert.match(pictures[proposal], /checks passed.*fourth note unplayed/is);
  assert.match(pictures[trial], /drops.*sam taps.*fourth note ring/is);
  assert.match(section('Look and sound'), /on mute.*last one waiting.*finger lands/is);
});

test('Passing the checks does not promise a reward before grading and approval', () => {
  const [picture, voice] = scenes.at(-1).split(/^Voice\b/m);
  assert.match(picture, /accepted.*graded.*approved.*claim/is);
  assert.match(voice, /\bif\b.*approved.*claim UBAI/is);
});
