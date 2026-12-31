import * as THREE from "three";

/** Small hand-attached props share geometry and are disposed with the character. */
export function createCoupleProps(scene: THREE.Object3D) {
  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];
  function material(color: string) {
    const m = new THREE.MeshLambertMaterial({ color }); materials.push(m); return m;
  }
  const stem = material("#54764b"), petal = material("#d995a1"), cream = material("#f0d9a8");
  const flower = new THREE.Group();
  const stalk = new THREE.CylinderGeometry(0.009, 0.012, 0.3, 5);
  const bloom = new THREE.SphereGeometry(1, 7, 5);
  geometries.push(stalk, bloom);
  for (let i = 0; i < 5; i++) {
    const x = Math.cos(i * 2.4) * 0.075, z = Math.sin(i * 2.4) * 0.075;
    const stalkMesh = new THREE.Mesh(stalk, stem);
    stalkMesh.position.set(x * 0.5, 0.12, z * 0.5);
    flower.add(stalkMesh);
    const head = new THREE.Mesh(bloom, i % 2 ? cream : petal);
    head.position.set(x, 0.29 + (i % 2) * 0.025, z);
    head.scale.set(0.055, 0.06, 0.055);
    flower.add(head);
  }
  flower.rotation.z = Math.PI;
  function attach(name: string) {
    const holder = new THREE.Group();
    holder.position.set(0, -0.09, 0.02);
    holder.visible = false;
    const prop = flower.clone(true);
    holder.add(prop);
    const bone = scene.getObjectByName(name);
    bone?.add(holder);
    return { holder, bone };
  }
  const right = attach("HandR"), left = attach("HandL");
  const phone = new THREE.Group();
  phone.position.set(0, -0.12, 0.02);
  phone.rotation.x = 1.2;
  phone.visible = false;
  const body = new THREE.BoxGeometry(0.08, 0.15, 0.014);
  const screen = new THREE.BoxGeometry(0.068, 0.125, 0.002);
  geometries.push(body, screen);
  const phoneBody = new THREE.Mesh(body, material("#293336"));
  const phoneScreen = new THREE.Mesh(screen, material("#83a6aa"));
  phoneScreen.position.z = -0.008;
  phone.add(phoneBody, phoneScreen);
  right.bone?.add(phone);
  return {
    right: right.holder, left: left.holder, phone,
    setVisible(showRight: boolean, showLeft: boolean, showPhone: boolean) {
      right.holder.visible = showRight; left.holder.visible = showLeft; phone.visible = showPhone;
    },
    dispose() {
      right.bone?.remove(right.holder); left.bone?.remove(left.holder);
      right.bone?.remove(phone);
      geometries.forEach((g) => g.dispose()); materials.forEach((m) => m.dispose());
    },
  };
}
