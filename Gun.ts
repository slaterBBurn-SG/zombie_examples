
import * as hz from 'horizon/core'
import { Events } from 'Events';
import LocalCamera, * as camera from 'horizon/camera';

type State = {
  ammo: number
}

const hideLine = new hz.CodeBlockEvent<[]>('hideLine', [])


export class GunController extends hz.Component<typeof GunController> {

  static propsDefinition = {
    weaponId: { type: hz.PropTypes.Number, default: 3 },
    rayBullet: { type: hz.PropTypes.Entity },
    shootSFX: { type: hz.PropTypes.Entity },
    dryFireSFX: { type: hz.PropTypes.Entity },
    reloadSFX: { type: hz.PropTypes.Entity },
    muzzleFlare: { type: hz.PropTypes.Entity },
    bulletLine: { type: hz.PropTypes.Entity },
    hitVFX: { type: hz.PropTypes.Entity },
    shellEject: { type: hz.PropTypes.Entity },
    pickupSFX: { type: hz.PropTypes.Entity },
    knife: { type: hz.PropTypes.Entity },
  };

  owner!: hz.Player;
  ammo: number = 0;
  timeBetweenShots: number = 0;
  shootButton!: hz.PlayerInput;
  reloadButton!: hz.PlayerInput;
  totalAmmo: number = 0;
  handedness: boolean = true;
  firing: boolean = false;
  weapon!: WeaponData;
  holding: boolean = false;

  receiveOwnership(state: State | null, fromPlayer: hz.Player, toPlayer: hz.Player) { //Received when a new player takes ownership of the gun
    if (fromPlayer.id === this.world.getServerPlayer().id) return
    this.totalAmmo = state?.ammo ?? this.weapon.totalAmmo;
  }

  transferOwnership(fromPlayer: hz.Player, toPlayer: hz.Player): State { //Sent to the new owner when they take ownership
    return { ammo: this.totalAmmo };
  }

  preStart() { //Connect events and initialize undefined variables before start
    this.owner = this.entity.owner.get();
    this.connectCodeBlockEvent(this.entity, hz.CodeBlockEvents.OnGrabStart, this.grab.bind(this));
    this.connectCodeBlockEvent(this.entity, hz.CodeBlockEvents.OnGrabEnd, this.letGo.bind(this));
    this.connectLocalBroadcastEvent(hz.World.onPrePhysicsUpdate, this.preUpdate.bind(this));
    this.connectCodeBlockEvent(this.entity, hideLine, this.hideLine.bind(this));
    this.connectNetworkEvent(this.owner, Events.giveAmmo, this.giveAmmo.bind(this))
    this.weapon = weaponDataMap.get(this.props.weaponId) ?? assaultRiffle;
    this.connectNetworkBroadcastEvent(Events.startGame, this.fullAmmo.bind(this))
  }


  start() { //Called when a new owner is received (local or server)
    this.ammo = this.weapon.magSize
    this.totalAmmo = this.weapon.totalAmmo;
    this.ownership(this.owner);
    if (this.isLocal()) {
      this.entity.as(hz.AttachableEntity).attachToPlayer(this.owner, hz.AttachablePlayerAnchor.Torso)
      this.entity.as(hz.GrabbableEntity).setWhoCanGrab([this.owner])
      this.sendNetworkEvent(this.owner, Events.viewAmmo, { ammo: this.ammo, totalAmmo: this.totalAmmo })
    }
  }


  ownership(owner: hz.Player) { //Transfers ownership of all local objects in gun

    this.props.rayBullet?.owner.set(owner);
    this.props.shootSFX?.owner.set(owner)
    this.props.dryFireSFX?.owner.set(owner)
    this.props.reloadSFX?.owner.set(owner)
    this.props.muzzleFlare?.owner.set(owner)
    this.props.hitVFX?.owner.set(owner)
    this.props.bulletLine?.owner.set(owner)
  }

  grab(isRight: boolean, player: hz.Player) { //When the gun is grabbed
    this.entity.as(hz.AttachableEntity).detach()
    this.handedness = isRight;
    this.holding = true
    if (this.props.knife && this.webAndMobile())
      this.props.knife.as(hz.GrabbableEntity)?.forceHold(this.owner, hz.Handedness.Left, false)
    this.connectShoot()
    this.connectReload()
  }

