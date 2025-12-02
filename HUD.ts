import * as hz from 'horizon/core';
import * as ui from 'horizon/ui';
import { Events } from 'Events';


class HUD extends ui.UIComponent<typeof HUD> {
  static propsDefinition = {
    heart: {type: hz.PropTypes.Asset},
    bullet: {type: hz.PropTypes.Asset},
  };

  health = new ui.Binding<number>(10)
  totalAmmo = new ui.Binding<number>(180)
  magAmmo = new ui.Binding<number>(30)
  wave = new ui.Binding<number>(1)

  preStart(): void {
    this.connectCodeBlockEvent(this.entity, hz.CodeBlockEvents.OnPlayerEnterWorld, this.playerEnter.bind(this))
    this.connectLocalEvent(this.entity, Events.viewHealth, this.viewHealth.bind(this))
    this.connectLocalEvent(this.entity, Events.viewWave, this.viewWave.bind(this))

  }

  playerEnter(player: hz.Player){ //Connects this event to the player because you can't send players in network events
    this.connectNetworkEvent(player, Events.viewAmmo, (data: {ammo: number, totalAmmo: number})=> {
      this.viewAmmo(data.ammo, data.totalAmmo, player)
    })
  }

  viewAmmo(ammo: number, totalAmmo: number, player: hz.Player){ //Changes the ammo value shown
    this.magAmmo.set(ammo, [player])
    this.totalAmmo.set(totalAmmo, [player])
  }

  viewHealth(data: {health: number, player: hz.Player}){ //Changes the health value shown
    this.health.set(data.health, [data.player])
  }

  viewWave(data: {wave: number}){ //Shows you what wave you are on
    this.wave.set(data.wave)
  }


  initializeUI(): ui.UINode { //Must call this to show UI
    return ui.View({
      children:[this.healthView(), this.ammoView(), this.waveView()],
      style: {
        height: '100%',
        width: '100%',
      }
    })
  }

  healthView(){ //Displays the health at the bottom center of screen
    return ui.View({
      children: [this.bar(), this.heartImage()],
      style: {
        bottom: 0,
        left: '50%',
        layoutOrigin: [0.5, 0],
        width: '33%',
        height: 128,
        position: 'absolute',
      }
    })
  }

  heartImage(){ //The image source of the heart
    return ui.Image({
      source: ui.ImageSource.fromTextureAsset(this.props.heart!),
      style: {
        width: 128,
        height: 128,
        position: 'absolute',
        left: 0
      }
    })
  }

  bar(){
    return ui.View({ //The health bar container
      children: [this.healthBar()],
      style: {
        borderColor: '#d65959',
        backgroundColor: '#712f2f',
        borderWidth: 8,
        height: 64,
        marginLeft: 88,
        marginTop: 32,
        borderTopRightRadius: 32,
        borderBottomRightRadius: 32
      }
    })
  }

  healthBar(){ //A dynamic bar that shows how much health you have
    return ui.View({
      style: {
        position: 'absolute',
        height: '100%',
        width: this.health.derive(health => `${health * 10}%`),
        backgroundColor: '#ffb2b7',
        left: 0,
        borderTopRightRadius: 24,
        borderBottomRightRadius: 24
      }
    })
  }

  ammoView(){ //Shows you the total ammo and magazine ammo on the bottom left
    return ui.View({
      children: [this.magazineAmmo(),this.totalAmmoText()],
      style: {
        position: 'absolute',
        left: 32,
        bottom: 0,
        height: 128,
        width: 135,
      }
    })
  }

  totalAmmoText(){ //A text that displays your total ammo
    return ui.Text({
      text: this.totalAmmo.derive(totalAmmo => `${totalAmmo}`),
      style: {
        fontSize: 48,
        fontFamily: 'Roboto-Mono',
        textAlign: 'center',
        color: hz.Color.white
      }
    })
  }

  magazineAmmo(){ //Shows one bullet icon per ammo in mag
    let topBullets: ui.UINode[] = []
    for(let i = 15; i < 30; i++){
      topBullets.push(this.bulletView(i))
    }
    let bottomBullets: ui.UINode[] = []
    for(let i = 0; i < 15; i++){
      bottomBullets.push(this.bulletView(i))
    }
    return ui.View({
      children: [this.bulletRow(topBullets), this.bulletRow(bottomBullets)],
      style: {
        height: 64,
        width: 135,
        flexDirection: 'column'
      }
    })
  }

  bulletRow(children: ui.UINode[]){ //One row of bullet icons
    return ui.View({
      children,
      style: {
        flexDirection: 'row',
        height: 32,
        width: 135
      }
    })
  }

  bulletView(index: number){ //Determines whether to show the image based on the magazine ammo and its index in the list of bullet icons
    return ui.View({
      children: ui.UINode.if(this.magAmmo.derive(ammo=> ammo > index), this.bulletImage()),
      style: {
        height: 32,
        width: 9,
      }
    })
  }

  bulletImage(){ //The bullet icon
    return ui.Image({
      source: ui.ImageSource.fromTextureAsset(this.props.bullet!),
      style: {
        height: 32,
        width: 9
      }
    })
  }

  waveView(){ //Shows you the current wave at the top center (This is the only spot left that doesn't have horizon buttons in the way)
    return ui.View({
      children: [
        ui.Text({
          text: 'Wave',
          style: {
            fontSize: 32,
            textAlign: 'center',
            color: '#a20404'
          }
        }),
        ui.Text({
          text: this.wave.derive(wave => `${wave}`),
          style: {
            fontSize: 64,
            textAlign: 'center',
            fontFamily: 'Roboto-Mono',
            color: '#a20404',
            fontWeight: 'bold'
          }

        })
      ],
      style: {
        height: 128,
        width: 128,
        position: 'absolute',
        left: '50%',
        top: 0,
        layoutOrigin: [0.5, 0],
        flexDirection: 'column'
      }
    })
  }
}
hz.Component.register(HUD);