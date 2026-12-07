(function () {
  'use strict';

  var SHIPS = [
    { id: 'soyuz', name: 'Союз МС', desc: 'Сбалансированный транспортный корабль.', color: 0xa3e2b3, fuelMult: 0.8, thrustEfficiency: 1.0, bonusFuel: 0 },
    { id: 'dragon', name: 'Crew Dragon', desc: 'Маневренный аппарат.', color: 0xffffff, fuelMult: 0.68, thrustEfficiency: 1.05, bonusFuel: 0 },
    { id: 'orion', name: 'Орион (Orion)', desc: 'Тяжёлый корабль (+20 топлива).', color: 0xd4af37, fuelMult: 0.85, thrustEfficiency: 0.9, bonusFuel: 20 },
    { id: 'progress', name: 'Грузовой Прогресс', desc: 'Высокая инерция.', color: 0x94a3b8, fuelMult: 0.75, thrustEfficiency: 0.75, bonusFuel: 10 }
  ];

  var STATIONS = [
    { id: 'iss', name: 'МКС', desc: 'Крупный комплекс.', scale: 1.0, color: 0xffb84d, dockBonus: 0 },
    { id: 'mir', name: 'Станция Мир', desc: 'Крестообразный комплекс.', scale: 0.85, color: 0xd6e6ff, dockBonus: -2 },
    { id: 'gateway', name: 'Лунная Gateway', desc: 'Компактный форпост.', scale: 0.7, color: 0x7dd3fc, dockBonus: -5 },
    { id: 'zarya', name: 'Блок Заря', desc: 'Одиночный модуль.', scale: 0.75, color: 0xa3e2b3, dockBonus: 2 }
  ];

  var MISSIONS = [
    { id: 'free', name: 'Штатная стыковка', desc: 'Спокойное сближение (18 м/с).', start: { x: -160, y: 20, z: 30 }, fuel: 100, dockR: 28, maxSpeed: 18, debris: 12, asteroids: 5, spinEmergency: false },
    { id: 'rbar', name: 'Подход сверху', desc: 'Спуск сверху (15 м/с).', start: { x: 20, y: 150, z: -40 }, fuel: 100, dockR: 25, maxSpeed: 15, debris: 15, asteroids: 6, spinEmergency: false },
    { id: 'vbartight', name: 'Сквозь пояс обломков', desc: 'Дальний старт (12 м/с).', start: { x: -200, y: -50, z: 80 }, fuel: 90, dockR: 24, maxSpeed: 12, debris: 22, asteroids: 9, spinEmergency: false },
    { id: 'emergency', name: 'Аварийная стабилизация', desc: 'Станция вращается (14 м/с).', start: { x: -150, y: 40, z: -30 }, fuel: 110, dockR: 26, maxSpeed: 14, debris: 10, asteroids: 4, spinEmergency: true }
  ];

  var screenSetup = document.getElementById('screen-setup');
  var screenGame = document.getElementById('screen-game');
  var setupSummary = document.getElementById('setup-summary');
  var setupErr = document.getElementById('setup-err');
  var btnLaunch = document.getElementById('btn-launch');
  var btnBack = document.getElementById('btn-back');
  var container = document.getElementById('scene-3d');
  var sThrust = document.getElementById('s-thrust');
  var sYaw = document.getElementById('s-yaw');
  var sPitch = document.getElementById('s-pitch');
  var vThrust = document.getElementById('v-thrust');
  var vYaw = document.getElementById('v-yaw');
  var vPitch = document.getElementById('v-pitch');
  var btnAim = document.getElementById('btn-aim');
  var btnBrake = document.getElementById('btn-brake');
  var btnReset = document.getElementById('btn-reset');
  var btnCam = document.getElementById('btn-cam');
  var btnHelp = document.getElementById('btn-help');
  var rulesOverlay = document.getElementById('rules-overlay');
  var btnStartGame = document.getElementById('btn-start-game');
  var hudStep = document.getElementById('hud-step');
  var hudDist = document.getElementById('hud-dist');
  var hudSpeed = document.getElementById('hud-speed');
  var hudDy = document.getElementById('hud-dy');
  var hudDz = document.getElementById('hud-dz');
  var hudStatus = document.getElementById('hud-status');
  var fuelNum = document.getElementById('fuel-num');
  var fuelFill = document.getElementById('fuel-fill');
  var msgEl = document.getElementById('msg');
  var overlayEl = document.getElementById('result-overlay');

  var selectedShip = SHIPS[0];
  var selectedStation = STATIONS[0];
  var selectedMission = MISSIONS[0];

  var state = {
    initialized3D: false, timeElapsed: 0, gameActive: false, finished: false, docked: false, camMode: 'ship',
    shipPos: null, shipVel: null, stationPos: null, fuel: 100, maxFuel: 100, effectiveDockR: 28, minDist: Infinity, hazards: [], trailPoints: []
  };

  var scene, camera, renderer;
  var stationGroup, dockPortMesh, shipGroup, hazardsGroup;
  var flameMesh, previewLine, trailLine, thrustArrow;
  var lastTime = 0;

  var camOrbit = { target: null, theta: -2.4, phi: 1.15, radius: 85, dragging: false, lastX: 0, lastY: 0, pinchDist: 0 };

  function renderSelectionCards() {
    function buildCards(containerId, items, activeItem, onPick) {
      var wrap = document.getElementById(containerId);
      wrap.innerHTML = '';
      items.forEach(function (item) {
        var card = document.createElement('div');
        card.className = 'select-card' + (item.id === activeItem.id ? ' active' : '');
        card.innerHTML = '<div class="select-card-title">' + item.name + '</div><div class="select-card-desc">' + item.desc + '</div>';
        card.addEventListener('click', function () { onPick(item); });
        wrap.appendChild(card);
      });
    }
    buildCards('ship-list', SHIPS, selectedShip, function (sh) { selectedShip = sh; renderSelectionCards(); });
    buildCards('station-list', STATIONS, selectedStation, function (s) { selectedStation = s; renderSelectionCards(); });
    buildCards('mission-list', MISSIONS, selectedMission, function (m) { selectedMission = m; renderSelectionCards(); });

    var totalFuel = selectedMission.fuel + (selectedShip.bonusFuel || 0);
    var dockRadius = Math.max(14, selectedMission.dockR + (selectedStation.dockBonus || 0));
    setupSummary.innerHTML = 'Экспедиция: <b>' + selectedShip.name + '</b> &rarr; <b>' + selectedStation.name +
      '</b> &bull; Миссия: <b>' + selectedMission.name + '</b><br>Запас топлива: <b>' + totalFuel +
      '</b> &bull; Радиус захвата: <b>' + dockRadius + ' м</b> &bull; Лимит скорости: <b>' + selectedMission.maxSpeed + ' м/с</b>';
  }

  function openGameScreen() {
    if (typeof THREE === 'undefined') { setupErr.className = 'msg show err'; setupErr.textContent = 'Не удалось загрузить 3D-движок.'; return; }
    setupErr.className = 'msg'; screenSetup.classList.add('hidden'); screenGame.classList.remove('hidden');
    if (!state.initialized3D) { initThreeJS(); state.initialized3D = true; }
    resizeRenderer();
    resetGame();
    rulesOverlay.classList.add('show');
    state.gameActive = false;
  }

  function openSetupScreen() {
    state.gameActive = false; overlayEl.classList.remove('show'); rulesOverlay.classList.remove('show');
    screenGame.classList.add('hidden'); screenSetup.classList.remove('hidden');
  }

  function initThreeJS() {
    state.shipPos = new THREE.Vector3(); state.shipVel = new THREE.Vector3(); state.stationPos = new THREE.Vector3(0, 0, 0);
    camOrbit.target = new THREE.Vector3();
    var w = container.clientWidth || 640; var h = container.clientHeight || 400;
    scene = new THREE.Scene(); scene.fog = new THREE.FogExp2(0x04060f, 0.0012);
    camera = new THREE.PerspectiveCamera(50, w / h, 1, 2000);
    renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setSize(w, h); renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    container.innerHTML = ''; container.appendChild(renderer.domElement);

    scene.add(new THREE.AmbientLight(0x506585, 1.5));
    var sunLight = new THREE.DirectionalLight(0xffffff, 1.8); sunLight.position.set(200, 300, 150); scene.add(sunLight);
    var rimLight = new THREE.DirectionalLight(0x4da6ff, 0.8); rimLight.position.set(-200, -100, -150); scene.add(rimLight);

    var starGeom = new THREE.BufferGeometry(); var starVerts = [];
    for (var i = 0; i < 1200; i++) starVerts.push((Math.random() - 0.5) * 1400, (Math.random() - 0.5) * 1400, (Math.random() - 0.5) * 1400);
    starGeom.setAttribute('position', new THREE.Float32BufferAttribute(starVerts, 3));
    scene.add(new THREE.Points(starGeom, new THREE.PointsMaterial({ color: 0xffffff, size: 1.8, transparent: true, opacity: 0.85 })));

    var gridHelper = new THREE.GridHelper(600, 30, 0x22304a, 0x11192b); gridHelper.position.y = -80; scene.add(gridHelper);

    stationGroup = new THREE.Group(); shipGroup = new THREE.Group(); hazardsGroup = new THREE.Group();
    scene.add(stationGroup); scene.add(shipGroup); scene.add(hazardsGroup);

    setupCameraControls();
    renderLoop();
  }

  function setupCameraControls() {
    var dom = renderer.domElement;
    dom.addEventListener('mousedown', function (e) { camOrbit.dragging = true; camOrbit.lastX = e.clientX; camOrbit.lastY = e.clientY; });
    window.addEventListener('mousemove', function (e) {
      if (!camOrbit.dragging) return;
      var dx = e.clientX - camOrbit.lastX; var dy = e.clientY - camOrbit.lastY;
      camOrbit.lastX = e.clientX; camOrbit.lastY = e.clientY;
      camOrbit.theta += dx * 0.008; camOrbit.phi = Math.max(0.15, Math.min(Math.PI - 0.15, camOrbit.phi - dy * 0.008));
    });
    window.addEventListener('mouseup', function () { camOrbit.dragging = false; });
    dom.addEventListener('wheel', function (e) { e.preventDefault(); camOrbit.radius = Math.max(25, Math.min(450, camOrbit.radius + e.deltaY * 0.08)); }, { passive: false });
    dom.addEventListener('touchstart', function (e) {
      if (e.touches.length === 1) { camOrbit.dragging = true; camOrbit.lastX = e.touches[0].clientX; camOrbit.lastY = e.touches[0].clientY; }
      else if (e.touches.length === 2) { camOrbit.dragging = false; var dx = e.touches[0].clientX - e.touches[1].clientX; var dy = e.touches[0].clientY - e.touches[1].clientY; camOrbit.pinchDist = Math.sqrt(dx * dx + dy * dy); }
    }, { passive: true });
    dom.addEventListener('touchmove', function (e) {
      if (e.touches.length === 1 && camOrbit.dragging) {
        var dx = e.touches[0].clientX - camOrbit.lastX; var dy = e.touches[0].clientY - camOrbit.lastY;
        camOrbit.lastX = e.touches[0].clientX; camOrbit.lastY = e.touches[0].clientY;
        camOrbit.theta += dx * 0.01; camOrbit.phi = Math.max(0.15, Math.min(Math.PI - 0.15, camOrbit.phi - dy * 0.01));
      } else if (e.touches.length === 2 && camOrbit.pinchDist > 0) {
        var dx2 = e.touches[0].clientX - e.touches[1].clientX; var dy2 = e.touches[0].clientY - e.touches[1].clientY;
        var newDist = Math.sqrt(dx2 * dx2 + dy2 * dy2); var diff = camOrbit.pinchDist - newDist;
        camOrbit.pinchDist = newDist; camOrbit.radius = Math.max(25, Math.min(450, camOrbit.radius + diff * 0.35));
      }
    }, { passive: true });
    dom.addEventListener('touchend', function () { camOrbit.dragging = false; camOrbit.pinchDist = 0; });
  }

  function applyCameraTransform() {
    var sinPhi = Math.sin(camOrbit.phi); var cosPhi = Math.cos(camOrbit.phi);
    var sinTheta = Math.sin(camOrbit.theta); var cosTheta = Math.cos(camOrbit.theta);
    camera.position.set(camOrbit.target.x + camOrbit.radius * sinPhi * cosTheta, camOrbit.target.y + camOrbit.radius * cosPhi, camOrbit.target.z + camOrbit.radius * sinPhi * sinTheta);
    camera.lookAt(camOrbit.target);
  }

  function resizeRenderer() {
    if (!renderer || !container.clientWidth || !container.clientHeight) return;
    camera.aspect = container.clientWidth / container.clientHeight;
    camera.updateProjectionMatrix(); renderer.setSize(container.clientWidth, container.clientHeight);
  }

  function buildStationModel() {
    while (stationGroup.children.length > 0) stationGroup.remove(stationGroup.children[0]);
    stationGroup.rotation.set(0, 0, 0);
    var sc = selectedStation.scale;
    var bodyMat = new THREE.MeshStandardMaterial({ color: selectedStation.color, metalness: 0.5, roughness: 0.3 });
    var darkMat = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.7, roughness: 0.4 });
    var panelMat = new THREE.MeshStandardMaterial({ color: 0x1e40af, emissive: 0x0a1938, metalness: 0.8, roughness: 0.2 });
    var core = new THREE.Mesh(new THREE.CylinderGeometry(5 * sc, 5 * sc, 26 * sc, 16), bodyMat); core.rotation.z = Math.PI / 2; stationGroup.add(core);
    var cross = new THREE.Mesh(new THREE.CylinderGeometry(3.5 * sc, 3.5 * sc, 22 * sc, 16), darkMat); cross.rotation.x = Math.PI / 2; stationGroup
