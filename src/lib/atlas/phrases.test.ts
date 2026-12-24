// Run: node --experimental-strip-types src/lib/atlas/phrases.test.ts
import assert from 'node:assert/strict';
import { learn, say } from './phrases.ts';

const book = learn([
	['<b>Old Sword</b><td>One-Hand</td><span>+12 Stamina</span>Speed 2.40', '<b>Espada vieja</b><td>Una mano</td><span>+12 aguante</span>Veloc. 2,40'],
	['<i>30 of 40</i>', '<i>De 40, 30</i>'],
	['<i>Heals up to <span>14</span>.</i>', '<i>Hasta <span>14</span> p. de sanación.</i>'],
	['<i>Uncommon</i>', '<i>Raro</i>'], ['<i>Uncommon</i>', '<i>Poco común</i>'], ['<i>Uncommon</i>', '<i>Poco común</i>'],
	['<i>Adds 5</i>', '<i>Suma 7</i>'],
	['not translated', ''],
]);
assert.equal(say(book, '<b>New Sword</b><td>One-Hand</td><span>+9 Stamina</span>Speed 1.80'), '<b>New Sword</b><td>Una mano</td><span>+9 aguante</span>Veloc. 1.80');
assert.equal(say(book, '<i>1 of 2</i>'), '<i>De 2, 1</i>', 'the numbers go where the translation wants them');
assert.equal(say(book, '<i>Heals up to <span>6</span>.</i>'), '<i>Hasta 6 p. de sanación.</i>', 'a number in its own span does not cut the phrase');
assert.equal(say(book, '<i>Uncommon</i>'), '<i>Poco común</i>', 'the most used translation wins');
assert.equal(say(book, '<i>Adds 5</i>'), '<i>Adds 5</i>', 'a translation with other numbers is not trusted');
console.log('phrases ok');
