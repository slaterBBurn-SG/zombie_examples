import * as hz from 'horizon/core';
import { Events } from 'Events';

const spawnDelay: number = 1 //How often a zombie is spawned in seconds
export let spawnLocations: hz.Entity[] = []

class ZombieSpawnPoint extends hz.Component<typeof ZombieSpawnPoint> {
  static propsDefinition = {};

  zombieQueue: hz.Entity[] = []

  preStart(): void {
    this.connectLocalEvent(this.entity, Events.reviveZombie, this.reviveZombie.bind(this))
  }

  start() {
    spawnLocations.push(this.entity)
    this.async.setInterval(()=>{ //Starts interval to move zombies to the spawn location evry second so that they don't spawn on top of each other
      if(this.zombieQueue.length > 0){
        const zombie = this.zombieQueue.shift()
        if(!zombie) return
        zombie.position.set(this.entity.position.get())
        zombie.rotation.set(this.entity.rotation.get())
        this.sendLocalEvent(zombie, Events.reviveZombie, {zombie})
      }
    }, spawnDelay * 1000)
  }

  reviveZombie(data: {zombie: hz.Entity}) { //Adds the zombie to the list of the zombies to be spawned in
    this.zombieQueue.push(data.zombie)
  }
}
hz.Component.register(ZombieSpawnPoint);