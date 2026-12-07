(function () {
  'use strict';

  // ============================================================
  //  1. КОРАБЛИ (4 ВАРИАНТА)
  // ============================================================
  var SHIPS = [
    {
      id: 'soyuz',
      name: '«Союз МС»',
      desc: 'Сбалансированный транспортный корабль. Стандартная тяга и расход.',
      color: 0xa3e2b3,
      fuelMult: 0.8,
      thrustEfficiency: 1.0,
      bonusFuel: 0
    },
    {
      id: 'dragon',
      name: 'Crew Dragon',
      desc: 'Маневренный аппарат с экономичными двигателями (-15% расхода топлива).',
      color: 0xffffff,
      fuelMult: 0.68,
      thrustEfficiency: 1.05,
      bonusFuel: 0
    },
    {
      id: 'orion',
      name: '«Орион» (Orion)',
      desc: 'Тяжёлый корабль дальнего космоса (+20 ед. топлива, масса снижает тягу на 10%).',
      color: 0xd4af37,
      fuelMult: 0.85,
      thrustEfficiency: 0.9,
      bonusFuel: 20
    },
    {
      id: 'progress',
      name: 'Грузовой «Прогресс»',
      desc: 'Высокая инерция (-25% к эффективности импульса). Тормозите заранее!',
      color: 0x94a3b8,
      fuelMult: 0.75,
      thrustEfficiency: 0.75,
      bonusFuel: 10
    }
  ];

  // ============================================================
  //  2. ОРБИТАЛЬНЫЕ СТАНЦИИ (4 ВАРИАНТА)
  // ============================================================
  var STATIONS = [
    {
      id: 'iss',
      name: 'МКС',
      desc: 'Крупный комплекс с широкими батареями. Хороший обзор порта.',
      scale: 1.0,
      color: 0xffb84d,
      dockBonus: 0
    },
    {
      id: 'mir',
      name: 'Станция «Мир»',
      desc: 'Крестообразный комплекс с четырьмя блоками солнечных панелей.',
      scale: 0.85,
      color: 0xd6e6ff,
      dockBonus: -2
    },
    {
      id: 'gateway',
      name: 'Лунная Gateway',
      desc: 'Компактный окололунный форпост. Уменьшенный радиус захвата (-5 м).',
      scale: 0.7,
      color: 0x7dd3fc,
      dockBonus: -5
    },
    {
      id: 'zarya',
      name: 'Блок «Заря»',
      desc: 'Одиночный базовый модуль. Отлично подходит для тренировки.',
      scale: 0.75,
      color: 0xa3e2b3,
      dockBonus: 2
    }
  ];

  // ============================================================
  //  3. МИССИИ (4 ВАРИАНТА)
  // ============================================================
  var MISSIONS = [
    {
      id: 'free',
      name: 'Штатная стыковка',
      desc: 'Спокойное сближение. Макс. скорость: 18 м/с. Топливо: 100.',
      start: { x: -160, y: 20, z: 30 },
      fuel: 100,
      dockR: 28,
      maxSpeed: 18,
      debris: 12,
      asteroids: 5,
      spinEmergency: false
    },
    {
      id: 'rbar',
      name: 'Подход сверху (R-bar)',
      desc: 'Спуск сверху с боковым смещением. Макс. скорость: 15 м/с.',
      start: { x: 20, y: 150, z: -40 },
      fuel: 100,
      dockR: 25,
      maxSpeed: 15,
      debris: 15,
      asteroids: 6,
      spinEmergency: false
    },
    {
      id: 'vbartight',
      name: 'Сквозь пояс обломков',
      desc: 'Дальний старт среди астероидов. Макс. скорость: 12 м/с. Топливо: 90.',
      start: { x: -200, y: -50, z: 80 },
      fuel: 90,
      dockR: 24,
      maxSpeed: 12,
      debris: 22,
      asteroids: 9,
      spinEmergency: false
    },
    {
      id: 'emergency',
      name: 'Аварийная стабилизация',
      desc: 'Станция вращается из-за сбоя! Заходите строго со стороны порта (≤14 м/с).',
      start: { x: -150, y: 40, z: -30 },
      fuel: 110,
      dockR: 26,
      maxSpeed: 14,
      debris: 10,
      asteroids: 4,
      spinEmergency: true
    }
  ];

  var STEP_DURATION = 3.0;
  var ANIM_DURATION = 1.2;

  // ============================================================
  //  DOM ЭЛЕМЕНТЫ
  // ============================================================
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
  var btnStep = document.getElementById('btn-step');
  var btnBrake = document.getElementById('btn-brake');
  var btnReset = document.getElementById('btn-reset');
  var btnCam = document.getElementById('btn-cam');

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

  // ============================================================
  //  ВЫБРАННЫЕ ПАРАМЕТРЫ И СОСТОЯНИЕ
  // ============================================================
  var selectedShip = SHIPS[0];
  var selectedStation = STATIONS[0];
  var selectedMission = MISSIONS[0];

  var state = {
    initialized3D: false,
    stepCount: 0,
    animating: false,
    finished: false,
    docked: false,
    camMode: 'ship',
    shipPos: null,
    shipVel: null,
    stationPos: null,
    fuel: 100,
    maxFuel: 100,
    effectiveDockR: 28,
    minDist: Infinity,
    hazards: [],
    trailPoints: []
  };

  var scene, camera, renderer;
  var stationGroup, dockPortMesh, shipGroup, hazardsGroup;
  var flameMesh, previewLine, trailLine, thrustArrow;

  var camOrbit = {
    target: null,
    theta: -2.4,
    phi: 1.15,
    radius: 85,
    dragging: false,
    lastX: 0,
    lastY: 0,
    pinchDist: 0
  };

  // ============================================================
  //  ЭКРАН 1: КАРТОЧКИ ВЫБОРА
  // ============================================================
  function renderSelectionCards() {
    function buildCards(containerId, items, activeItem, onPick) {
      var wrap = document.getElementById(containerId);
      wrap.innerHTML = '';
      items.forEach(function (item) {
        var card = document.createElement('div');
        card.className = 'select-card' + (item.id === activeItem.id ? ' active' : '');
        card.innerHTML =
          '<div class="select-card-title">' + item.name + '</div>' +
          '<div class="select-card-desc">' + item.desc + '</div>';
        card.addEventListener('click', function () {
          onPick(item);
        });
        wrap.appendChild(card);
      });
    }

    buildCards('ship-list', SHIPS, selectedShip, function (sh) {
      selectedShip = sh;
      renderSelectionCards();
    });

    buildCards('station-list', STATIONS, selectedStation, function (s) {
      selectedStation = s;
      renderSelectionCards();
    });

    buildCards('mission-list', MISSIONS, selectedMission, function (m) {
      selectedMission = m;
      renderSelectionCards();
    });

    var totalFuel = selectedMission.fuel + (selectedShip.bonusFuel || 0);
    var dockRadius = Math.max(14, selectedMission.dockR + (selectedStation.dockBonus || 0));

    setupSummary.innerHTML =
      'Экспедиция: <b>' + selectedShip.name + '</b> → <b>' + selectedStation.name +
      '</b> • Миссия: <b>' + selectedMission.name + '</b><br>' +
      'Запас топлива: <b>' + totalFuel + '</b> • Радиус захвата: <b>' + dockRadius +
      ' м</b> • Лимит скорости: <b>' + selectedMission.maxSpeed + ' м/с</b>';
  }

  // ============================================================
  //  ПЕРЕХОД МЕЖДУ ЭКРАНАМИ
  // ============================================================
  function openGameScreen() {
    if (typeof THREE === 'undefined') {
      setupErr.className = 'msg show err';
      setupErr.textContent = 'Не удалось загрузить 3D-библиотеку Three.js. Проверьте подключение к интернету и обновите страницу.';
      return;
    }

    setupErr.className = 'msg';
    screenSetup.classList.add('hidden');
    screenGame.classList.remove('hidden');

    if (!state.initialized3D) {
      initThreeJS();
      state.initialized3D = true;
    }

    resizeRenderer();
    resetGame();
  }

  function openSetupScreen() {
    state.animating = false;
    overlayEl.classList.remove('show');
    screenGame.classList.add('hidden');
    screenSetup.classList.remove('hidden');
  }

  // ============================================================
  //  3D СЦЕНА И КАМЕРА
  // ============================================================
  function initThreeJS() {
    state.shipPos = new THREE.Vector3();
    state.shipVel = new THREE.Vector3();
    state.stationPos = new THREE.Vector3(0, 0, 0);
    camOrbit.target = new THREE.Vector3();

    var w = container.clientWidth || 640;
    var h = container.clientHeight || 400;

    scene = new THREE.Scene();
    scene.fog = new THREE.FogExp2(0x04060f, 0.0012);

    camera = new THREE.PerspectiveCamera(50, w / h, 1, 2000);
    renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setSize(w, h);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    scene.add(new THREE.AmbientLight(0x506585, 1.5));

    var sunLight = new THREE.DirectionalLight(0xffffff, 1.8);
    sunLight.position.set(200, 300, 150);
    scene.add(sunLight);

    var rimLight = new THREE.DirectionalLight(0x4da6ff, 0.8);
    rimLight.position.set(-200, -100, -150);
    scene.add(rimLight);
var starGeom = new THREE.BufferGeometry();
var starVerts = [];
for (var i = 0; i < 1200; i++) {
    starVerts.push(
        (Math.random() - 0.5) * 1400,
        (Math.random() - 0.5) * 1400,
        (Math.random() - 0.5) * 1400
    );
}
starGeom.setAttribute('position', new THREE.Float32BufferAttribute(starVerts, 3));
scene.add(new THREE.Points(starGeom, new THREE.PointsMaterial({ color: 0xffffff, size: 1.8, transparent: true, opacity: 0.85 })));

var gridHelper = new THREE.GridHelper(600, 30, 0x22304a, 0x11192b);
gridHelper.position.y = -80;
scene.add(gridHelper);

stationGroup = new THREE.Group();
shipGroup = new THREE.Group();
hazardsGroup = new THREE.Group();
scene.add(stationGroup);
scene.add(shipGroup);
scene.add(hazardsGroup);

setupCameraControls();
renderLoop();
}

function setupCameraControls() {
    var dom = renderer.domElement;

    dom.addEventListener('mousedown', function (e) {
        camOrbit.dragging = true;
        camOrbit.lastX = e.clientX;
        camOrbit.lastY = e.clientY;
    });

    window.addEventListener('mousemove', function (e) {
        if (!camOrbit.dragging) return;
        var dx = e.clientX - camOrbit.lastX;
        var dy = e.clientY - camOrbit.lastY;
        camOrbit.lastX = e.clientX;
        camOrbit.lastY = e.clientY;
        camOrbit.theta += dx * 0.008;
        camOrbit.phi = Math.max(0.15, Math.min(Math.PI - 0.15, camOrbit.phi - dy * 0.008));
    });

    window.addEventListener('mouseup', function () {
        camOrbit.dragging = false;
    });

    dom.addEventListener('wheel', function (e) {
        e.preventDefault();
        camOrbit.radius = Math.max(25, Math.min(450, camOrbit.radius + e.deltaY * 0.08));
    }, { passive: false });

    dom.addEventListener('touchstart', function (e) {
        if (e.touches.length === 1) {
            camOrbit.dragging = true;
            camOrbit.lastX = e.touches[0].clientX;
            camOrbit.lastY = e.touches[0].clientY;
        } else if (e.touches.length === 2) {
            camOrbit.dragging = false;
            var dx = e.touches[0].clientX - e.touches[1].clientX;
            var dy = e.touches[0].clientY - e.touches[1].clientY;
            camOrbit.pinchDist = Math.sqrt(dx * dx + dy * dy);
        }
    }, { passive: true });

    dom.addEventListener('touchmove', function (e) {
        if (e.touches.length === 1 && camOrbit.dragging) {
            var dx = e.touches[0].clientX - camOrbit.lastX;
            var dy = e.touches[0].clientY - camOrbit.lastY;
            camOrbit.lastX = e.touches[0].clientX;
            camOrbit.lastY = e.touches[0].clientY;
            camOrbit.theta += dx * 0.01;
            camOrbit.phi = Math.max(0.15, Math.min(Math.PI - 0.15, camOrbit.phi - dy * 0.01));
        } else if (e.touches.length === 2 && camOrbit.pinchDist > 0) {
            var dx2 = e.touches[0].clientX - e.touches[1].clientX;
            var dy2 = e.touches[0].clientY - e.touches[1].clientY;
            var newDist = Math.sqrt(dx2 * dx2 + dy2 * dy2);
            var diff = camOrbit.pinchDist - newDist;
            camOrbit.pinchDist = newDist;
            camOrbit.radius = Math.max(25, Math.min(450, camOrbit.radius + diff * 0.35));
        }
    }, { passive: true });

    dom.addEventListener('touchend', function () {
        camOrbit.dragging = false;
        camOrbit.pinchDist = 0;
    });
}

function applyCameraTransform() {
    var sinPhi = Math.sin(camOrbit.phi);
    var cosPhi = Math.cos(camOrbit.phi);
    var sinTheta = Math.sin(camOrbit.theta);
    var cosTheta = Math.cos(camOrbit.theta);
    camera.position.set(
        camOrbit.target.x + camOrbit.radius * sinPhi * cosTheta,
        camOrbit.target.y + camOrbit.radius * cosPhi,
        camOrbit.target.z + camOrbit.radius * sinPhi * sinTheta
    );
    camera.lookAt(camOrbit.target);
}

function resizeRenderer() {
    if (!renderer || !container.clientWidth || !container.clientHeight) return;
    camera.aspect = container.clientWidth / container.clientHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(container.clientWidth, container.clientHeight);
}

// ============================================================
//  3D МОДЕЛИ СТАНЦИИ, КОРАБЛЯ И ПРЕПЯТСТВИЙ
// ============================================================
function buildStationModel() {
    while (stationGroup.children.length > 0) {
        stationGroup.remove(stationGroup.children[0]);
    }
    stationGroup.rotation.set(0, 0, 0);

    var sc = selectedStation.scale;
    var bodyMat = new THREE.MeshStandardMaterial({ color: selectedStation.color, metalness: 0.5, roughness: 0.3 });
    var darkMat = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.7, roughness: 0.4 });
    var panelMat = new THREE.MeshStandardMaterial({ color: 0x1e40af, emissive: 0x0a1938, metalness: 0.8, roughness: 0.2 });

    var core = new THREE.Mesh(new THREE.CylinderGeometry(5 * sc, 5 * sc, 26 * sc, 16), bodyMat);
    core.rotation.z = Math.PI / 2;
    stationGroup.add(core);

    var cross = new THREE.Mesh(new THREE.CylinderGeometry(3.5 * sc, 3.5 * sc, 22 * sc, 16), darkMat);
    cross.rotation.x = Math.PI / 2;
    stationGroup.add(cross);

    var panelGeo = new THREE.BoxGeometry(28 * sc, 0.5, 8 * sc);
    var offsets = [[0, 0, 16 * sc], [0, 0, -16 * sc]];
    if (selectedStation.id === 'mir') {
        offsets.push([0, 16 * sc, 0], [0, -16 * sc, 0]);
    } else if (selectedStation.id === 'gateway') {
        // Кольцевой ферменный элемент для Gateway
        var ring = new THREE.Mesh(new THREE.TorusGeometry(9 * sc, 0.8 * sc, 8, 24), darkMat);
        ring.rotation.y = Math.PI / 2;
        stationGroup.add(ring);
    }
    offsets.forEach(function (pos) {
        var p = new THREE.Mesh(panelGeo, panelMat);
        p.position.set(pos[0], pos[1], pos[2]);
        stationGroup.add(p);
    });

    // Стыковочный узел
    dockPortMesh = new THREE.Mesh(
        new THREE.CylinderGeometry(2.8 * sc, 3.4 * sc, 5 * sc, 14),
        new THREE.MeshBasicMaterial({ color: 0x4cd964 })
    );
    dockPortMesh.rotation.z = Math.PI / 2;
    dockPortMesh.position.x = -14 * sc;
    stationGroup.add(dockPortMesh);

    // Сфера зоны захвата
    var zoneGeo = new THREE.SphereGeometry(state.effectiveDockR, 24, 16);
    var zoneMat = new THREE.MeshBasicMaterial({
        color: 0x4cd964,
        wireframe: true,
        transparent: true,
        opacity: 0.22
    });
    stationGroup.add(new THREE.Mesh(zoneGeo, zoneMat));
}

