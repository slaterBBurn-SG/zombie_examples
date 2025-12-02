import * as hz from 'horizon/core';

class WeaponManager extends hz.Component<typeof WeaponManager> {
  static propsDefinition = {
    gun: {type: hz.PropTypes.Entity},
    knife: {type: hz.PropTypes.Entity},
    index: {type: hz.PropTypes.Number} //Give Each weapon manager a different index starting at 0
  };

  preStart(): void {
    this.connectCodeBlockEvent(this.entity, hz.CodeBlockEvents.OnPlayerEnterWorld, this.playerEnter.bind(this))
  }

  start() {

  }

  playerEnter(player: hz.Player){ //If the player that joined has the same index as the index in props, assign ownership of the weapons to that player
    if(player.index.get() === this.props.index){
      this.props.gun?.owner.set(player)
      this.props.knife?.owner.set(player)
    }
  }
}
hz.Component.register(WeaponManager);