  letGo() { //When the gun is let go of
    this.firing = false;
    this.entity.as(hz.AttachableEntity).attachToPlayer(this.owner, hz.AttachablePlayerAnchor.Torso)
    this.holding = false
  }

  preUpdate(data: { deltaTime: number }) { //Updates every frame
    this.timeBetweenShots += data.deltaTime;
    if (this.ammo > 0 && this.totalAmmo > 0 && this.firing && this.weapon.auto) {
      if (this.timeBetweenShots >= this.weapon.shootDelayS) {
        this.fire();
        this.timeBetweenShots -= this.weapon.shootDelayS;
      }
    }

  }



  connectShoot() {//Gets trigger input on all platforms
    if (!this.isLocal()) return
    const input = this.owner.deviceType.get() === hz.PlayerDeviceType.Mobile ? hz.PlayerInputAction.RightPrimary : (this.handedness ? hz.PlayerInputAction.RightTrigger : hz.PlayerInputAction.LeftTrigger)
    const button = hz.ButtonIcon.Fire
    this.shootButton = hz.PlayerControls.connectLocalInput(input, button, this)
    this.shootButton.registerCallback((action, down) => {
      if (down) this.triggerDown()
      else this.firing = false
    })
  }

  triggerDown() { //When the trigger input is pressed
    if (!this.holding) return
    if (this.ammo > 0 && this.totalAmmo > 0 && this.timeBetweenShots >= this.weapon.shootDelayS) {
      this.fire();
      this.timeBetweenShots = 0;
      this.firing = true;
    }
    else {
      this.props.dryFireSFX?.as(hz.AudioGizmo)?.play({ fade: 0, players: [this.owner] });
      (this.handedness ? this.owner.rightHand : this.owner.leftHand).playHaptics(50, hz.HapticStrength.Medium, hz.HapticSharpness.Sharp);
    }
  }

  fire() { //Fires a bullet
    this.totalAmmo--;
    this.ammo--;
    this.sendNetworkEvent(this.owner, Events.viewAmmo, { ammo: this.ammo, totalAmmo: this.totalAmmo })
    this.rayBullet()
    if (this.ammo === 0) {
      this.pressReload();
    }
    else if (this.webAndMobile())
      this.owner.playAvatarGripPoseAnimationByName(hz.AvatarGripPoseAnimationNames.Fire)
    this.props.shootSFX?.as(hz.AudioGizmo)?.play();
    this.props.muzzleFlare?.as(hz.ParticleGizmo)?.play();
    this.props.shellEject?.as(hz.ParticleGizmo)?.play();
    (this.handedness ? this.owner.rightHand : this.owner.leftHand).playHaptics(this.weapon.shootDelayS * 500, hz.HapticStrength.Strong, hz.HapticSharpness.Coarse);

  }

  connectReload() { //Connect the reload input
    if (!this.isLocal()) return
    const deviceType = this.owner.deviceType.get();
    const input = deviceType === hz.PlayerDeviceType.Mobile ? hz.PlayerInputAction.RightSecondary : (deviceType === hz.PlayerDeviceType.Desktop ? hz.PlayerInputAction.RightPrimary : (this.handedness ? hz.PlayerInputAction.RightSecondary : hz.PlayerInputAction.LeftSecondary))
    const button = hz.ButtonIcon.Reload
    this.reloadButton = hz.PlayerControls.connectLocalInput(input, button, this)
    this.reloadButton.registerCallback((action, down) => {
      if (down) this.pressReload()
    })
  }

  pressReload() { //When the reload input is pressed
    if (this.totalAmmo === 0) return
    if (this.ammo < 0) return
    this.firing = false;
    this.ammo = -1;
    this.props.reloadSFX?.as(hz.AudioGizmo)?.play({ fade: 0, players: [this.owner] });
    (this.handedness ? this.owner.rightHand : this.owner.leftHand).playHaptics(50, hz.HapticStrength.Medium, hz.HapticSharpness.Soft);
    if (this.webAndMobile())
      this.owner.playAvatarGripPoseAnimationByName(hz.AvatarGripPoseAnimationNames.Reload)
    this.async.setTimeout(() => {
      this.reload();
    }, this.weapon.reloadTimeS * 1000);
  }