function buildShipModel() {
    while (shipGroup.children.length > 0) {
        shipGroup.remove(shipGroup.children[0]);
    }

    var hullMat = new THREE.MeshStandardMaterial({ color: selectedShip.color, metalness: 0.4, roughness: 0.35 });
    var engineMat = new THREE.MeshStandardMaterial({ color: 0x222222, metalness: 0.8, roughness: 0.3 });

    var nose = new THREE.Mesh(new THREE.ConeGeometry(3.2, 7, 16), hullMat);
    nose.rotation.z = -Math.PI / 2;
    nose.position.x = 5;
    shipGroup.add(nose);

    var body = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 3.6, 7, 16), hullMat);
    body.rotation.z = -Math.PI / 2;
    body.position.x = -1.5;
    shipGroup.add(body);

    // Для «Прогресса» добавляем грузовой отсек и солнечные крылья
    if (selectedShip.id === 'progress') {
        var cargo = new THREE.Mesh(new THREE.SphereGeometry(3.5, 16, 12), hullMat);
        cargo.position.x = 2.5;
        shipGroup.add(cargo);

        var wingMat = new THREE.MeshStandardMaterial({ color: 0x1e40af, metalness: 0.7, roughness: 0.3 });
        var wing = new THREE.Mesh(new THREE.BoxGeometry(2.5, 0.3, 18), wingMat);
        wing.position.x = -2;
        shipGroup.add(wing);
    }

    var nozzle = new THREE.Mesh(new THREE.ConeGeometry(2.2, 3, 12), engineMat);
    nozzle.rotation.z = Math.PI / 2;
    nozzle.position.x = -6;
    shipGroup.add(nozzle);

    var flameGeo = new THREE.ConeGeometry(1.8, 8, 12);
    var flameMat = new THREE.MeshBasicMaterial({ color: 0xffb84d, transparent: true, opacity: 0.9 });
    flameMesh = new THREE.Mesh(flameGeo, flameMat);
    flameMesh.rotation.z = Math.PI / 2;
    flameMesh.position.x = -11;
    flameMesh.visible = false;
    shipGroup.add(flameMesh);

    thrustArrow = new THREE.ArrowHelper(
        new THREE.Vector3(1, 0, 0),
        new THREE.Vector3(0, 0, 0),
        18,
        0xffb84d,
        4,
        3
    );
    shipGroup.add(thrustArrow);
}

