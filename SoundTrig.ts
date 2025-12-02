import * as hz from 'horizon/core';

class SoundTrig extends hz.Component<typeof SoundTrig> {
  static propsDefinition = {
    SFX: {type: hz.PropTypes.Entity},
  };

  zombiesInTrig: hz.Entity[] = []

  start() { //When an area of the map becomes occupied by a zombie, play a zombie grown sound at the position of the zombie
    this.connectCodeBlockEvent(this.entity, hz.CodeBlockEvents.OnEntityEnterTrigger, (zombie: hz.Entity)=>{
      if(this.zombiesInTrig.includes(zombie)) return
      this.zombiesInTrig.push(zombie)
      if(this.zombiesInTrig.length === 1){
        this.props.SFX?.position.set(zombie.position.get())
        this.props.SFX?.as(hz.AudioGizmo)?.play()
      }
    })

    this.connectCodeBlockEvent(this.entity, hz.CodeBlockEvents.OnEntityExitTrigger, (zombie: hz.Entity)=>{ //Remove the zombie from the list of zombies
      this.zombiesInTrig = this.zombiesInTrig.filter(z => z !== zombie)
  })
  }
}
hz.Component.register(SoundTrig);