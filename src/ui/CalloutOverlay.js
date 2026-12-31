import * as THREE from 'three';

/**
 * Projects real 3D component anchor positions onto 2D viewport coordinates
 * to display precision technical callout pins during Chapter 4 (Mechanical DNA).
 */
export class CalloutOverlay {
  constructor(containerEl, anchors) {
    this.container = containerEl;
    this.anchors = anchors;
    this.tempVec = new THREE.Vector3();

    this.items = [
      {
        id: 'engine',
        title: '160.3cc OIL-COOLED FI',
        detail: '17.2 PS · 4-Valve Twin Spark',
        worldPos: anchors.engine.clone().add(new THREE.Vector3(0.14, 0.02, 0.04))
      },
      {
        id: 'shock',
        title: 'NITROX MONOSHOCK',
        detail: 'Crimson Preload-Adjustable Spring',
        worldPos: anchors.rearShock.clone().add(new THREE.Vector3(0.06, 0.02, 0.0))
      },
      {
        id: 'brake',
        title: 'DUAL-CHANNEL ABS',
        detail: '300mm Front Petal Disc · USD Fork',
        worldPos: anchors.frontBrake.clone().add(new THREE.Vector3(0.08, 0.05, 0.0))
      }
    ];

    this.elements = this.items.map((item) => {
      const el = document.createElement('div');
      el.className = 'callout-pin';
      el.innerHTML = `
        <span class="callout-pin__dot"></span>
        <span class="callout-pin__stem"></span>
        <span class="callout-pin__card">
          <strong>${item.title}</strong>
          <span>${item.detail}</span>
        </span>
      `;
      this.container.appendChild(el);
      return { item, el };
    });
  }

  update(camera, visibility01) {
    const show = visibility01 > 0.05;
    this.container.style.opacity = visibility01.toFixed(3);
    if (!show) return;

    const w = window.innerWidth;
    const h = window.innerHeight;

    for (const { item, el } of this.elements) {
      this.tempVec.copy(item.worldPos).project(camera);
      const inFront = this.tempVec.z < 1.0 && this.tempVec.z > -1.0;

      if (!inFront) {
        el.style.opacity = '0';
        continue;
      }

      const x = (this.tempVec.x * 0.5 + 0.5) * w;
      const y = (-this.tempVec.y * 0.5 + 0.5) * h;

      el.style.opacity = '1';
      el.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0)`;
    }
  }
}