function generateHazards3D() {
    while (hazardsGroup.children.length > 0) {
        hazardsGroup.remove(hazardsGroup.children[0]);
    }
    state.hazards = [];

    var astMat = new THREE.MeshStandardMaterial({ color: 0x7c6f64, roughness: 0.85, flatShading: true });
    var debMat = new THREE.MeshStandardMaterial({ color: 0xff4d4d, metalness: 0.6, roughness: 0.3 });

    function spawnItem(isAsteroid) {
        var pos = new THREE.Vector3(
            (Math.random() - 0.5) * 380,
            (Math.random() - 0.5) * 260,
            (Math.random() - 0.5) * 260
        );
        if (pos.distanceTo(state.shipPos) < 55 || pos.distanceTo(state.stationPos) < 55) return;
        var r = isAsteroid ? (8 + Math.random() * 8) : (3 + Math.random() * 2.5);
        var geo = isAsteroid ? new THREE.DodecahedronGeometry(r, 1) : new THREE.OctahedronGeometry(r, 0);
        var mesh = new THREE.Mesh(geo, isAsteroid ? astMat : debMat);
        mesh.position.copy(pos);
        var vel = new THREE.Vector3(
            (Math.random() - 0.5) * (isAsteroid ? 4 : 9),
            (Math.random() - 0.5) * (isAsteroid ? 4 : 9),
            (Math.random() - 0.5) * (isAsteroid ? 4 : 9)
        );
        hazardsGroup.add(mesh);
        state.hazards.push({ mesh: mesh, r: r, vel: vel, isAsteroid: isAsteroid });
    }

    for (var a = 0; a < selectedMission.asteroids; a++) spawnItem(true);
    for (var d = 0; d < selectedMission.debris; d++) spawnItem(false);
}

