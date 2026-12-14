import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = file => readFileSync(new URL('../../../storyline/' + file, import.meta.url), 'utf8');
const story = read('STORYLINE.md').replaceAll('\r\n', '\n');
const raw = read('scenes.json');
const manifest = JSON.parse(raw);
const section = story.split('\n## Scenes\n')[1].split(/^## /m)[0];
const [intro, ...blocks] = section.split(/^### Scene \d{2}\b.*$/m);
const scenes = blocks.map(block => {
  const [picture, ...lines] = block.replaceAll('**', '').split(/^Voice\b/m);
  return { picture, lines, voice: lines[0]?.trim() };
});

test('A duplicate scene count cannot hide behind the final JSON value', () => {
  // A single numeric property needs exactly one colon. Parsing alone keeps only the last duplicate.
  assert.equal(raw.match(/:/g)?.length, 1);
  assert.deepEqual(manifest, { scenes: scenes.length });
});

test('Each scene has its own spoken line, even after a copy or a cut', () => {
  const captions = new Set();
  for (const [i, scene] of scenes.entries()) {
    assert.equal(scene.lines.length, 1, 'Expected one voice cue in scene ' + (i + 1));
    assert.match(scene.voice, /^["“].*\p{L}.*["”]$/u);
    captions.add(scene.voice);
  }
  assert.equal(captions.size, manifest.scenes, 'Two scenes repeat the same voiceover');
});

test('The fictional task is identified on screen when the Factory is introduced', () => {
  assert.match(intro, /fictional example/i);
  const task = scenes.find(s => /send my agent/i.test(s.picture));
  assert.ok(task, 'Missing the task selection');
  assert.match(task.picture, /["“]Example["”]/i);
  assert.match(task.voice, /factory.*members.*build software.*AI agents/is);
});

test('The proposed layout change is visible in the shot that explains a pull request', () => {
  const proposal = scenes.find(s => /pull request/i.test(s.voice));
  assert.ok(proposal, 'Missing the spoken explanation of a pull request');
  assert.match(proposal.picture, /before.*after.*star.*second row/is);
  assert.match(proposal.voice, /propos\w*.*github/i);
});

test('The alternative way to contribute is a testing task on a smaller screen', () => {
  const trial = scenes.find(s => /["“]Test["”]/i.test(s.picture));
  assert.ok(trial, 'Missing the on-screen testing task');
  assert.match(trial.picture, /narrower/i);
  assert.match(trial.voice, /testing task.*smaller screen/is);
});

test('The solo note and the closing card each leave time for the action before them', () => {
  const words = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'];
  for (const cue of [/fourth note ring/i, /pick a build/i]) {
    const shot = scenes.find(s => cue.test(s.picture));
    assert.ok(shot, 'Missing shot for ' + cue);
    const range = shot.picture.match(/(\d+)\s*[-–]\s*(\d+) seconds/);
    const hold = shot.picture.match(/last (\w+) seconds/i);
    assert.ok(range && hold, 'Missing range or hold for ' + cue);
    const seconds = /^\d+$/.test(hold[1]) ? Number(hold[1]) : words.indexOf(hold[1]);
    assert.ok(seconds > 0 && seconds < Number(range[2]) - Number(range[1]), hold[0]);
  }
});

test('The closing instruction sends viewers to the same place with or without sound', () => {
  const { picture, voice } = scenes.at(-1);
  const action = picture.match(/["“](Pick a build)["”]/i);
  assert.ok(action, 'Missing the on-screen next step');
  assert.match(picture, /["“]app\.joinhans\.io\/factory["”]/);
  assert.match(voice, /open the factory/i);
  assert.ok(voice.toLowerCase().includes(action[1].toLowerCase()), 'Spoken next step differs');
});
