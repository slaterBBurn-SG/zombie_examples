import * as hz from 'horizon/core';
import { Events } from 'Events';

const damage: number = 100
const hitDelay: number = 1

class Knife extends hz.Component<typeof Knife> {
  static propsDefinition = {
    trigger: {type: hz.PropTypes.Entity},
    hitSFX: {type: hz.PropTypes.Entity}
  };

  owner!: hz.Player;
  canHit: boolean = true


  preStart(): void {
    this.owner = this.entity.owner.get();
    this.connectCodeBlockEvent(this.entity, hz.CodeBlockEvents.OnGrabEnd, this.letGo.bind(this));
    if(this.props.trigger)
      this.connectCodeBlockEvent(this.props.trigger, hz.CodeBlockEvents.OnEntityEnterTrigger, this.hitZombie.bind(this))
  }

  start() {
    this.ownership(this.owner);
    if (this.isLocal()) {
      this.entity.as(hz.GrabbableEntity).setWhoCanGrab([this.owner])
      this.entity.as(hz.GrabbableEntity).forceHold(this.owner, hz.Handedness.Left, true)
    }
  }

  ownership(owner: hz.Player){ //Sets the ownership of the trigger to the owner of the knife
    this.props.trigger?.owner.set(owner)
  }

  letGo(){ //Attaches the knife to the player if they let go of it
    this.entity.as(hz.AttachableEntity).attachToPlayer(this.owner, hz.AttachablePlayerAnchor.Torso)
  }

  hitZombie(zombie: hz.Entity){ //When a zombie touches the knife, send damage to the zombie, with a delay to prevent spam hits
    if(!this.canHit) return
    this.sendNetworkEvent(zombie, Events.hitZombie, {damage})
    if(this.props.hitSFX)
      this.props.hitSFX.as(hz.AudioGizmo).play()
    this.canHit = false
    this.async.setTimeout(()=>{
      this.canHit = true
    }, hitDelay * 1000)
    
  }

  isLocal(): boolean { //Returns true if the gun has a local owner
    return (this.entity.owner.get().id != this.world.getServerPlayer().id);
  }

  webAndMobile(): boolean { //Returns true if the device is web or mobile
    if (!this.isLocal())
      return false
    return this.owner.deviceType.get() !== hz.PlayerDeviceType.VR
  }
}
hz.Component.register(Knife);