// ============================================================
//  ПРОГНОЗ И ПОШАГОВЫЙ ПОЛЁТ
// ============================================================
function getPlannedDeltaV() {
    var rawThrust = parseFloat(sThrust.value) || 0;
    var thrust = rawThrust * selectedShip.thrustEfficiency;
    var yaw = (parseFloat(sYaw.value) || 0) * Math.PI / 180;
    var pitch = (parseFloat(sPitch.value) || 0) * Math.PI / 180;
    return new THREE.Vector3(
        thrust * Math.cos(pitch) * Math.cos(yaw),
        thrust * Math.sin(pitch),
        thrust * Math.cos(pitch) * Math.sin(yaw)
    );
}

function updateTrajectoryPreview() {
    if (!scene) return;
    if (previewLine) {
        scene.remove(previewLine);
        previewLine.geometry.dispose();
    }

    var dv = getPlannedDeltaV();
    var futureVel = state.shipVel.clone().add(dv);

    if (thrustArrow) {
        if (dv.length() > 0.1) {
            thrustArrow.visible = true;
            var dir = dv.clone().normalize();
            var invQuat = shipGroup.quaternion.clone().invert();
            dir.applyQuaternion(invQuat);
            thrustArrow.setDirection(dir);
            thrustArrow.setLength(10 + dv.length() * 1.2, 4, 2.5);
        } else {
            thrustArrow.visible = false;
        }
    }

    var p0 = state.shipPos.clone();
    var p1 = p0.clone().addScaledVector(futureVel, STEP_DURATION);
    var p2 = p1.clone().addScaledVector(futureVel, STEP_DURATION);
    var geom = new THREE.BufferGeometry().setFromPoints([p0, p1, p2]);
    var mat = new THREE.LineDashedMaterial({ color: 0xffb84d, dashSize: 4, gapSize: 3 });
    previewLine = new THREE.Line(geom, mat);
    previewLine.computeLineDistances();
    scene.add(previewLine);
}

