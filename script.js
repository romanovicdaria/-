(function () {
  'use strict';

  // ============================================================
  //  ДАННЫЕ МИССИЙ, СТАНЦИЙ И КОРАБЛЕЙ (3D)
  // ============================================================
  var MISSIONS = [
    {
      id: 'free',
      name: 'Свободный полёт (3D)',
      start: { x: -160, y: 20, z: 30 },
      fuel: 100,
      dockR: 28,
      maxSpeed: 18,
      debris: 12,
      asteroids: 5
    },
    {
      id: 'rbar',
      name: 'Подход сверху (R-bar)',
      start: { x: 20, y: 150, z: -40 },
      fuel: 100,
      dockR: 25,
      maxSpeed: 15,
      debris: 15,
      asteroids: 6
    },
    {
      id: 'vbartight',
      name: 'Сложная орбита',
      start: { x: -200, y: -50, z: 80 },
      fuel: 90,
      dockR: 22,
      maxSpeed: 12,
      debris: 20,
      asteroids: 8
    }
  ];

  var STATIONS = [
    { id: 'iss', name: 'МКС-стиль', scale: 1.0, color: 0xffb84d },
    { id: 'mir', name: 'Станция «Мир»', scale: 0.85, color: 0xd6e6ff },
    { id: 'soyuz', name: 'Блок «Заря»', scale: 0.75, color: 0xa3e2b3 }
  ];

  var SHIPS = [
    { id: 'soyuz', name: '«Союз»', color: 0xa3e2b3 },
    { id: 'dragon', name: 'Crew Dragon', color: 0xffffff },
    { id: 'orion', name: '«Орион»', color: 0xd4af37 }
  ];

  var STEP_DURATION = 3.0; // 1 этап = 3 секунды игрового времени
  var ANIM_DURATION = 1.2; // длительность анимации этапа в реальных секундах

  // ============================================================
  //  DOM ЭЛЕМЕНТЫ
  // ============================================================
  var container = document.getElementById('scene-3d');
  var sThrust = document.getElementById('s-thrust');
  var sYaw = document.getElementById('s-yaw');
  var sPitch = document.getElementById('s-pitch');
  var vThrust = document.getElementById('v-thrust');
  var vYaw = document.getElementById('v-yaw');
  var vPitch = document.getElementById('v-pitch');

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
  //  THREE.JS СЦЕНА
  // ============================================================
  var scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(0x04060f, 0.0012);

  var camera = new THREE.PerspectiveCamera(50, container.clientWidth / container.clientHeight, 1, 2000);
  var renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setSize(container.clientWidth, container.clientHeight);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  container.appendChild(renderer.domElement);

  var controls = new THREE.OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.dampingFactor = 0.08;
  controls.minDistance = 25;
  controls.maxDistance = 450;

  // Освещение
  var ambientLight = new THREE.AmbientLight(0x405070, 1.4);
  scene.add(ambientLight);

  var sunLight = new THREE.DirectionalLight(0xffffff, 1.8);
  sunLight.position.set(200, 300, 150);
  scene.add(sunLight);

  var rimLight = new THREE.DirectionalLight(0x4da6ff, 0.7);
  rimLight.position.set(-200, -100, -150);
  scene.add(rimLight);

  // Звёзды и координатная сетка
  function createStarfield() {
    var geom = new THREE.BufferGeometry();
    var vertices = [];
    for (var i = 0; i < 1200; i++) {
      vertices.push(
        (Math.random() - 0.5) * 1400,
        (Math.random() - 0.5) * 1400,
        (Math.random() - 0.5) * 1400
      );
    }
    geom.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
    var mat = new THREE.PointsMaterial({ color: 0xffffff, size: 1.8, transparent: true, opacity: 0.8 });
    scene.add(new THREE.Points(geom, mat));
  }
  createStarfield();

  var gridHelper = new THREE.GridHelper(600, 30, 0x22304a, 0x11192b);
  gridHelper.position.y = -80;
  scene.add(gridHelper);

  // ============================================================
  //  СОСТОЯНИЕ ИГРЫ
  // ============================================================
  var mission = MISSIONS[0];
  var stationCfg = STATIONS[0];
  var shipCfg = SHIPS[0];

  var state = {
    stepCount: 0,
    animating: false,
    finished: false,
    docked: false,
    camMode: 'ship', // 'ship' или 'station'
    shipPos: new THREE.Vector3(),
    shipVel: new THREE.Vector3(),
    stationPos: new THREE.Vector3(0, 0, 0),
    fuel: 100,
    minDist: Infinity,
    hazards: [],
    trailPoints: []
  };

  // 3D-объекты
  var stationGroup = new THREE.Group();
  var dockZoneMesh = null;
  var shipGroup = new THREE.Group();
  var flameMesh = null;
  var hazardsGroup = new THREE.Group();
  var previewLine = null;
  var trailLine = null;
  var thrustArrow = null;

  scene.add(stationGroup);
  scene.add(shipGroup);
  scene.add(hazardsGroup);

  // ============================================================
  //  СБОРКА 3D-МОДЕЛЕЙ
  // ============================================================
  function buildStationModel() {
    while (stationGroup.children.length > 0) stationGroup.remove(stationGroup.children[0]);

    var sc = stationCfg.scale;
    var bodyMat = new THREE.MeshStandardMaterial({ color: stationCfg.color, metalness: 0.5, roughness: 0.3 });
    var darkMat = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.7, roughness: 0.4 });
    var panelMat = new THREE.MeshStandardMaterial({ color: 0x1e40af, emissive: 0x0a1938, metalness: 0.8, roughness: 0.2 });

    // Центральный модуль
    var core = new THREE.Mesh(new THREE.CylinderGeometry(5 * sc, 5 * sc, 26 * sc, 16), bodyMat);
    core.rotation.z = Math.PI / 2;
    stationGroup.add(core);

    // Поперечный отсек
    var cross = new THREE.Mesh(new THREE.CylinderGeometry(3.5 * sc, 3.5 * sc, 22 * sc, 16), darkMat);
    cross.rotation.x = Math.PI / 2;
    stationGroup.add(cross);

    // Солнечные панели
    var panelGeo = new THREE.BoxGeometry(28 * sc, 0.5, 8 * sc);
    var offsets = [
      [0, 0, 16 * sc],
      [0, 0, -16 * sc]
    ];
    if (stationCfg.id === 'mir') {
      offsets.push([0, 16 * sc, 0], [0, -16 * sc, 0]);
    }
    offsets.forEach(function (pos) {
      var p = new THREE.Mesh(panelGeo, panelMat);
      p.position.set(pos[0], pos[1], pos[2]);
      stationGroup.add(p);
    });

    // Стыковочный узел (светится)
    var port = new THREE.Mesh(
      new THREE.CylinderGeometry(2.5 * sc, 3 * sc, 4 * sc, 12),
      new THREE.MeshBasicMaterial({ color: 0x4cd964 })
    );
    port.rotation.z = Math.PI / 2;
    port.position.x = -14 * sc;
    stationGroup.add(port);

    // Полупрозрачная 3D-сфера зоны стыковки
    var zoneGeo = new THREE.SphereGeometry(mission.dockR, 24, 16);
    var zoneMat = new THREE.MeshBasicMaterial({
      color: 0x4cd964,
      wireframe: true,
      transparent: true,
      opacity: 0.18
    });
    dockZoneMesh = new THREE.Mesh(zoneGeo, zoneMat);
    stationGroup.add(dockZoneMesh);
  }

  function buildShipModel() {
    while (shipGroup.children.length > 0) shipGroup.remove(shipGroup.children[0]);

    var hullMat = new THREE.MeshStandardMaterial({ color: shipCfg.color, metalness: 0.4, roughness: 0.35 });
    var engineMat = new THREE.MeshStandardMaterial({ color: 0x222222, metalness: 0.8, roughness: 0.3 });

    // Носовой конус (смотрит вдоль +X)
    var nose = new THREE.Mesh(new THREE.ConeGeometry(3.2, 7, 16), hullMat);
    nose.rotation.z = -Math.PI / 2;
    nose.position.x = 5;
    shipGroup.add(nose);

    // Основной отсек
    var body = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 3.6, 7, 16), hullMat);
    body.rotation.z = -Math.PI / 2;
    body.position.x = -1.5;
    shipGroup.add(body);

    // Сопло двигателя
    var nozzle = new THREE.Mesh(new THREE.ConeGeometry(2.2, 3, 12), engineMat);
    nozzle.rotation.z = Math.PI / 2;
    nozzle.position.x = -6;
    shipGroup.add(nozzle);

    // Огонь двигателя
    var flameGeo = new THREE.ConeGeometry(1.8, 8, 12);
    var flameMat = new THREE.MeshBasicMaterial({ color: 0xffb84d, transparent: true, opacity: 0.9 });
    flameMesh = new THREE.Mesh(flameGeo, flameMat);
    flameMesh.rotation.z = Math.PI / 2;
    flameMesh.position.x = -11;
    flameMesh.visible = false;
    shipGroup.add(flameMesh);

    // 3D-стрелка направления планируемого импульса
    thrustArrow = new THREE.ArrowHelper(new THREE.Vector3(1, 0, 0), new THREE.Vector3(0, 0, 0), 18, 0xffb84d, 4, 3);
    shipGroup.add(thrustArrow);
  }

  function generateHazards3D() {
    while (hazardsGroup.children.length > 0) hazardsGroup.remove(hazardsGroup.children[0]);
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
  // ============================================================
  //  ГЕНЕРАЦИЯ АСТЕРОИДОВ И МУСОРА (3D)
  // ============================================================
  function generateHazards3D() {
    while (hazardsGroup.children.length > 0) {
      hazardsGroup.remove(hazardsGroup.children[0]);
    }
    state.hazards = [];

    var astMat = new THREE.MeshStandardMaterial({
      color: 0x7c6f64,
      roughness: 0.85,
      flatShading: true
    });
    var debMat = new THREE.MeshStandardMaterial({
      color: 0xff4d4d,
      metalness: 0.6,
      roughness: 0.3
    });

    function spawnItem(isAsteroid) {
      var pos = new THREE.Vector3(
        (Math.random() - 0.5) * 380,
        (Math.random() - 0.5) * 260,
        (Math.random() - 0.5) * 260
      );

      // Не спавним препятствия слишком близко к кораблю и станции
      if (pos.distanceTo(state.shipPos) < 55 || pos.distanceTo(state.stationPos) < 55) {
        return;
      }

      var r = isAsteroid ? (8 + Math.random() * 8) : (3 + Math.random() * 2.5);
      var geo = isAsteroid
        ? new THREE.DodecahedronGeometry(r, 1)
        : new THREE.OctahedronGeometry(r, 0);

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

    for (var a = 0; a < mission.asteroids; a++) spawnItem(true);
    for (var d = 0; d < mission.debris; d++) spawnItem(false);
  }

  // ============================================================
  //  РАСЧЁТ ВЕКТОРА И ПРОГНОЗ ТРАЕКТОРИИ
  // ============================================================
  function getPlannedDeltaV() {
    var thrust = parseFloat(sThrust.value) || 0;
    var yaw = (parseFloat(sYaw.value) || 0) * Math.PI / 180;
    var pitch = (parseFloat(sPitch.value) || 0) * Math.PI / 180;

    // Сферические координаты в 3D-вектор импульса
    var vx = thrust * Math.cos(pitch) * Math.cos(yaw);
    var vy = thrust * Math.sin(pitch);
    var vz = thrust * Math.cos(pitch) * Math.sin(yaw);
    return new THREE.Vector3(vx, vy, vz);
  }

  function updateTrajectoryPreview() {
    if (previewLine) {
      scene.remove(previewLine);
      previewLine.geometry.dispose();
    }

    var dv = getPlannedDeltaV();
    var futureVel = state.shipVel.clone().add(dv);

    // Поворачиваем 3D-стрелку импульса (локально относительно корабля)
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

    // Строим линию прогноза на 1 этап (3 сек) и инерционный хвост (+3 сек)
    var pts = [];
    var p0 = state.shipPos.clone();
    var p1 = p0.clone().addScaledVector(futureVel, STEP_DURATION);
    var p2 = p1.clone().addScaledVector(futureVel, STEP_DURATION);
    pts.push(p0, p1, p2);

    var geom = new THREE.BufferGeometry().setFromPoints(pts);
    var mat = new THREE.LineDashedMaterial({
      color: 0xffb84d,
      dashSize: 4,
      gapSize: 3
    });
    previewLine = new THREE.Line(geom, mat);
    previewLine.computeLineDistances();
    scene.add(previewLine);
  }

  function updateTrailLine() {
    if (trailLine) {
      scene.remove(trailLine);
      trailLine.geometry.dispose();
    }
    if (state.trailPoints.length < 2) return;

    var geom = new THREE.BufferGeometry().setFromPoints(state.trailPoints);
    var mat = new THREE.LineBasicMaterial({ color: 0x4da6ff });
    trailLine = new THREE.Line(geom, mat);
    scene.add(trailLine);
  }
  // ============================================================
  //  ПОЭТАПНОЕ ВЫПОЛНЕНИЕ ХОДА
  // ============================================================
  function executeStep() {
    if (state.animating || state.finished || state.docked) return;

    var dv = getPlannedDeltaV();
    var fuelCost = dv.length() * 0.8;

    if (fuelCost > state.fuel) {
      dv.multiplyScalar(state.fuel / fuelCost);
      fuelCost = state.fuel;
    }

    state.fuel = Math.max(0, state.fuel - fuelCost);
    state.shipVel.add(dv);
    state.stepCount++;

    // Поворачиваем нос корабля по вектору скорости
    if (state.shipVel.length() > 0.2) {
      var targetPoint = state.shipPos.clone().add(state.shipVel);
      var m = new THREE.Matrix4();
      m.lookAt(targetPoint, state.shipPos, new THREE.Vector3(0, 1, 0));

      // Коррекция оси модели (+X вперед)
      var q = new THREE.Quaternion().setFromRotationMatrix(m);
      var rotY = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), -Math.PI / 2);
      shipGroup.quaternion.copy(q).multiply(rotY);
    }

    state.animating = true;
    btnStep.disabled = true;
    btnBrake.disabled = true;
    hudStatus.textContent = 'выполнение этапа...';
    hudStatus.style.color = '#4da6ff';
    if (flameMesh) flameMesh.visible = dv.length() > 0.1;

    var startTime = performance.now();
    var startPos = state.shipPos.clone();
    var hazardStartPositions = state.hazards.map(function (h) {
      return h.mesh.position.clone();
    });

    function animateStep(now) {
      var elapsed = (now - startTime) / 1000;
      var alpha = Math.min(1, elapsed / ANIM_DURATION);
      var simTime = alpha * STEP_DURATION;

      // Перемещение корабля
      state.shipPos.copy(startPos).addScaledVector(state.shipVel, simTime);
      shipGroup.position.copy(state.shipPos);

      // Перемещение препятствий
      for (var i = 0; i < state.hazards.length; i++) {
        var h = state.hazards[i];
        h.mesh.position.copy(hazardStartPositions[i]).addScaledVector(h.vel, simTime);
        h.mesh.rotation.x += 0.02;
        h.mesh.rotation.y += 0.03;
      }

      // Проверка столкновений в реальном времени внутри этапа
      if (checkCollisionsAndDocking(alpha === 1)) {
        state.animating = false;
        if (flameMesh) flameMesh.visible = false;
        return;
      }

      updateCameraTarget();
      updateHud();

      if (alpha < 1) {
        requestAnimationFrame(animateStep);
      } else {
        // Этап успешно завершен
        state.animating = false;
        if (flameMesh) flameMesh.visible = false;
        state.trailPoints.push(state.shipPos.clone());
        updateTrailLine();

        btnStep.disabled = false;
        btnBrake.disabled = false;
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

    // 1. Проверка препятствий
    for (var i = 0; i < state.hazards.length; i++) {
      var h = state.hazards[i];
      if (state.shipPos.distanceTo(h.mesh.position) < h.r + 3.5) {
        finishMission(false, h.isAsteroid ? 'Столкновение с 3D-астероидом!' : 'Удар о космический мусор!');
        return true;
      }
    }

    // 2. Успешная стыковка
    if (dist <= mission.dockR && spd <= mission.maxSpeed) {
      state.docked = true;
      finishMission(true, 'Идеальная 3D-стыковка! Скорость касания ' + spd.toFixed(1) + ' м/с.');
      return true;
    }

    // 3. Слишком быстрый пролёт сквозь станцию
    if (dist < 12 && spd > mission.maxSpeed) {
      finishMission(false, 'Слишком высокая скорость (' + spd.toFixed(1) + ' м/с) при сближении!');
      return true;
    }

    // 4. Улёт далеко в космос
    if (dist > 550) {
      finishMission(false, 'Корабль ушёл за пределы орбитального сектора.');
      return true;
    }

    // 5. Проверка топлива в конце этапа
    if (isEndOfStep && state.fuel <= 0.1 && spd < 0.5 && dist > mission.dockR) {
      finishMission(false, 'Топливо исчерпано, корабль дрейфует вдали от станции.');
      return true;
    }

    return false;
  }

  function finishMission(ok, reason) {
    state.finished = true;
    btnStep.disabled = true;
    btnBrake.disabled = true;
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
  //  КАМЕРА, HUD И СБРОС
  // ============================================================
  function updateCameraTarget() {
    if (state.camMode === 'ship') {
      controls.target.lerp(state.shipPos, 0.2);
    } else {
      controls.target.lerp(state.stationPos, 0.2);
    }
  }

  function updateHud() {
    var dist = state.shipPos.distanceTo(state.stationPos);
    var spd = state.shipVel.length();
    hudStep.textContent = state.stepCount;
    hudDist.textContent = dist.toFixed(1);
    hudSpeed.textContent = spd.toFixed(1);
    hudDy.textContent = (state.shipPos.y - state.stationPos.y).toFixed(1);
    hudDz.textContent = (state.shipPos.z - state.stationPos.z).toFixed(1);

    fuelNum.textContent = state.fuel.toFixed(1) + ' / ' + mission.fuel;
    fuelFill.style.width = ((state.fuel / mission.fuel) * 100).toFixed(1) + '%';
  }

  function syncSliders() {
    vThrust.textContent = sThrust.value + ' м/с';
    vYaw.textContent = sYaw.value + '°';
    vPitch.textContent = sPitch.value + '°';
    if (!state.animating && !state.finished) {
      updateTrajectoryPreview();
    }
  }

  function resetGame() {
    state.stepCount = 0;
    state.animating = false;
    state.finished = false;
    state.docked = false;
    state.fuel = mission.fuel;
    state.minDist = Infinity;

    state.shipPos.set(mission.start.x, mission.start.y, mission.start.z);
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

    // Наводим камеру позади корабля с видом на станцию
    controls.target.copy(state.shipPos);
    camera.position.set(state.shipPos.x - 55, state.shipPos.y + 30, state.shipPos.z + 55);
    controls.update();

    btnStep.disabled = false;
    btnBrake.disabled = false;
    msgEl.className = 'msg';
    overlayEl.classList.remove('show');
    hudStatus.textContent = 'планирование';
    hudStatus.style.color = '';
    document.getElementById('mission-name').textContent = mission.name;

    updateHud();
  }

  // ============================================================
  //  ИНТЕРФЕЙС И СОБЫТИЯ
  // ============================================================
  function renderChips() {
    function makeGroup(elId, list, current, onSelect) {
      var wrap = document.getElementById(elId);
      wrap.innerHTML = '';
      list.forEach(function (item) {
        var b = document.createElement('button');
        b.className = 'chip' + (item.id === current.id ? ' active' : '');
        b.textContent = item.name;
        b.onclick = function () { onSelect(item); };
        wrap.appendChild(b);
      });
    }

    makeGroup('mission-chips', MISSIONS, mission, function (m) {
      mission = m;
      renderChips();
      resetGame();
    });
    makeGroup('station-chips', STATIONS, stationCfg, function (s) {
      stationCfg = s;
      renderChips();
      buildStationModel();
    });
    makeGroup('ship-chips', SHIPS, shipCfg, function (sh) {
      shipCfg = sh;
      renderChips();
      buildShipModel();
      updateTrajectoryPreview();
    });
  }

  sThrust.addEventListener('input', syncSliders);
  sYaw.addEventListener('input', syncSliders);
  sPitch.addEventListener('input', syncSliders);

  btnStep.addEventListener('click', executeStep);
  btnBrake.addEventListener('click', function () {
    // Автоматический расчёт тормозного импульса против текущей скорости
    var spd = state.shipVel.length();
    if (spd < 0.5) {
      sThrust.value = 0;
    } else {
      var rev = state.shipVel.clone().negate();
      var mag = Math.min(15, Math.round(rev.length()));
      var yaw = Math.atan2(rev.z, rev.x) * 180 / Math.PI;
      var pitch = Math.asin(rev.y / rev.length()) * 180 / Math.PI;
      sThrust.value = mag;
      sYaw.value = Math.round(yaw / 5) * 5;
      sPitch.value = Math.round(pitch / 5) * 5;
    }
    syncSliders();
  });

  btnReset.addEventListener('click', resetGame);
  document.getElementById('res-retry').addEventListener('click', resetGame);
  document.getElementById('res-close').addEventListener('click', function () {
    overlayEl.classList.remove('show');
  });

  btnCam.addEventListener('click', function () {
    state.camMode = state.camMode === 'ship' ? 'station' : 'ship';
    btnCam.textContent = state.camMode === 'ship' ? '🎥 Вид: Корабль' : '🎥 Вид: Станция';
    updateCameraTarget();
  });

  window.addEventListener('resize', function () {
    if (!container.clientWidth || !container.clientHeight) return;
    camera.aspect = container.clientWidth / container.clientHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(container.clientWidth, container.clientHeight);
  });

  // Главный цикл рендера 3D
  function renderLoop() {
    requestAnimationFrame(renderLoop);
    stationGroup.rotation.x += 0.003; // Медленное вращение станции
    controls.update();
    renderer.render(scene, camera);
  }

  renderChips();
  resetGame();
  renderLoop();
})();
