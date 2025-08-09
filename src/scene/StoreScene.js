import * as THREE from 'https://unpkg.com/three@0.160.0/build/three.module.js';
import { GLTFLoader } from 'https://unpkg.com/three@0.160.0/examples/jsm/loaders/GLTFLoader.js?module';
import { CSS2DRenderer, CSS2DObject } from 'https://unpkg.com/three@0.160.0/examples/jsm/renderers/CSS2DRenderer.js?module';

export class StoreScene {
  constructor({ enableLabels = true } = {}) {
    this.enableLabels = enableLabels;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#0b0d10');

    this.camera = new THREE.PerspectiveCamera(65, window.innerWidth / window.innerHeight, 0.1, 1000);
    this.camera.position.set(0, 1.6, 6);

    this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    document.body.appendChild(this.renderer.domElement);

    this.labelRenderer = new CSS2DRenderer();
    this.labelRenderer.setSize(window.innerWidth, window.innerHeight);
    this.labelRenderer.domElement.style.position = 'absolute';
    this.labelRenderer.domElement.style.top = '0';
    this.labelRenderer.domElement.style.pointerEvents = 'auto';
    document.body.appendChild(this.labelRenderer.domElement);

    this.clock = new THREE.Clock();
    this.raycaster = new THREE.Raycaster();
    this.mouse = new THREE.Vector2();

    this.loader = new GLTFLoader();

    this.mixers = [];
    this.products = [];
    this.clickables = [];
    this.onProductSelected = null;

    this._buildEnvironment();
    this._bindEvents();
  }

  _buildEnvironment() {
    // Lights: soft hemisphere + key spotlights to simulate store lighting
    const hemi = new THREE.HemisphereLight(0xffffff, 0x202830, 0.35);
    this.scene.add(hemi);

    const key1 = new THREE.SpotLight(0xffffff, 1.1, 40, Math.PI / 4, 0.25, 1.5);
    key1.position.set(0, 12, 0);
    key1.target.position.set(0, 0, 0);
    key1.castShadow = false;
    this.scene.add(key1);
    this.scene.add(key1.target);

    // Floor
    const floor = new THREE.Mesh(
      new THREE.PlaneGeometry(60, 60),
      new THREE.MeshStandardMaterial({ color: 0x101419, metalness: 0.0, roughness: 0.9 })
    );
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = false;
    this.scene.add(floor);

    // Simple shelves to create aisles
    const shelfMaterial = new THREE.MeshStandardMaterial({ color: 0x2a2f36, roughness: 0.85 });
    const legMaterial = new THREE.MeshStandardMaterial({ color: 0x1f2329, roughness: 0.9 });

    const shelfLength = 16;
    const shelfDepth = 1;
    const shelfHeight = 2;
    const shelfGeom = new THREE.BoxGeometry(shelfLength, 0.04, shelfDepth);
    const legGeom = new THREE.BoxGeometry(0.08, shelfHeight, 0.08);

    const makeShelfUnit = (x, z) => {
      const group = new THREE.Group();

      // three horizontal boards
      const yLevels = [0.4, 1.0, 1.6];
      for (const y of yLevels) {
        const board = new THREE.Mesh(shelfGeom, shelfMaterial);
        board.position.set(0, y, 0);
        group.add(board);
      }
      // legs
      const legPositions = [
        [-shelfLength / 2 + 0.2, shelfHeight / 2, -shelfDepth / 2 + 0.2],
        [shelfLength / 2 - 0.2, shelfHeight / 2, -shelfDepth / 2 + 0.2],
        [-shelfLength / 2 + 0.2, shelfHeight / 2, shelfDepth / 2 - 0.2],
        [shelfLength / 2 - 0.2, shelfHeight / 2, shelfDepth / 2 - 0.2],
      ];
      for (const [lx, ly, lz] of legPositions) {
        const leg = new THREE.Mesh(legGeom, legMaterial);
        leg.position.set(lx, ly, lz);
        group.add(leg);
      }

      group.position.set(x, 0, z);
      this.scene.add(group);
      return group;
    };

    // Make 3 rows of shelves forming 2 aisles
    this.shelves = [
      makeShelfUnit(0, -6),
      makeShelfUnit(0, 0),
      makeShelfUnit(0, 6),
    ];

    // Soft fog for depth
    this.scene.fog = new THREE.FogExp2(0x0b0d10, 0.02);
  }