function updateTrailLine() {
    if (!scene) return;
    if (trailLine) {
        scene.remove(trailLine);
        trailLine.geometry.dispose();
    }
    if (state.trailPoints.length < 2) return;
    var geom = new THREE.BufferGeometry().setFromPoints(state.trailPoints);
    trailLine = new THREE.Line(geom, new THREE.LineBasicMaterial({ color: 0x4da6ff }));
    scene.add(trailLine);
}

function executeStep() {
    if (state.animating || state.finished || state.docked) return;

    var rawThrust = parseFloat(sThrust.value) || 0;
    var dv = getPlannedDeltaV();
    var fuelCost = rawThrust * selectedShip.fuelMult;
    if (fuelCost > state.fuel) {
        var ratio = state.fuel / fuelCost;
        dv.multiplyScalar(ratio);
        fuelCost = state.fuel;
    }
    state.fuel = Math.max(0, state.fuel - fuelCost);
    state.shipVel.add(dv);
    state.stepCount++;

    if (state.shipVel.length() > 0.2) {
        var targetPoint = state.shipPos.clone().add(state.shipVel);
        var m = new THREE.Matrix4();
        m.lookAt(targetPoint, state.shipPos, new THREE.Vector3(0, 1, 0));
        var q = new THREE.Quaternion().setFromRotationMatrix(m);
        var rotY = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), -Math.PI / 2);
        shipGroup.quaternion.copy(q).multiply(rotY);
    }

    state.animating = true;
    btnStep.disabled = true;
    btnBrake.disabled = true;
    btnAim.disabled = true;
    hudStatus.textContent = 'полёт этапа...';
    hudStatus.style.color = '#4da6ff';
    if (flameMesh) flameMesh.visible = dv.length() > 0.1;

    var startTime = performance.now();
    var startPos = state.shipPos.clone();
    var startStationRotY = stationGroup.rotation.y;
    var hazardStartPositions = state.hazards.map(function (h) {
        return h.mesh.position.clone();
    });

    function animateStep(now) {
        if (screenGame.classList.contains('hidden')) return;
        var elapsed = (now - startTime) / 1000;
        var alpha = Math.min(1, elapsed / ANIM_DURATION);
        var simTime = alpha * STEP_DURATION;
        state.shipPos.copy(startPos).addScaledVector(state.shipVel, simTime);
        shipGroup.position.copy(state.shipPos);

        // В миссии «Аварийная стабилизация» станция активно вращается вокруг оси Y
        if (selectedMission.spinEmergency) {
            stationGroup.rotation.y = startStationRotY + simTime * 0.45;
        }

        for (var i = 0; i < state.hazards.length; i++) {
            var h = state.hazards[i];
            h.mesh.position.copy(hazardStartPositions[i]).addScaledVector(h.vel, simTime);
            h.mesh.rotation.x += 0.02;
            h.mesh.rotation.y += 0.03;
        }

        if (checkCollisionsAndDocking(alpha === 1)) {
            state.animating = false;
            if (flameMesh) flameMesh.visible = false;
            return;
        }

        updateHud();

        if (alpha < 1) {
            requestAnimationFrame(animateStep);
        } else {
            state.animating = false;
            if (flameMesh) flameMesh.visible = false;
            state.trailPoints.push(state.shipPos.clone());
            updateTrailLine();
            btnStep.disabled = false;
            btnBrake.disabled = false;
            btnAim.disabled = false;
            hudStatus.textContent = 'планирование';
            hudStatus.style.color = '';
            updateTrajectoryPreview();
            updateHud();
        }
    }
    requestAnimationFrame(animateStep);
}

