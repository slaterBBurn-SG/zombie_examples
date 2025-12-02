import * as hz from 'horizon/core';
import { Events } from 'Events'
import { spawnLocations } from 'ZombieSpawnPoint';

export let wave: number = 1
const initHealth: number = 100 //The initial health of a zombie
const initSpeed: number = 1.5 //The intial speed of the zombie
const healthIncrease = 1.1 //The health multiplier of the zombies each wave
const SpeedIncrease = 1.1 //The speed multiplier of the zomies each wave 
const spawnIncrease = 3 //The increase in zombies spawned each wave
export let health: number = initHealth //The current health of each zombie
export let speed: number = initSpeed //The current speed of each zombie
let controllers: hz.SpawnController[] = [] //The spawn controllers used to load and spawn zombies
const ammoChance = 0.416 // 300/720 which is the zombie health when their speed matches yours, divided by the damage per magazine
const zombieRemovalDelay: number = 2.5


class WaveManager extends hz.Component<typeof WaveManager> {
  static propsDefinition = {
    femaleZombie: { type: hz.PropTypes.Asset },
    maleZombie: { type: hz.PropTypes.Asset },
    ammo: { type: hz.PropTypes.Asset},
    HUD: {type: hz.PropTypes.Entity},
    newWaveSFX: {type: hz.PropTypes.Entity},
    themeSong: {type: hz.PropTypes.Entity},
  };




  preStart(): void {
    this.connectNetworkBroadcastEvent(Events.startGame, this.newWave.bind(this))
    this.connectLocalBroadcastEvent(Events.zombieDeath, this.zombieDeath.bind(this))
    this.connectLocalBroadcastEvent(Events.endGame, this.endGame.bind(this))
    this.connectNetworkBroadcastEvent(Events.startGame, this.startGame.bind(this))
  }

  start() {
    this.loadZombies()
  } 

  newWave() {//Tells other scripts that a new wave started and spawns a zombie for each spawn controller
    this.sendLocalBroadcastEvent(Events.newWave, {})
    let controller = 0
    const spawnLoop = this.async.setInterval(()=>{ 
      const thisController = controller
      controllers[thisController].spawn().then(() => {
        const location = spawnLocations[Math.floor(Math.random() * spawnLocations.length)]
        this.sendLocalEvent(location, Events.reviveZombie, { zombie: controllers[thisController].rootEntities.get()[0] })
      })
      controller++
      if(controller === controllers.length){
        this.async.clearInterval(spawnLoop)
        this.loadZombies()
      }
    }, 500)
  }



  increaseZombieStats(){ //Increase the speed and health of the zombies each wave
    wave++
    health *= healthIncrease
    speed *= SpeedIncrease
    if(this.props.HUD)
      this.sendLocalEvent(this.props.HUD, Events.viewWave, {wave})
    this.props.newWaveSFX?.as(hz.AudioGizmo)?.play()
  }

  loadZombies() { //Loads zombie assets for the next round
    if (!this.props.femaleZombie || !this.props.maleZombie) return
    for (let i = 0; i < spawnIncrease; i++) {
      const sc = new hz.SpawnController((Math.random() > 0.5 ? this.props.maleZombie : this.props.femaleZombie),new hz.Vec3(0, -1500, 0), hz.Quaternion.one, hz.Vec3.one) 
      controllers.push(sc)
      sc.load()
    }
  }

  zombieDeath(data: { zombie: hz.Entity }) {//When a zombie dies, there is a chance of an ammo box dropping and the zombie despawns after its death animation is done. Start a new wave if no zombies are left on the map
    if(Math.random() < ammoChance && this.props.ammo){
      this.world.spawnAsset(this.props.ammo, data.zombie.position.get().add(hz.Vec3.up), hz.Quaternion.fromEuler(new hz.Vec3(90, 0, 90)))
    }
    this.async.setTimeout(() => {
      const sc = controllers.find(sc => sc.rootEntities.get()[0] === data.zombie)
      if (!sc) return
      sc.unload()
      if(!controllers.some(sc2 => sc2.currentState.get() === hz.SpawnState.Active && sc2 !== sc)){
        this.increaseZombieStats()
        this.newWave()
      }
    }, zombieRemovalDelay * 1000)
  }

  startGame(){ //Reset the wave count when a wave starts
    wave = 1
    if(this.props.HUD)
      this.sendLocalEvent(this.props.HUD, Events.viewWave, {wave})
    this.props.themeSong?.as(hz.AudioGizmo)?.play()
  }

  endGame(){ //Reset the zombie stats when the game ends and despawn all of the zombies
    health = initHealth
    speed = initSpeed
    controllers.forEach(sc => sc.dispose())
    controllers = []
    this.loadZombies()
    this.props.themeSong?.as(hz.AudioGizmo)?.stop()
  }

}
hz.Component.register(WaveManager);