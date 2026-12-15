import assert from 'node:assert/strict';
import fs from 'node:fs';
import Module, { createRequire } from 'node:module';
import ts from 'typescript';

const require = createRequire(import.meta.url);
for (const ext of ['.ts', '.tsx']) Module._extensions[ext] = (module, file) => {
  const compilerOptions = { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2023, jsx: ts.JsxEmit.ReactJSX };
  module._compile(ts.transpileModule(fs.readFileSync(file, 'utf8'), { compilerOptions }).outputText, file);
};
const React = require('react');
const AudioControls = require('../app/audio-controls.tsx').default;
const { useState, useEffect, useRef, useId } = React;
const states = [];
let cursor = 0;
React.useEffect = () => {};
React.useRef = current => ({ current });
React.useId = () => 'mixer';
React.useState = initial => {
  const i = cursor++;
  if (!(i in states)) states[i] = initial;
  return [states[i], next => { states[i] = typeof next === 'function' ? next(states[i]) : next; }];
};

const nodes = node => React.isValidElement(node)
  ? [node, ...React.Children.toArray(node.props.children).flatMap(nodes)] : [];
const render = (props = {}) => {
  cursor = 0;
  return nodes(AudioControls({ sound: false, music: false, ...props }));
};
const selectors = props => render(props).filter(n => n.type === 'select').map(n => n.props);
const change = (select, value) => select.onChange({ currentTarget: { value } });
const dataset = { motion: 'reduced', effects: 'low' };
const storage = new Map();
const previous = { document: globalThis.document, storage: Object.getOwnPropertyDescriptor(globalThis, 'localStorage') };
globalThis.document = { documentElement: { dataset } };
Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: { setItem: (k, v) => storage.set(k, v) } });

try {
  render().find(n => n.props['aria-label'] === 'Audio settings').props.onClick();
  const sliders = () => render().filter(n => n.props.type === 'range').map(n => [n.props['aria-label'], n.props.value]);
  const before = sliders();
  assert.deepEqual(before.map(([name]) => name), ['Master volume', 'Music volume', 'Effects volume']);
  assert.deepEqual(selectors().map(s => s.value), ['reduced', 'low']);
  change(selectors()[0], 'system');
  change(selectors()[1], 'normal');
  assert.deepEqual(dataset, { motion: 'system', effects: 'normal' });
  assert.deepEqual(Object.fromEntries(storage), { 'arena-motion': 'system', 'arena-effects': 'normal' });
  assert.deepEqual(sliders(), before);

  const profile = { motion: 'full', onMotionChange: value => { profile.motion = value; } };
  assert.equal(selectors(profile)[0].value, 'full');
  change(selectors(profile)[0], 'reduced');
  assert.equal(profile.motion, 'reduced');
  assert.equal(selectors(profile)[0].value, 'reduced');

  globalThis.localStorage.setItem = () => { throw new Error('storage blocked'); };
  change(selectors()[1], 'low');
  assert.equal(dataset.effects, 'low');
  assert.equal(selectors()[1].value, 'low');
} finally {
  Object.assign(React, { useState, useEffect, useRef, useId });
  globalThis.document = previous.document;
  if (previous.storage) Object.defineProperty(globalThis, 'localStorage', previous.storage);
  else delete globalThis.localStorage;
}
console.log('PASS: visual preferences, profile synchronization, independent audio levels, and storage fallback.');