function checkCollisionsAndDocking(isEndOfStep) {
    var dist = state.shipPos.distanceTo(state.stationPos);
    var spd = state.shipVel.length();
    if (dist < state.minDist) state.minDist = dist;

    for (var i = 0; i < state.hazards.length; i++) {
        var h = state.hazards[i];
        if (state.shipPos.distanceTo(h.mesh.position) < h.r + 3.5) {
            finishMission(false, h.isAsteroid ? 'Столкновение с 3D-астероидом!' : 'Удар о космический мусор!');
            return true;
        }
    }

    if (dist <= state.effectiveDockR && spd <= selectedMission.maxSpeed) {
        // В аварийной миссии проверяем совпадение со стороной стыковочного порта
        if (selectedMission.spinEmergency && dockPortMesh) {
            var portWorldPos = new THREE.Vector3();
            dockPortMesh.getWorldPosition(portWorldPos);
            var dirToShip = state.shipPos.clone().sub(state.stationPos).normalize();
            var dirToPort = portWorldPos.sub(state.stationPos).normalize();
            if (dirToShip.dot(dirToPort) < 0.35) {
                if (dist < 14) {
                    finishMission(false, 'Удар о вращающийся корпус! Заходите строго со стороны зелёного порта.');
                    return true;
                }
                return false;
            }
        }
        state.docked = true;
        finishMission(true, 'Идеальная 3D-стыковка! Скорость касания ' + spd.toFixed(1) + ' м/с.');
        return true;
    }

    if (dist < 12 && spd > selectedMission.maxSpeed) {
        finishMission(false, 'Слишком высокая скорость (' + spd.toFixed(1) + ' м/с) при сближении!');
        return true;
    }
    if (dist > 550) {
        finishMission(false, 'Корабль ушёл за пределы орбитального сектора.');
        return true;
    }
    if (isEndOfStep && state.fuel <= 0.1 && spd < 0.5 && dist > state.effectiveDockR) {
        finishMission(false, 'Топливо исчерпано, корабль дрейфует вдали от станции.');
        return true;
    }
    return false;
}