  _bindEvents() {
    const onClick = (event) => {
      // Ignore clicks if the details panel is open
      const detailsVisible = !document.getElementById('detailsPanel').classList.contains('hidden');
      if (detailsVisible) return;

      const rect = this.renderer.domElement.getBoundingClientRect();
      this.mouse.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
      this.mouse.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;
      this._raycastSelect();
    };

    this.renderer.domElement.addEventListener('click', onClick);

    // Also allow clicking CSS labels
    this.labelRenderer.domElement.addEventListener('click', (event) => {
      const rect = this.labelRenderer.domElement.getBoundingClientRect();
      this.mouse.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
      this.mouse.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;
      this._raycastSelect();
    });
  }

  _raycastSelect() {
    this.raycaster.setFromCamera(this.mouse, this.camera);
    const intersects = this.raycaster.ray ? this.raycaster.intersectObjects(this.clickables, true) : [];
    if (intersects.length > 0) {
      const first = intersects[0].object;
      const productRoot = this._findProductRoot(first);
      if (productRoot && this.onProductSelected) {
        this.onProductSelected(productRoot.userData.productInfo);
      }
    }
  }

  _findProductRoot(object) {
    let current = object;
    while (current) {
      if (current.userData && current.userData.isProductRoot) return current;
      current = current.parent;
    }
    return null;
  }

  loadProducts(productList) {
    // Distribute products along the middle shelf row as an example
    const row = this.shelves[1];
    const baseY = 1.02;

    const spacing = 2.5;
    const startX = -8 + 1.5;

    productList.forEach((p, i) => {
      const x = startX + (i % 6) * spacing;
      const z = (i < 6) ? -0.25 : 0.25; // front/back sides
      const position = new THREE.Vector3(x, baseY, z);
      this._createProduct(p, position, row);
    });
  }

  _createProduct(productInfo, position, parent) {
    const root = new THREE.Group();
    root.position.copy(position);
    root.userData.isProductRoot = true;
    root.userData.productInfo = productInfo;

    const bboxHelper = new THREE.Mesh(
      new THREE.BoxGeometry(0.8, 0.8, 0.8),
      new THREE.MeshBasicMaterial({ color: 0x00ffff, wireframe: true, transparent: true, opacity: 0.0 })
    );
    bboxHelper.visible = false; // invisible clickable volume
    root.add(bboxHelper);

    this.loader.load(
      productInfo.modelUrl,
      (gltf) => {
        const model = gltf.scene || gltf.scenes[0];
        model.traverse((obj) => {
          if (obj.isMesh) {
            obj.castShadow = false;
            obj.receiveShadow = false;
            if (obj.material) {
              obj.material.depthWrite = true;
            }
          }
        });
        model.scale.setScalar(productInfo.scale || 1.0);
        model.position.set(0, 0, 0);
        root.add(model);
      },
      undefined,
      () => {
        // Fallback primitive if model fails
        const fallback = new THREE.Mesh(
          new THREE.BoxGeometry(0.6, 0.6, 0.6),
          new THREE.MeshStandardMaterial({ color: 0x3a86ff })
        );
        root.add(fallback);
      }
    );

    if (this.enableLabels) {
      const labelDiv = document.createElement('div');
      labelDiv.className = 'label';
      const short = productInfo.short || productInfo.description?.slice(0, 24) + '…' || '';
      labelDiv.innerHTML = `<div class="title">${productInfo.name}</div><div class="desc">$${productInfo.price.toFixed(2)} · ${short}</div>`;
      const label = new CSS2DObject(labelDiv);
      label.position.set(0, 0.5, 0);
      root.add(label);
    }

    parent.add(root);
    this.products.push(root);
    this.clickables.push(root);
  }

  onResize() {
    const w = window.innerWidth;
    const h = window.innerHeight;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
    this.labelRenderer.setSize(w, h);
  }

  start() {
    if (this._running) return;
    this._running = true;
    this._animate();
  }

  _animate = () => {
    if (!this._running) return;
    requestAnimationFrame(this._animate);

    const delta = this.clock.getDelta();
    for (const mixer of this.mixers) mixer.update(delta);

    // External consumers may update camera via controls

    this.renderer.render(this.scene, this.camera);
    this.labelRenderer.render(this.scene, this.camera);
  };
}