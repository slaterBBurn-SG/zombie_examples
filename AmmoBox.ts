import * as hz from 'horizon/core';
import { Events } from 'Events';


class AmmoBox extends hz.Component<typeof AmmoBox> {
  static propsDefinition = {
    trigger: {type: hz.PropTypes.Entity},
  };

  waveCount: number = 0

  preStart(): void {
    if(this.props.trigger)
      this.connectCodeBlockEvent(this.props.trigger, hz.CodeBlockEvents.OnPlayerEnterTrigger, this.giveAmmo.bind(this))
    this.connectLocalBroadcastEvent(Events.endGame, this.delete.bind(this))
    this.connectLocalBroadcastEvent(Events.newWave, this.newWave.bind(this))
    this.connectLocalBroadcastEvent(hz.World.onPrePhysicsUpdate, this.preUpdate.bind(this))
  }

  newWave(){ //Delete the ammo box if it lasts two waves 
    this.waveCount++
    if(this.waveCount === 2)
      this.delete()
  }

  start() {

  }

  giveAmmo(player: hz.Player){ //Gives a player ammo when they touch the box
    this.sendNetworkEvent(player, Events.giveAmmo, {})
    this.delete()
  }

  delete(){ //Deletes the asset
    this.world.deleteAsset(this.entity)
  }

  preUpdate(data: {deltaTime: number}){ //Spins the box
    this.entity.rotation.set(hz.Quaternion.fromAxisAngle(hz.Vec3.up, data.deltaTime * Math.PI).mul(this.entity.rotation.get()))
  }
}
hz.Component.register(AmmoBox);