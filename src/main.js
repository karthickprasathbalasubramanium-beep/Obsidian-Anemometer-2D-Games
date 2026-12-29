import { Game } from './game.js';

const canvas = document.querySelector('#game-canvas');
if (!canvas) {
  throw new Error('The game canvas was not found.');
}

new Game(canvas);