  reload() {// Reloads the ammo
    this.ammo = this.weapon.magSize;
    (this.handedness ? this.owner.rightHand : this.owner.leftHand).playHaptics(50, hz.HapticStrength.Medium, hz.HapticSharpness.Sharp);
    this.sendNetworkEvent(this.owner, Events.viewAmmo, { ammo: this.ammo, totalAmmo: this.totalAmmo })
  }

  rayBullet() {//Gets raycast info when a bullet is fired and places a line between the raycast and hit point
    if (!this.props.rayBullet) return
    let dir: hz.Vec3
    let pos: hz.Vec3 = this.props.rayBullet.position.get()
    if (this.webAndMobile()) {
      dir = LocalCamera.lookAtPosition.get().sub(pos).normalize()
    }
    else {
      dir = this.props.rayBullet.forward.get();
    }
    let result = this.props.rayBullet?.as(hz.RaycastGizmo).raycast(pos, dir);
    if (!result) return;
    const line = this.props.bulletLine;
    line?.position.set(hz.Vec3.lerp(pos, result.hitPoint, 0.5));
    line?.rotation.set(hz.Quaternion.lookRotation(dir.mul(-1)));
    line?.scale.set(new hz.Vec3(0.07, 0.07, result.distance / 2));
    this.sendCodeBlockEvent(this.entity, hideLine) //Sends to the next frame
    if (result.targetType === hz.RaycastTargetType.Entity)
      this.sendNetworkEvent(result.target, Events.hitZombie, { damage: this.weapon.damage })
    this.props.hitVFX?.position.set(result.hitPoint);
    this.props.hitVFX?.as(hz.ParticleGizmo)?.play();
  }

  giveAmmo() { //Give the player ammo when they touch an ammo box, reload the gun if the gun was out of ammo
    this.props.pickupSFX?.as(hz.AudioGizmo).play({ fade: 0, players: [this.owner] });
    this.totalAmmo += this.weapon.magSize
    if (this.totalAmmo === this.weapon.magSize)
      this.pressReload()
    this.sendNetworkEvent(this.owner, Events.viewAmmo, { ammo: this.ammo, totalAmmo: this.totalAmmo })
  }

  fullAmmo() { //Reset the ammo of the gun when a new game starts
    this.totalAmmo = this.weapon.totalAmmo
    this.ammo = this.weapon.magSize
    if (this.isLocal())
      this.sendNetworkEvent(this.owner, Events.viewAmmo, { ammo: this.ammo, totalAmmo: this.totalAmmo })
  }

  hideLine() { //Moves the bullet line under the world. Make sure the position (0, -100, 0) is far below the world
    this.props.bulletLine?.position.set(new hz.Vec3(0, -100, 0));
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


hz.Component.register(GunController);

//Some example weapon datas if you want to use them

type WeaponData = {
  displayName: string,
  magSize: number,
  reloadTimeS: number,
  shootDelayS: number,
  damage: number,
  totalAmmo: number,
  auto: boolean
}

const pistol: WeaponData = {
  displayName: 'Pistol',
  magSize: 15,
  reloadTimeS: 0.52,
  shootDelayS: 0.15,
  damage: 48,
  totalAmmo: 90,
  auto: false
};

const submachineGun: WeaponData = {
  displayName: 'Submachine Gun',
  magSize: 25,
  reloadTimeS: 0.86,
  shootDelayS: 0.086,
  damage: 29,
  totalAmmo: 150,
  auto: true
};

const LMG: WeaponData = {
  displayName: 'SAW',

  magSize: 70,
  reloadTimeS: 4.01,
  shootDelayS: 0.07,
  damage: 10,
  totalAmmo: 420,
  auto: true
};

const assaultRiffle: WeaponData = {
  displayName: 'Assault Riffle',
  magSize: 30,
  reloadTimeS: 1.41,
  shootDelayS: 0.092,
  damage: 24,
  totalAmmo: 180,
  auto: true
};

const Sniper: WeaponData = {
  displayName: 'Sniper',
  magSize: 5,
  reloadTimeS: 1.75,
  shootDelayS: 0.5,
  damage: 144,
  totalAmmo: 30,
  auto: false
};

const weaponDataMap = new Map<number, WeaponData>([
  [0, pistol],
  [1, submachineGun],
  [2, LMG],
  [3, assaultRiffle],
  [4, Sniper]
])