function finishMission(ok, reason) {
    state.finished = true;
    btnStep.disabled = true;
    btnBrake.disabled = true;
    btnAim.disabled = true;
    hudStatus.textContent = ok ? 'стыковка!' : 'провал';
    hudStatus.style.color = ok ? '#4cd964' : '#ff4d4d';
    msgEl.className = 'msg show ' + (ok ? 'ok' : 'err');
    msgEl.textContent = reason;

    var card = overlayEl.querySelector('.result-card');
    card.className = 'result-card ' + (ok ? 'ok' : 'err');
    document.getElementById('result-icon').textContent = ok ? '✓' : '✕';
    document.getElementById('result-title').textContent = ok ? 'Стыковка выполнена' : 'Миссия провалена';
    document.getElementById('result-reason').textContent = reason;
    document.getElementById('res-steps').textContent = state.stepCount;
    document.getElementById('res-fuel').textContent = state.fuel.toFixed(1);
    document.getElementById('res-mindist').textContent = state.minDist.toFixed(1) + ' м';
    document.getElementById('res-endspeed').textContent = state.shipVel.length().toFixed(1) + ' м/с';
    overlayEl.classList.add('show');
}

// ============================================================
//  СБРОС И ОБНОВЛЕНИЕ ИНТЕРФЕЙСА
// ============================================================
function updateHud() {
    var dist = state.shipPos.distanceTo(state.stationPos);
    var spd = state.shipVel.length();
    hudStep.textContent = state.stepCount;
    hudDist.textContent = dist.toFixed(1);
    hudSpeed.textContent = spd.toFixed(1);
    hudDy.textContent = (state.shipPos.y - state.stationPos.y).toFixed(1);
    hudDz.textContent = (state.shipPos.z - state.stationPos.z).toFixed(1);
    fuelNum.textContent = state.fuel.toFixed(1) + ' / ' + state.maxFuel;
    fuelFill.style.width = ((state.fuel / state.maxFuel) * 100).toFixed(1) + '%';
}

function syncSliders() {
    var effThrust = (parseFloat(sThrust.value) * selectedShip.thrustEfficiency).toFixed(1);
    vThrust.textContent = effThrust + ' м/с';
    vYaw.textContent = sYaw.value + '°';
    vPitch.textContent = sPitch.value + '°';
    if (!state.animating && !state.finished) {
        updateTrajectoryPreview();
    }
}

