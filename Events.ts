import * as hz from 'horizon/core';

export const Events = {
  reviveZombie: new hz.LocalEvent<{zombie: hz.Entity}>('reviveZombie'),
  zombieDeath: new hz.LocalEvent<{zombie: hz.Entity}>('zombieDeath'),
  startGame: new hz.NetworkEvent<{}>('startGame'),
  endGame: new hz.LocalEvent<{}>('endGame'),
  hitZombie: new hz.NetworkEvent<{damage: number}>('hitZombie'),
  giveAmmo: new hz.NetworkEvent<{}>('giveAmmo'),
  hitPlayer: new hz.LocalEvent<{player: hz.Player, pos: hz.Vec3}>('hitPlayer'),
  newWave: new hz.LocalEvent<{}>('newWave'),
  attackSFX: new hz.NetworkEvent<{pos: hz.Vec3}>('attackSFX'),
  viewAmmo: new hz.NetworkEvent<{ammo: number, totalAmmo: number}>('viewAmmo'),
  viewHealth: new hz.LocalEvent<{health: number, player: hz.Player}>('viewHealth'),
  viewWave: new hz.LocalEvent<{wave: number}>('viewWave'),
} 