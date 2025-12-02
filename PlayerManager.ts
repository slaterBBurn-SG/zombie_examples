import * as hz from 'horizon/core';
import { Events } from 'Events';
import { wave } from 'WaveManager';


export let alivePlayers: hz.Player[] = []
let playing: boolean = false
const playerHealth = new Map<hz.Player, number>()
let zombieAttackSFXs: hz.Entity[] = []
let initialPLayers: hz.Player[] = []



class PlayerManager extends hz.Component<typeof PlayerManager> {
  static propsDefinition = {
    startButton: {type: hz.PropTypes.Entity},
    aliveSpawn: {type: hz.PropTypes.Entity},
    deadSpawn: {type: hz.PropTypes.Entity},
    zombieSFX1: {type: hz.PropTypes.Entity},
    zombieSFX2: {type: hz.PropTypes.Entity},
    zombieSFX3: {type: hz.PropTypes.Entity},
    zombieSFX4: {type: hz.PropTypes.Entity},
    zombieSFX5: {type: hz.PropTypes.Entity},
    zombieSFX6: {type: hz.PropTypes.Entity},
    hitSFX: {type: hz.PropTypes.Entity},
    HUD: {type: hz.PropTypes.Entity},
    startText: {type: hz.PropTypes.Entity}
  };

  preStart(): void {
    if(this.props.startButton)
      this.connectCodeBlockEvent(this.props.startButton, hz.CodeBlockEvents.OnPlayerEnterTrigger, this.startGame.bind(this))
    this.connectLocalBroadcastEvent(Events.hitPlayer, this.hitPlayer.bind(this))
    this.connectCodeBlockEvent(this.entity, hz.CodeBlockEvents.OnPlayerEnterWorld, this.playerEnter.bind(this))
    this.connectCodeBlockEvent(this.entity, hz.CodeBlockEvents.OnPlayerExitWorld, this.playerExit.bind(this))

    if(this.props.zombieSFX1 && this.props.zombieSFX2 && this.props.zombieSFX3 && this.props.zombieSFX4 && this.props.zombieSFX5 && this.props.zombieSFX6)
      zombieAttackSFXs = [this.props.zombieSFX1, this.props.zombieSFX2, this.props.zombieSFX3, this.props.zombieSFX4, this.props.zombieSFX5, this.props.zombieSFX6]
    this.connectLocalBroadcastEvent(Events.attackSFX, this.attackSFX.bind(this))
    this.connectLocalBroadcastEvent(Events.newWave, this.newWave.bind(this))
  }

  attackSFX(data: {pos: hz.Vec3}){
    const attackSFX = zombieAttackSFXs[Math.floor(Math.random() * zombieAttackSFXs.length)]
    attackSFX?.position.set(data.pos)
    attackSFX?.as(hz.AudioGizmo)?.play()
  }

  start() {

  }

  startGame(){ //When the game starts, spawn the players in the world into the map and reset their health
    if(playing) return
    alivePlayers = this.world.getPlayers()
    initialPLayers = this.world.getPlayers()
    alivePlayers.forEach(player => {
      this.props.aliveSpawn?.as(hz.SpawnPointGizmo)?.teleportPlayer(player)
      playerHealth.set(player, 10)
      if(this.props.HUD)
        this.sendLocalEvent(this.props.HUD, Events.viewHealth, {health: 10, player})
    })
    this.sendNetworkBroadcastEvent(Events.startGame, {})
    playing = true
    this.props.startText?.as(hz.TextGizmo)?.text.set('Wait For Next Wave')
  }

  hitPlayer(data: {player: hz.Player, pos: hz.Vec3}){ //When a player takes damage, remove one health point and remove them from the map if they are out of health. End the game if there are no alive players
    const health = playerHealth.get(data.player)
    if(!health) return
    playerHealth.set(data.player, health - 1)
    if(this.props.HUD)
        this.sendLocalEvent(this.props.HUD, Events.viewHealth, {health: health - 1, player: data.player})
    this.props.hitSFX?.position.set(data.pos)
    this.props.hitSFX?.as(hz.AudioGizmo)?.play({fade: 0, players: [data.player]})
    if(health - 1 <= 0){
      this.props.deadSpawn?.as(hz.SpawnPointGizmo)?.teleportPlayer(data.player)
      alivePlayers = alivePlayers.filter(player => player.id !== data.player.id)
      playerHealth.delete(data.player)
    }
    this.checkForEnd()
  }

  checkForEnd(){
    if(alivePlayers.length <= 0){
      initialPLayers.forEach(player=>{
        this.world.leaderboards.setScoreForPlayer('HighestWave', player, wave, false)
      })
      this.sendLocalBroadcastEvent(Events.endGame, {})
      playing = false
      this.props.startText?.as(hz.TextGizmo)?.text.set('Start Game')
    }
  }

  newWave(){ //Respawn players back into the map who are dead when the wave starts and reset their health
    this.world.getPlayers().filter(player=> !alivePlayers.includes(player)).forEach(player=>{
      this.props.aliveSpawn?.as(hz.SpawnPointGizmo)?.teleportPlayer(player)
      playerHealth.set(player, 10)
      if(this.props.HUD)
        this.sendLocalEvent(this.props.HUD, Events.viewHealth, {health: 10, player})
    })
    alivePlayers = this.world.getPlayers()
  }

  playerEnter(player: hz.Player){//Prevent players from sprinting so that your don't have to press your thumb stick button to win
    player.sprintMultiplier.set(1)
  }

  playerExit(player: hz.Player){
    playerHealth.delete(player)
    alivePlayers = alivePlayers.filter(p => p.id !== player.id)
    initialPLayers = initialPLayers.filter(p => p.id !== player.id)
    this.checkForEnd()
  }
}
hz.Component.register(PlayerManager);