function aimAtStation() {
    if (state.animating || state.finished) return;

    var targetPos = state.stationPos.clone();
    if (selectedMission.spinEmergency && dockPortMesh) {
        dockPortMesh.getWorldPosition(targetPos);
        var outDir = targetPos.clone().sub(state.stationPos).normalize();
        targetPos.addScaledVector(outDir, 10);
    }

    var toTarget = targetPos.sub(state.shipPos);
    var dist = toTarget.length();
    if (dist < 0.1) return;

    var desiredSpeed = Math.min(selectedMission.maxSpeed - 2, Math.max(4, dist / 6));
    var desiredVel = toTarget.normalize().multiplyScalar(desiredSpeed);
    var neededDv = desiredVel.sub(state.shipVel);
    var mag = neededDv.length() / selectedShip.thrustEfficiency;

    if (mag < 0.3) {
        sThrust.value = 0;
    } else {
        var clampedMag = Math.min(15, Math.round(mag));
        var yaw = Math.atan2(neededDv.z, neededDv.x) * 180 / Math.PI;
        var pitch = Math.asin(Math.max(-1, Math.min(1, neededDv.y / neededDv.length()))) * 180 / Math.PI;
        sThrust.value = clampedMag;
        sYaw.value = Math.round(yaw / 5) * 5;
        sPitch.value = Math.round(pitch / 5) * 5;
    }
    syncSliders();
}

function resetGame() {
    state.stepCount = 0;
    state.animating = false;
    state.finished = false;
    state.docked = false;
    state.maxFuel = selectedMission.fuel + (selectedShip.bonusFuel || 0);
    state.fuel = state.maxFuel;
    state.effectiveDockR = Math.max(14, selectedMission.dockR + (selectedStation.dockBonus || 0));
    state.minDist = Infinity;
    state.shipPos.set(selectedMission.start.x, selectedMission.start.y, selectedMission.start.z);
    state.shipVel.set(0, 0, 0);
    state.trailPoints = [state.shipPos.clone()];
    shipGroup.position.copy(state.shipPos);
    shipGroup.rotation.set(0, 0, 0);
    buildStationModel();
    buildShipModel();
    generateHazards3D();
    updateTrailLine();
    sThrust.value = 6;
    sYaw.value = 0;
    sPitch.value = 0;
    syncSliders();
    camOrbit.target.copy(state.shipPos);
    camOrbit.theta = -2.4;
    camOrbit.phi = 1.15;
    camOrbit.radius = 85;
    applyCameraTransform();
    btnStep.disabled = false;
    btnBrake.disabled = false;
    btnAim.disabled = false;
    msgEl.className = 'msg';
    overlayEl.classList.remove('show');
    hudStatus.textContent = 'планирование';
    hudStatus.style.color = '';
    document.getElementById('mission-name').textContent =
        selectedShip.name + ' • ' + selectedMission.name;
    updateHud();
}

function renderLoop() {
    requestAnimationFrame(renderLoop);
    if (screenGame.classList.contains('hidden') || !renderer) return;
    if (!selectedMission.spinEmergency) {
        stationGroup.rotation.x += 0.003;
    }
    var desiredTarget = state.camMode === 'ship' ? state.shipPos : state.stationPos;
    camOrbit.target.lerp(desiredTarget, 0.15);
    applyCameraTransform();
    renderer.render(scene, camera);
}

// ============================================================
//  СОБЫТИЯ КНОПОК
// ============================================================
btnLaunch.addEventListener('click', openGameScreen);
btnBack.addEventListener('click', openSetupScreen);
document.getElementById('res-menu').addEventListener('click', openSetupScreen);
document.getElementById('res-retry').addEventListener('click', resetGame);
sThrust.addEventListener('input', syncSliders);
sYaw.addEventListener('input', syncSliders);
sPitch.addEventListener('input', syncSliders);
btnAim.addEventListener('click', aimAtStation);
btnStep.addEventListener('click', executeStep);
btnBrake.addEventListener('click', function () {
    var spd = state.shipVel.length();
    if (spd < 0.5) {
        sThrust.value = 0;
    } else {
        var rev = state.shipVel.clone().negate();
        var mag = Math.min(15, Math.round(rev.length() / selectedShip.thrustEfficiency));
        var yaw = Math.atan2(rev.z, rev.x) * 180 / Math.PI;
        var pitch = Math.asin(Math.max(-1, Math.min(1, rev.y / rev.length()))) * 180 / Math.PI;
        sThrust.value = mag;
        sYaw.value = Math.round(yaw / 5) * 5;
        sPitch.value = Math.round(pitch / 5) * 5;
    }
    syncSliders();
});
btnReset.addEventListener('click', resetGame);
btnCam.addEventListener('click', function () {
    state.camMode = state.camMode === 'ship' ? 'station' : 'ship';
    btnCam.textContent = state.camMode === 'ship' ? '🎥 Вид: Корабль' : '🎥 Вид: Станция';
});
window.addEventListener('resize', resizeRenderer);

// Старт с экрана выбора
renderSelectionCards();
})();
