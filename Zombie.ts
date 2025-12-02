import * as hz from 'horizon/core';
import * as nav from 'horizon/navmesh';
import * as uab from 'horizon/unity_asset_bundles';
import { health, speed } from 'WaveManager';
import { alivePlayers } from 'PlayerManager';
import { Events } from 'Events';


class Zombie extends hz.Component<typeof Zombie> {
  static propsDefinition = {
    collider: {type: hz.PropTypes.Entity},
  };

  agent!: nav.NavMeshAgent;
  animations!: uab.AssetBundleInstanceReference;
  moving: boolean = false;
  alive: boolean = true;
  navMesh!: nav.INavMesh;
  currentHealth: number = health;
  closePlayer: hz.Player | null = null;
  canHitAnim: boolean = true;

  preStart(): void {
    this.agent = this.entity.as(nav.NavMeshAgent);
    this.animations = this.entity.as(uab.AssetBundleGizmo)?.getRoot();
    this.connectLocalEvent(this.entity, Events.reviveZombie, this.reviveZombie.bind(this));
    this.connectLocalBroadcastEvent(hz.World.onUpdate, this.update.bind(this));
    this.connectNetworkEvent(this.entity, Events.hitZombie, this.hitZombie.bind(this));
  }

  start() {

    this.animations.setAnimationParameterBool('Moving', true);
    this.animations.setAnimationParameterBool('Death', false);
    this.async.setInterval(()=>{ //Starts an interval that checks for close player, starts an attack if there is one and deals damage of the player is still within range
      if(this.moving && this.closePlayer && this.alive){
        this.animations.setAnimationParameterTrigger('Attack');
        this.agent.maxSpeed.set(0)
        this.sendLocalBroadcastEvent(Events.attackSFX, {pos: this.entity.position.get()});
        this.async.setTimeout(()=>{
          this.agent.maxSpeed.set(speed)
          if(this.closePlayer && this.alive){
            this.sendLocalBroadcastEvent(Events.hitPlayer, {player: this.closePlayer, pos: this.entity.position.get()});
          }
        }, 2.5 * 250);
      }
    }, 2.5 * 1000);
  }

  reviveZombie(){ //Starts the navigation of the zombie
    this.agent.getNavMesh().then(navMesh=>{
      if(!navMesh) {
        console.error('NavMesh not found');
        return;
      }
      this.navMesh = navMesh;
      
      const currentPosition = this.entity.position.get();
      const nearestPoint = this.navMesh.getNearestPoint(currentPosition, 100);
      if (nearestPoint && nearestPoint.distance(currentPosition) > 0.1) {
          this.entity.position.set(nearestPoint);
      }

      this.moving = true;
      this.animations.setAnimationParameterBool('Moving', true);
      this.agent.maxSpeed.set(speed);
      this.agent.isImmobile.set(false);
      this.agent.avoidanceMask.set(1);
      this.agent.avoidanceLayer.set(1);
      this.agent.avoidanceRadius.set(0.5);
      this.currentHealth = health;
      this.alive = true;
      this.props.collider?.collidable.set(true);
    });
  }

  update(data: {deltaTime: number}) { //Checks for the closest player each frame and moves towards that player
    if(!this.moving) return;
    const currentSpeed = this.agent.currentSpeed.get();
    this.animations.setAnimationParameterFloat('Speed', currentSpeed);
    
    if(alivePlayers.length > 0){
      const pos = this.agent.position.get();
      const closestPlayer = alivePlayers.reduce((prev, current) => {
        return prev.position.get().distanceSquared(pos) < current.position.get().distanceSquared(pos) ? prev : current;
      });

      const nearestPlayerPos = this.navMesh.getNearestPoint(closestPlayer.position.get(), 5);
      if (nearestPlayerPos) {
        this.agent.destination.set(nearestPlayerPos);
      }

      if(this.agent.remainingDistance.get() < 1) {
        this.closePlayer = closestPlayer;
      } else {
        this.closePlayer = null;
      }
    }
  }

  hitZombie(data: {damage: number}){ //When the zombie takes damage, remove health and do a hit animation
    if(!this.alive) return;
    this.currentHealth -= data.damage;
    if(this.currentHealth <= 0) {
      this.death();
    } else if(this.canHitAnim){
      this.canHitAnim = false;
      this.animations.setAnimationParameterTrigger('Hit');
      this.async.setTimeout(()=>{
        this.canHitAnim = true;
      }, 1 * 1000);
    }
  }

  death() {//Plays the death aniamtion, stops its motion, removes it collision box so that it doesn't block other zombies from being hit
    this.animations.setAnimationParameterBool('Moving', false);
    this.animations.setAnimationParameterBool('Death', true);
    this.agent.destination.set(null);
    this.agent.isImmobile.set(true);
    this.moving = false;
    this.alive = false;
    this.props.collider?.collidable.set(false);
    this.sendLocalBroadcastEvent(Events.zombieDeath, {zombie: this.entity});
  }
}
hz.Component.register(Zombie);

class ZombieCollision extends hz.Component<typeof ZombieCollision> { //The script was needed because the female zombies collision can't be set
  static propsDefinition = {
    zombie: { type: hz.PropTypes.Entity }
  };

  preStart(): void {
    this.connectNetworkEvent(this.entity, Events.hitZombie, this.hitZombie.bind(this));
  }

  start(): void {}

  hitZombie(data: {damage: number}){ //Passes the collision event from the collider to the zombie
    if(this.props.zombie) {
      this.sendNetworkEvent(this.props.zombie, Events.hitZombie, {damage: data.damage});
    }
  }
}
hz.Component.register(ZombieCollision);