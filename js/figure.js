// Персонаж-фигурка: маленький человечек, которого, как фишку настольной
// игры, переставляют по боксам. Собирается кодом из простых фигур - в том
// же low-poly стиле, что мебель комнаты, - и одевается по «образу»: что
// надето в каждом слоте.
//
// Этот файл нужен и редактору персонажа (avatar_pages), и виджету
// мини-игры: бот раздаёт папку avatar_pages, и страница комнаты
// (room_pages/view.html) рисует из него фигурку игрока на поле и в комнате.
//
// Договорённость: одна клетка комнаты = 1 единица. Фигурка стоит прямо на
// полу: подошвы в y = 0, между ступнями - точка (0, 0, 0). Смотрит на +z.
// Рост без головного убора - около 1.9.
//
// Слоты и предметы описаны в catalog.json. У предмета одежды есть style -
// какой функцией он строится, и color (и иногда accent) - в какой цвет
// покрашен. Новый цвет того же фасона - просто строка в каталоге, новый
// фасон - функция ниже в STYLES.

import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

// Размеры фигурки - от пола
export const FIGURE = {
  height: 1.92,       // до макушки, без головного убора
  headY: 1.45,        // центр головы
  headR: 0.4,         // радиус головы
};
// Детали тела ниже размечены от высоты SOLE - там подошвы. Собранное тело
// опускается на SOLE целиком, и фигурка встаёт на пол
const SOLE = 0.13;
const HEAD_Y = FIGURE.headY + SOLE;
const R = FIGURE.headR;
const HEAD_SQUASH = 0.94;   // голова чуть приплюснута сверху

// Головные уборы, под которыми не видно макушки: причёска под ними
// строится без того, что торчит вверх (шипы, ирокез), а пучок и хвостик
// собраны ниже, на затылке. Синяя бандана (kerchief) - платок на всю
// макушку, шляпка-бомба (bomb) - купол на макушке, уши под ней открыты
const COVERING = new Set(['beanie', 'cowboy', 'tophat', 'beret', 'witch', 'panda_hood', 'kerchief', 'cat_hat', 'bomb']);
// Высокие уборы: нимб над ними парит выше (над бомбой - над фитилём)
const TALL_HATS = new Set(['tophat', 'cowboy', 'crown', 'witch', 'cat_hat', 'bomb']);
// Украшения на макушке: под ними нет прядей, торчащих вверх (шипы, ирокез),
// пучок - на затылке, а пышные причёски под ними примяты сверху (HAIR_FIT).
// Красная бандана (bandana) - лента с узлом спереди на макушке
const CROWNING = new Set(['crown', 'tiara', 'bow', 'bandana']);
// Ушки, которые растут из макушки (кошачьи, заячьи). Эльфийские - сбоку,
// на месте обычных ушей
const TOP_EARS = new Set(['cat', 'rabbit']);
// Под какими уборами и украшениями (style) ушки прячутся - там, где они
// прошли бы сквозь убор. Ушки из макушки не видны под шапкой (COVERING), а
// корона и тиара обхватывают голову как раз там, где они растут. Заячьи
// ушки длинные - их корни ещё и там, где рожки. Эльфийские ушки торчат
// вбок из-под полей шляп, но шапка, капюшон и наушники закрывают уши - тогда
// видны обычные уши. С бантом и наушниками ушки из макушки уживаются: бант
// съезжает назад, за них, а дужка наушников - вперёд (buildHeadwear); над
// заячьими ушками нимб парит выше (buildHeadExtra)
const EARS_HIDDEN = {
  cat: new Set([...COVERING, 'crown', 'tiara']),
  rabbit: new Set([...COVERING, 'crown', 'tiara', 'horns']),
  elf: new Set(['beanie', 'headphones', 'panda_hood']),
};
// На сколько наклонена вперёд дужка наушников, когда на макушке ушки
const EARS_BAND_TILT = 0.38;
// Пышные причёски, к которым подстраивается то, что на голове: lift -
// насколько выше сидят корона, тиара и бант, wide - во сколько раз шире
// наушники, halo - насколько выше парит нимб (если причёску не спрятала
// шапка), flower - где цветок за ухом [x, y, z]. Ушки поднимаются над
// пышной причёской сами - см. earLift
const HAIR_FIT = {
  bob: { wide: 1.1, flower: [0.37, 0.3, 0.25] },
  spiky: { halo: 0.2 },
  bun: { halo: 0.1 },
  topbun: { halo: 0.1 },
  mushroom: { wide: 1.12, flower: [0.39, 0.28, 0.25] },
  sweep: { wide: 1.1, flower: [0.38, 0.28, 0.24] },
  flipbob: { wide: 1.1, flower: [0.37, 0.3, 0.25] },
  afropuff: { halo: 0.14 },
  coils: { lift: { crown: 0.08, tiara: 0.1, bow: 0.05 }, wide: 1.25, flower: [0.41, 0.26, 0.26] },
  mane: { lift: { crown: 0.15, tiara: 0.2, bow: 0.1 }, wide: 1.45, halo: 0.15, flower: [0.47, 0.3, 0.28] },
  headband: { lift: { crown: 0.14, tiara: 0.18, bow: 0.09 }, wide: 1.36, halo: 0.12, flower: [0.44, 0.28, 0.27] },
  afro: { lift: { crown: 0.19, tiara: 0.25, bow: 0.15 }, wide: 1.6, halo: 0.3, flower: [0.52, 0.32, 0.3] },
  wavy: { wide: 1.12, flower: [0.38, 0.28, 0.25] },
  wavybangs: { wide: 1.12, flower: [0.38, 0.28, 0.25] },
  straight: { wide: 1.06, flower: [0.37, 0.28, 0.25] },
  emo: { wide: 1.06, flower: [0.37, 0.28, 0.25] },
  halfup: { wide: 1.05, halo: 0.12 },
  curltop: { lift: { crown: 0.06, tiara: 0.08, bow: 0.05 }, flower: [0.36, 0.3, 0.2] },
  topknot: { halo: 0.12 },
};
// Шляпка с ушками: середина толщины полей - на высоте y, тулья - купол
// радиусом crown и высотой height, поля толщиной thick - до wide, по краю -
// подвёрнутый валик радиусом rim; с droopFrom поля к краю мягко опускаются
// на droop. Волосы под полями прижаты чуть ниже валика (HAT_TUCK.cat_hat)
const CAT_HAT = { y: 0.19, crown: 0.365, height: 0.31, wide: 0.68, thick: 0.032, rim: 0.027, droopFrom: 0.46, droop: 0.065 };
// Шляпка-бомба: купол-полушар радиусом radius, чуть вытянутый вверх
// (squash), край - на высоте y: выше ушей, эльфийские ушки торчат из-под
// него. Волосы над краем прижаты под купол (HAT_TUCK.bomb)
const BOMB = { y: 0.1, radius: R * 1.1, squash: 1.06 };

// Как головной убор прячет волосы, чтобы они не проходили сквозь него.
// brim - шляпа с полями: всё, что выше низа полей, прижимается под поля;
// droop - поля к краю опускаются: [откуда (расстояние от оси), докуда,
// на сколько], волосы там прижаты ниже (brimDrop).
// dome - шапка: волосы выше from не выходят из купола [центр по y, радиус,
// сплющенность по y]. hood - капюшон: всё, что под ним (выше его края,
// hoodEdge), прижато внутрь HOOD.inner, а ниже края волосы видны как есть;
// kerchief - платок (синяя бандана), так же, но по KERCHIEF. band - лента
// красной банданы: где она лежит на волосах, они прижаты под неё. Как высоко
// она лежит, зависит от причёски - правило для причёски считает bandFit
const HAT_TUCK = {
  cowboy: { brim: 0.178 },
  tophat: { brim: 0.238 },
  witch: { brim: 0.22 },
  beanie: { dome: [0.02, R * 1.1, 0.95], from: -0.03 },
  panda_hood: { hood: true },
  kerchief: { kerchief: true },
  bandana: { band: true },
  cat_hat: { brim: CAT_HAT.y - CAT_HAT.thick / 2 - 0.004, droop: [CAT_HAT.droopFrom, CAT_HAT.wide, CAT_HAT.droop + CAT_HAT.rim] },
  bomb: { dome: [BOMB.y, BOMB.radius - 0.014, BOMB.squash], from: BOMB.y - 0.025 },
};
// Насколько поля шляпы опустились на расстоянии r от оси (droop)
function brimDrop(droop, r) {
  if (!droop) return 0;
  const [from, to, depth] = droop;
  return depth * Math.min(1, Math.max(0, (r - from) / (to - from))) ** 2;
}
// Капюшон пижамы - эллипсоид вокруг головы (центр, полуоси снаружи и
// изнутри, где под ним прижаты волосы). Спереди вырез для лица: его край -
// hoodEdge (ниже, в «наряды»)
const HOOD = { center: [0, 0.015, -0.012], outer: [0.488, 0.462, 0.478], inner: [0.45, 0.43, 0.44] };

// ------------------------------------------------------------------ каталог и образ

export class Wardrobe {
  constructor(catalog) {
    this.catalog = catalog;
    this.slots = catalog.slots;
    this.items = catalog.items;
    this.byId = new Map(this.items.map((item) => [item.id, item]));
    this.byCode = new Map(this.items.map((item) => [item.code, item]));
    this.slotById = new Map(this.slots.map((slot) => [slot.id, slot]));
  }

  inSlot(slotId) {
    return this.items.filter((item) => item.slot === slotId);
  }

  // Образ по умолчанию - catalog.defaultLook. Слот, которого там нет:
  // необязательный - пустой, обязательный - первая стартовая вещь
  defaultLook() {
    const look = {};
    const chosen = new Map();
    for (const id of this.catalog.defaultLook || []) {
      const item = this.byId.get(id);
      if (item) chosen.set(item.slot, item.id);
    }
    for (const slot of this.slots) {
      const item = this.items.find((x) => x.slot === slot.id && x.starter);
      look[slot.id] = chosen.get(slot.id) || (item && !(this.catalog.defaultLook && slot.optional) ? item.id : null);
    }
    return look;
  }

  // Номера из кода образа -> {слот: id}. Чего нет - по умолчанию
  lookFromCodes(codes) {
    const look = this.defaultLook();
    const optionalEmpty = new Set(this.slots.filter((slot) => slot.optional).map((slot) => slot.id));
    for (const code of codes || []) {
      const item = this.byCode.get(code);
      if (!item) continue;
      look[item.slot] = item.id;
      optionalEmpty.delete(item.slot);
    }
    // Необязательный слот, которого нет в коде, - пустой (сняли шляпу)
    if (codes) for (const slot of optionalEmpty) look[slot] = null;
    return look;
  }

  lookCodes(look) {
    return Object.values(look).filter(Boolean).map((id) => this.byId.get(id)).filter(Boolean).map((item) => item.code);
  }

  // {слот: предмет} - для постройки
  resolve(look) {
    const resolved = {};
    for (const slot of this.slots) {
      const id = look[slot.id];
      resolved[slot.id] = id ? this.byId.get(id) || null : null;
    }
    return resolved;
  }
}

// ------------------------------------------------------------------ материалы и формы

const materials = new Map();
// frontShadow - тень отбрасывают только лицевые грани (см. sculptHair)
function mat(color, { rough = 0.72, metal = 0.02, emissive = 0x000000, glow = 0, flat = false, frontShadow = false } = {}) {
  const key = [new THREE.Color(color).getHexString(), rough, metal, emissive, glow, flat, frontShadow].join('|');
  if (!materials.has(key)) {
    const material = new THREE.MeshStandardMaterial({
      color, roughness: rough, metalness: metal, emissive, emissiveIntensity: glow, flatShading: flat,
    });
    if (frontShadow) material.shadowSide = THREE.FrontSide;
    materials.set(key, material);
  }
  return materials.get(key);
}

function shade(color, k) {
  const c = new THREE.Color(color);
  if (k < 1) c.multiplyScalar(k);
  else c.lerp(new THREE.Color(0xffffff), k - 1);
  return c;
}

const geometries = new Map();
function cached(key, make) {
  if (!geometries.has(key)) geometries.set(key, make());
  return geometries.get(key);
}

function roundedBox(w, h, d, r) {
  const radius = Math.max(0, Math.min(r, w / 2 - 0.002, h / 2 - 0.002, d / 2 - 0.002));
  return cached(`rb|${w}|${h}|${d}|${radius.toFixed(3)}`,
    () => (radius > 0.006 ? new RoundedBoxGeometry(w, h, d, 2, radius) : new THREE.BoxGeometry(w, h, d)));
}

function place(g, geometry, material, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(geometry, material);
  m.position.set(x, y, z);
  m.castShadow = true;
  m.receiveShadow = true;
  g.add(m);
  return m;
}

const box = (g, w, h, d, material, x, y, z, r = 0.04) => place(g, roundedBox(w, h, d, r), material, x, y, z);
const sphere = (g, radius, material, x, y, z, detail = 16) =>
  place(g, cached(`s|${radius}|${detail}`, () => new THREE.SphereGeometry(radius, detail * 2, detail)), material, x, y, z);
const cylinder = (g, top, bottom, h, material, x, y, z, segments = 24) =>
  place(g, cached(`c|${top}|${bottom}|${h}|${segments}`, () => new THREE.CylinderGeometry(top, bottom, h, segments)), material, x, y, z);
const cone = (g, radius, h, material, x, y, z, segments = 12) =>
  place(g, cached(`k|${radius}|${h}|${segments}`, () => new THREE.ConeGeometry(radius, h, segments)), material, x, y, z);
const capsule = (g, radius, length, material, x, y, z) =>
  place(g, cached(`p|${radius}|${length}`, () => new THREE.CapsuleGeometry(radius, length, 6, 14)), material, x, y, z);
const torus = (g, radius, tube, material, x, y, z, arc = Math.PI * 2) =>
  place(g, cached(`t|${radius}|${tube}|${arc}`, () => new THREE.TorusGeometry(radius, tube, 10, 36, arc)), material, x, y, z);

// Часть сферы головы: шапочка волос, купол шапки. thetaLength - как низко спускается
function dome(g, radius, thetaLength, material, y = 0) {
  const geometry = cached(`d|${radius}|${thetaLength}`,
    () => new THREE.SphereGeometry(radius, 36, 18, 0, Math.PI * 2, 0, thetaLength));
  return place(g, geometry, material, 0, y, 0);
}

// Сужающаяся трубка вдоль плавной кривой через точки: прядь волос, хвост,
// рог. r0 - толщина у основания, r1 - на конце. colors - [у основания,
// на конце]: цвет плавно перетекает (материал - vertexMat); или функция
// t → THREE.Color (t от 0 у основания до 1 на конце): полоски хвоста
function taperedTube(points, r0, r1, { segments = 18, radial = 12, colors = null, ease = 1 } = {}) {
  const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)));
  const frames = curve.computeFrenetFrames(segments, false);
  const pos = [], nor = [], uv = [], col = [], idx = [];
  const c0 = Array.isArray(colors) && new THREE.Color(colors[0]), c1 = Array.isArray(colors) && new THREE.Color(colors[1]);
  const n = new THREE.Vector3();
  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    const p = curve.getPointAt(t);
    const r = r1 + (r0 - r1) * Math.pow(1 - t, ease);
    const c = !colors ? null : c0 ? c0.clone().lerp(c1, t) : colors(t);
    for (let j = 0; j <= radial; j++) {
      const v = (j / radial) * Math.PI * 2;
      n.set(0, 0, 0).addScaledVector(frames.normals[i], -Math.cos(v)).addScaledVector(frames.binormals[i], Math.sin(v)).normalize();
      pos.push(p.x + r * n.x, p.y + r * n.y, p.z + r * n.z);
      nor.push(n.x, n.y, n.z);
      uv.push(j / radial, t);
      if (c) col.push(c.r, c.g, c.b);
    }
  }
  for (let i = 0; i < segments; i++) {
    for (let j = 0; j < radial; j++) {
      const a = i * (radial + 1) + j, b = a + radial + 1;
      idx.push(a, b, a + 1, b, b + 1, a + 1);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setIndex(idx);
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  if (colors) geometry.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  return geometry;
}

// Материал, который берёт цвет из самой формы (taperedTube с colors, перепонка крыла)
function vertexMat(rough = 0.6, doubleSide = false) {
  const key = `vertex|${rough}|${doubleSide}`;
  if (!materials.has(key)) {
    materials.set(key, new THREE.MeshStandardMaterial({
      vertexColors: true, roughness: rough, metalness: 0.02, side: doubleSide ? THREE.DoubleSide : THREE.FrontSide,
    }));
  }
  return materials.get(key);
}

// Прядь, хвост: трубка по точкам, форма запоминается по ключу
function strand(g, key, points, r0, r1, material, options = {}) {
  return place(g, cached(`strand|${key}`, () => taperedTube(points, r0, r1, options)), material);
}

// Палочка от точки a до точки b (на плоскости xy): кость крыла
function limb(g, a, b, radius, material) {
  const dx = b[0] - a[0], dy = b[1] - a[1];
  const length = Math.hypot(dx, dy);
  const m = cylinder(g, radius * 0.75, radius, length, material, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, 0, 8);
  m.rotation.z = Math.atan2(dy, dx) - Math.PI / 2;
  return m;
}

// Палочка между двумя точками в пространстве: лямка маски, шнурок
function stick(g, a, b, radius, material, segments = 8) {
  const from = new THREE.Vector3(...a), to = new THREE.Vector3(...b);
  const direction = to.clone().sub(from);
  const m = cylinder(g, radius, radius, direction.length(), material, ...from.clone().add(to).multiplyScalar(0.5).toArray(), segments);
  m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), direction.normalize());
  return m;
}

// Ткань с рисунком: картинка на холсте, натянутая на детали одежды.
// decal - картинка с прозрачными местами (нашивка, принт, маска)
const patterns = new Map();
function pattern(key, width, height, draw, rough = 0.9, decal = false) {
  if (!patterns.has(key)) {
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    draw(canvas.getContext('2d'), width, height);
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = 4;
    patterns.set(key, new THREE.MeshStandardMaterial({
      map: texture, roughness: rough, metalness: 0.02,
      ...(decal ? { transparent: true, alphaTest: 0.4, side: THREE.DoubleSide } : {}),
    }));
  }
  return patterns.get(key);
}

// Материал, видный с обеих сторон: открытые снизу юбки и оборки
function twoSided(color, rough = 0.85) {
  const key = `two|${new THREE.Color(color).getHexString()}|${rough}`;
  if (!materials.has(key)) {
    materials.set(key, new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: 0.02, side: THREE.DoubleSide }));
  }
  return materials.get(key);
}

// Светящаяся деталь: неоновые швы, камень тиары
const glow = (color, k = 1.4) => mat(color, { emissive: new THREE.Color(color).getHex(), glow: k, rough: 0.4 });

const hex = (color, k = 1) => `#${shade(color, k).getHexString()}`;

// Облачко: несколько кружков, слитых в одно, с тёмным контуром
function drawCloud(ctx, x, y, size, fill, line) {
  const puffs = [[-0.9, 0.2, 0.55], [-0.35, -0.25, 0.75], [0.35, -0.15, 0.7], [0.9, 0.2, 0.55], [0, 0.25, 0.65]];
  ctx.fillStyle = line;
  for (const [dx, dy, r] of puffs) {
    ctx.beginPath(); ctx.arc(x + dx * size, y + dy * size, r * size + 2.5, 0, Math.PI * 2); ctx.fill();
  }
  ctx.fillStyle = fill;
  for (const [dx, dy, r] of puffs) {
    ctx.beginPath(); ctx.arc(x + dx * size, y + dy * size, r * size, 0, Math.PI * 2); ctx.fill();
  }
}

// Звёздочка-искорка о четырёх лучах
function drawSparkle(ctx, x, y, r, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(x, y - r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.quadraticCurveTo(x, y, x, y + r);
  ctx.quadraticCurveTo(x, y, x - r, y);
  ctx.quadraticCurveTo(x, y, x, y - r);
  ctx.fill();
}

// Ткань худи-облачка: оранжевая, в светлых облаках
function cloudCloth(color) {
  return pattern(`cloud|${color}`, 256, 256, (ctx, w, h) => {
    ctx.fillStyle = color;
    ctx.fillRect(0, 0, w, h);
    const clouds = [[40, 50, 16], [150, 30, 13], [220, 110, 15], [90, 130, 18], [30, 200, 13], [170, 205, 17], [250, 240, 12], [120, 250, 11]];
    for (const [x, y, size] of clouds) {
      for (const ox of [-w, 0, w]) drawCloud(ctx, x + ox, y, size, hex(color, 1.3), hex(color, 0.84));
    }
  });
}

// Звёздные штаны: тёмно-синие, к низу - в рыжих облаках и искорках
function starCloth(color, accent) {
  return pattern(`stars|${color}|${accent}`, 128, 256, (ctx, w, h) => {
    const gradient = ctx.createLinearGradient(0, 0, 0, h);
    gradient.addColorStop(0, color);
    gradient.addColorStop(0.5, hex(color, 1.12));
    gradient.addColorStop(0.82, '#a9849a');
    gradient.addColorStop(1, '#efa47c');
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, w, h);
    for (const [x, y, size] of [[20, 200, 10], [96, 186, 12], [60, 238, 13], [120, 240, 9], [0, 236, 9]]) {
      drawCloud(ctx, x, y, size, 'rgba(250, 178, 140, 0.92)', 'rgba(214, 120, 96, 0.8)');
    }
    for (const [x, y, r] of [[24, 40, 7], [90, 70, 9], [50, 118, 6], [104, 140, 8], [16, 160, 5], [70, 30, 4], [112, 20, 5], [40, 80, 3]]) {
      drawSparkle(ctx, x, y, r, accent);
    }
  });
}

// Вязаное полотно: резинка - продольные полоски, по ним - петельки
function knitCloth(color) {
  return pattern(`knit|${color}`, 64, 64, (ctx, w, h) => {
    ctx.fillStyle = color;
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = hex(color, 0.84);
    for (let x = 0; x < w; x += 8) ctx.fillRect(x, 0, 3, h);
    ctx.strokeStyle = hex(color, 1.1);
    ctx.lineWidth = 1.5;
    for (let x = 4; x < w; x += 8) {
      for (let y = 0; y < h; y += 6) {
        ctx.beginPath(); ctx.moveTo(x - 2, y); ctx.lineTo(x, y + 3); ctx.lineTo(x + 2, y); ctx.stroke();
      }
    }
  }, 0.97);
}

// Вязка косами: по полотну - жгуты-«косички» и между ними резинка
function cableCloth(color) {
  return pattern(`cable|${color}`, 96, 96, (ctx, w, h) => {
    ctx.fillStyle = color;
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = hex(color, 0.82);
    for (const x of [0, 30, 62]) ctx.fillRect(x, 0, 4, h);
    ctx.strokeStyle = hex(color, 1.16);
    ctx.lineWidth = 4;
    for (const cx of [17, 47, 79]) {
      for (let y = -8; y < h + 8; y += 16) {
        ctx.beginPath(); ctx.moveTo(cx - 6, y); ctx.bezierCurveTo(cx - 6, y + 8, cx + 6, y + 8, cx + 6, y + 16); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(cx + 6, y); ctx.bezierCurveTo(cx + 6, y + 6, cx + 1, y + 7, cx, y + 8); ctx.stroke();
      }
    }
  }, 0.97);
}

// Шотландка: по красному полю тёмные полосы в обе стороны и тонкие светлые
// нити. Три клетки в ширину - на юбку хватает без повтора
function tartanCloth(color, accent) {
  return pattern(`tartan|${color}|${accent}`, 384, 128, (ctx, w, h) => {
    ctx.fillStyle = color;
    ctx.fillRect(0, 0, w, h);
    ctx.globalAlpha = 0.55;
    ctx.fillStyle = accent;
    for (let x = 0; x < w; x += 128) ctx.fillRect(x + 40, 0, 48, h);
    for (let y = 0; y < h; y += 128) ctx.fillRect(0, y + 40, w, 48);
    ctx.globalAlpha = 0.35;
    for (let x = 0; x < w; x += 128) ctx.fillRect(x + 8, 0, 12, h);
    ctx.fillRect(0, 8, w, 12);
    ctx.globalAlpha = 0.8;
    ctx.fillStyle = '#f2d36b';
    for (let x = 0; x < w; x += 128) ctx.fillRect(x + 104, 0, 3, h);
    ctx.fillRect(0, 104, w, 3);
    ctx.globalAlpha = 1;
  }, 0.9);
}

// Батик «паранг»: по тёмному полю косые полосы из золотых волн-завитков,
// между ними - ряды точек
function batikCloth(color, accent) {
  return pattern(`batik|${color}|${accent}`, 256, 256, (ctx, w, h) => {
    ctx.fillStyle = color;
    ctx.fillRect(0, 0, w, h);
    ctx.save();
    ctx.translate(w / 2, h / 2);
    ctx.rotate(-Math.PI / 4);
    ctx.lineCap = 'round';
    const band = 46;
    for (let row = -6; row <= 6; row++) {
      const y = row * band;
      ctx.strokeStyle = accent;
      ctx.lineWidth = 4;
      for (let x = -260; x < 260; x += 30) {
        // Завиток-«S»: волна с закрученными концами
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.bezierCurveTo(x + 8, y - 16, x + 22, y - 16, x + 15, y - 4);
        ctx.bezierCurveTo(x + 10, y + 4, x + 20, y + 14, x + 30, y);
        ctx.stroke();
      }
      ctx.strokeStyle = hex(accent, 0.7);
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(-260, y + 12); ctx.lineTo(260, y + 12); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-260, y - 20); ctx.lineTo(260, y - 20); ctx.stroke();
      ctx.fillStyle = accent;
      for (let x = -260; x < 260; x += 12) {
        ctx.beginPath(); ctx.arc(x, y + 24, 2, 0, Math.PI * 2); ctx.fill();
      }
    }
    ctx.restore();
  }, 0.75);
}

// Плюш (боа): мелкие завитки чуть светлее и темнее основы
function furCloth(color) {
  return pattern(`fur|${color}`, 128, 128, (ctx, w, h) => {
    ctx.fillStyle = color;
    ctx.fillRect(0, 0, w, h);
    ctx.lineWidth = 2.5;
    ctx.lineCap = 'round';
    for (let i = 0; i < 260; i++) {
      const x = (i * 37) % w, y = (i * 59 + (i % 5) * 7) % h;
      ctx.strokeStyle = i % 3 ? hex(color, 0.86) : hex(color, 1.12);
      ctx.beginPath(); ctx.arc(x, y, 3.5, (i % 4) * 1.4, (i % 4) * 1.4 + 3.6); ctx.stroke();
    }
  }, 1);
}

// Корсет спереди: шов посередине, люверсы в два ряда и шнуровка крест-накрест
function lacingCloth(color, accent) {
  return pattern(`lacing|${color}|${accent}`, 128, 128, (ctx, w, h) => {
    ctx.fillStyle = color;
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = hex(color, 0.7);
    for (const x of [22, 106]) ctx.fillRect(x, 0, 3, h);
    ctx.fillRect(62, 0, 4, h);
    ctx.strokeStyle = accent;
    ctx.lineWidth = 3;
    const rows = 7;
    for (let i = 0; i < rows; i++) {
      const y = 8 + i * ((h - 16) / (rows - 1));
      if (i < rows - 1) {
        const next = 8 + (i + 1) * ((h - 16) / (rows - 1));
        ctx.beginPath(); ctx.moveTo(50, y); ctx.lineTo(78, next); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(78, y); ctx.lineTo(50, next); ctx.stroke();
      }
      for (const x of [50, 78]) {
        ctx.fillStyle = hex(accent, 0.8);
        ctx.beginPath(); ctx.arc(x, y, 4, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = color;
        ctx.beginPath(); ctx.arc(x, y, 1.8, 0, Math.PI * 2); ctx.fill();
      }
    }
  }, 0.55);
}

// Кружево: тёмная ткань в мелкой светлой сеточке и цветочках
function laceCloth(color, accent) {
  return pattern(`lace|${color}|${accent}`, 128, 128, (ctx, w, h) => {
    ctx.fillStyle = color;
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = accent;
    ctx.globalAlpha = 0.18;
    ctx.lineWidth = 1;
    for (let i = -h; i < w; i += 8) {
      ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i + h, h); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(i + h, 0); ctx.lineTo(i, h); ctx.stroke();
    }
    ctx.globalAlpha = 0.42;
    ctx.lineWidth = 1.2;
    for (let y = 8; y < h; y += 32) {
      for (let x = 8 + ((y / 32) % 2) * 16; x < w; x += 32) {
        for (let i = 0; i < 5; i++) {
          const a = (i / 5) * Math.PI * 2;
          ctx.beginPath(); ctx.arc(x + Math.cos(a) * 3, y + Math.sin(a) * 3, 2.2, 0, Math.PI * 2); ctx.stroke();
        }
      }
    }
    ctx.globalAlpha = 1;
  }, 0.8);
}

// Нашивка-буква на груди куртки: буква цвета color в тёмной обводке outline
function letterPatch(letter, color, outline) {
  return pattern(`letter|${letter}|${color}|${outline}`, 128, 128, (ctx, w, h) => {
    ctx.font = 'bold 112px Georgia, "Times New Roman", serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = outline;
    ctx.lineWidth = 16;
    ctx.strokeText(letter, w / 2, h / 2 + 6);
    ctx.fillStyle = color;
    ctx.fillText(letter, w / 2, h / 2 + 6);
  }, 0.95, true);
}

// Принт панк-топа: череп и молнии - светлым по тёмному
function skullPrint(color) {
  return pattern(`skull|${color}`, 128, 128, (ctx, w, h) => {
    ctx.fillStyle = color;
    ctx.beginPath(); ctx.arc(64, 56, 30, 0, Math.PI * 2); ctx.fill();
    ctx.fillRect(46, 70, 36, 24);
    ctx.fillStyle = '#000';
    ctx.globalCompositeOperation = 'destination-out';
    for (const x of [52, 76]) { ctx.beginPath(); ctx.arc(x, 58, 9, 0, Math.PI * 2); ctx.fill(); }
    ctx.beginPath(); ctx.moveTo(64, 68); ctx.lineTo(59, 78); ctx.lineTo(69, 78); ctx.closePath(); ctx.fill();
    for (const x of [54, 62, 70]) ctx.fillRect(x, 84, 3, 10);
    ctx.globalCompositeOperation = 'source-over';
    ctx.fillStyle = color;
    for (const s of [-1, 1]) {
      const x = 64 + s * 46;
      ctx.beginPath();
      ctx.moveTo(x + s * 4, 24); ctx.lineTo(x - s * 6, 52); ctx.lineTo(x + s * 2, 52); ctx.lineTo(x - s * 8, 84);
      ctx.lineTo(x + s * 10, 46); ctx.lineTo(x + s * 2, 46); ctx.lineTo(x + s * 10, 24);
      ctx.closePath(); ctx.fill();
    }
  }, 0.95, true);
}

// ------------------------------------------------------------------ лицо: рисуется на холсте

// Холст натянут на переднюю часть головы: по горизонтали ±FACE_PHI от
// центра, по вертикали от FACE_THETA0 до FACE_THETA0 + FACE_THETA
const FACE_PHI = 0.9;
const FACE_THETA0 = 0.28 * Math.PI;
const FACE_THETA = 0.52 * Math.PI;
const FACE_W = 512, FACE_H = 440;
const EYE_X = 92, EYE_Y = 210;
// Вещи из слота «Глаза», которые надеваются поверх: очки и повязка. Самих
// глаз под ними не видно - лицо рисуется без них (брови и румянец остаются),
// а вещь строит buildEyewear. Моргать таким незачем
const EYEWEAR = new Set(['blindfold', 'shades']);

function darker(color, k = 0.55) {
  return `#${shade(color, k).getHexString()}`;
}

function drawEye(ctx, x, y, style, color, side) {
  if (style === 'none') return;   // манекен без лица
  if (EYEWEAR.has(style)) return; // глаза под очками или повязкой не видны (buildEyewear)
  const ink = '#2a1c1a';
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  if (style === 'closed') {
    // Закрытый глаз - дужка вниз и ресничка у внешнего края
    ctx.strokeStyle = ink; ctx.lineWidth = 15;
    ctx.beginPath(); ctx.arc(x, y - 20, 40, Math.PI * 0.2, Math.PI * 0.8); ctx.stroke();
    ctx.lineWidth = 11;
    const a = side < 0 ? Math.PI * 0.8 : Math.PI * 0.2;
    const ex = x + Math.cos(a) * 40, ey = y - 20 + Math.sin(a) * 40;
    ctx.beginPath(); ctx.moveTo(ex, ey); ctx.lineTo(ex + side * 16, ey + 12); ctx.stroke();
    return;
  }
  const iris = (r, py = 0) => {
    ctx.fillStyle = ink;
    ctx.beginPath(); ctx.ellipse(x, y + py, r + 7, r * 1.12 + 7, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = color;
    ctx.beginPath(); ctx.ellipse(x, y + py, r, r * 1.12, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = ink;
    ctx.beginPath(); ctx.ellipse(x, y + py + r * 0.12, r * 0.52, r * 0.6, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.arc(x - r * 0.35, y + py - r * 0.4, r * 0.28, 0, Math.PI * 2); ctx.fill();
  };
  switch (style) {
    case 'happy':
      ctx.strokeStyle = ink; ctx.lineWidth = 16;
      ctx.beginPath(); ctx.arc(x, y + 14, 34, Math.PI * 1.1, Math.PI * 1.9); ctx.stroke();
      break;
    case 'sleepy':
      iris(38, 10);
      ctx.fillStyle = 'rgba(0,0,0,0)';
      ctx.globalCompositeOperation = 'destination-out';
      ctx.fillRect(x - 60, y - 70, 120, 66);
      ctx.globalCompositeOperation = 'source-over';
      ctx.strokeStyle = ink; ctx.lineWidth = 14;
      ctx.beginPath(); ctx.moveTo(x - 48, y - 3); ctx.lineTo(x + 48, y - 3); ctx.stroke();
      break;
    case 'big':
      iris(56, 4);
      ctx.fillStyle = '#ffffff';
      ctx.beginPath(); ctx.arc(x + 20, y + 30, 9, 0, Math.PI * 2); ctx.fill();
      break;
    case 'wink':
      if (side < 0) {
        iris(48);
      } else {
        ctx.strokeStyle = ink; ctx.lineWidth = 16;
        ctx.beginPath(); ctx.moveTo(x - 38, y + 4); ctx.lineTo(x + 34, y - 8); ctx.stroke();
      }
      break;
    case 'star': {
      ctx.fillStyle = ink;
      star(ctx, x, y, 58, 5);
      ctx.fillStyle = color;
      star(ctx, x, y + 2, 44, 5);
      ctx.fillStyle = '#ffffff';
      ctx.beginPath(); ctx.arc(x - 12, y - 10, 9, 0, Math.PI * 2); ctx.fill();
      break;
    }
    case 'anime':
    case 'sly':
      animeEye(ctx, x, y, style === 'sly', color, side);
      break;
    case 'plain':
      plainEye(ctx, x, y, color, side);
      break;
    case 'heart':
      heartEye(ctx, x, y);
      break;
    case 'crying':
      cryingEye(ctx, x, y, color, side);
      break;
    default:
      iris(48);
  }
}

// Сердечко на холсте: середина - (x, y), size - ширина
function heartPath(ctx, x, y, size) {
  ctx.beginPath();
  ctx.moveTo(x, y + size * 0.5);
  ctx.bezierCurveTo(x - size * 0.15, y + size * 0.35, x - size * 0.55, y + size * 0.1, x - size * 0.5, y - size * 0.18);
  ctx.bezierCurveTo(x - size * 0.45, y - size * 0.48, x - size * 0.08, y - size * 0.5, x, y - size * 0.25);
  ctx.bezierCurveTo(x + size * 0.08, y - size * 0.5, x + size * 0.45, y - size * 0.48, x + size * 0.5, y - size * 0.18);
  ctx.bezierCurveTo(x + size * 0.55, y + size * 0.1, x + size * 0.15, y + size * 0.35, x, y + size * 0.5);
  ctx.closePath();
}

// Глаза-сердечки: розово-красное сердечко в тёмном контуре, как у других
// глаз, с бликами. Цвет глаз не важен - влюблённые глаза всегда розовые.
// glowOnly - только само сердечко, белым: где глаза светятся (setEyesGlow)
const HEART_EYE = { size: 116, ink: 26, y: 8 };
function heartEye(ctx, x, y, glowOnly = false) {
  const { size, ink, y: dy } = HEART_EYE;
  if (glowOnly) {
    ctx.fillStyle = '#ffffff';
    heartPath(ctx, x, y + dy, size - ink);
    ctx.fill();
    return;
  }
  ctx.fillStyle = '#2a1c1a';
  heartPath(ctx, x, y + dy, size);
  ctx.fill();
  const gradient = ctx.createLinearGradient(0, y - 40, 0, y + 60);
  gradient.addColorStop(0, '#ff7aa2');
  gradient.addColorStop(1, '#e8305f');
  ctx.fillStyle = gradient;
  heartPath(ctx, x, y + dy + 1, size - ink);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath(); ctx.ellipse(x - 22, y - 10, 11, 15, -0.5, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(x + 20, y - 14, 6, 0, Math.PI * 2); ctx.fill();
}

// Плачущий глаз: круглый, полный слёз. Верхнее веко чуть опущено к виску -
// взгляд грустный; на радужке - лишние блики, снизу её заливает слеза.
// Ручейки по щекам - tears() (их видно и с закрытыми глазами). glowOnly -
// только радужка, белым (setEyesGlow)
const CRY_EYE = { r: 46, lid: 0.3 };
function cryingEye(ctx, x, y, color, side, glowOnly = false) {
  const ink = '#2a1c1a';
  const { r, lid } = CRY_EYE;
  const ry = r * 1.12;
  ctx.save();
  // Верхнее веко: срез наискось, к виску ниже
  ctx.beginPath();
  ctx.moveTo(x - side * (r + 14), y - ry - 4);
  ctx.lineTo(x + side * (r + 14), y - ry * (1 - lid) - 4);
  ctx.lineTo(x + side * (r + 14), y + ry + 14);
  ctx.lineTo(x - side * (r + 14), y + ry + 14);
  ctx.closePath();
  ctx.clip();
  if (glowOnly) {
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.ellipse(x, y, r, ry, 0, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
    return;
  }
  ctx.fillStyle = ink;
  ctx.beginPath(); ctx.ellipse(x, y, r + 7, ry + 7, 0, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.ellipse(x, y, r, ry, 0, 0, Math.PI * 2);
  ctx.save();
  ctx.clip();
  ctx.fillStyle = color;
  ctx.fillRect(x - r, y - ry, r * 2, ry * 2);
  ctx.fillStyle = ink;
  ctx.beginPath(); ctx.ellipse(x, y + r * 0.08, r * 0.5, r * 0.58, 0, 0, Math.PI * 2); ctx.fill();
  // Слеза заливает низ глаза: голубая, с волной поверху
  ctx.fillStyle = 'rgba(150, 214, 255, 0.72)';
  ctx.beginPath();
  ctx.moveTo(x - r - 2, y + ry * 0.3);
  ctx.quadraticCurveTo(x - r * 0.5, y + ry * 0.12, x, y + ry * 0.3);
  ctx.quadraticCurveTo(x + r * 0.5, y + ry * 0.48, x + r + 2, y + ry * 0.28);
  ctx.lineTo(x + r + 2, y + ry + 2);
  ctx.lineTo(x - r - 2, y + ry + 2);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
  ctx.lineWidth = 5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x - r * 0.62, y + ry * 0.3);
  ctx.quadraticCurveTo(x - r * 0.3, y + ry * 0.22, x - r * 0.05, y + ry * 0.3);
  ctx.stroke();
  ctx.restore();
  // Блики: большой, поменьше и искорка - глаз блестит от слёз
  ctx.fillStyle = '#ffffff';
  ctx.beginPath(); ctx.ellipse(x - r * 0.34, y - r * 0.3, r * 0.3, r * 0.34, -0.4, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(x + r * 0.36, y - r * 0.05, r * 0.13, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(x + r * 0.08, y + r * 0.42, r * 0.09, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
  // Веко - толстая дужка по срезу
  ctx.strokeStyle = ink;
  ctx.lineWidth = 13;
  ctx.lineCap = 'round';
  const top = (t) => [x - side * (r + 8) + side * (r + 8) * 2 * t, y - ry - 4 + ry * lid * t + 3];
  ctx.beginPath();
  ctx.moveTo(...top(0.08));
  ctx.quadraticCurveTo(x, y - ry * (1 - lid * 0.5) - 6, ...top(0.95));
  ctx.stroke();
}

// Слёзы бегут по щекам ручейками от нижнего края глаза, внизу - капля
function tears(ctx, x, y, side) {
  const from = y + 46, to = y + 168;
  const sway = (t) => x + side * (10 + 12 * t + 6 * Math.sin(t * Math.PI * 2));
  const width = (t) => 7 + 9 * t;
  const edge = (k) => {
    const points = [];
    for (let i = 0; i <= 12; i++) {
      const t = i / 12;
      points.push([sway(t) + k * width(t), from + (to - from) * t]);
    }
    return points;
  };
  const left = edge(-1), right = edge(1).reverse();
  ctx.save();
  ctx.lineJoin = 'round';
  ctx.beginPath();
  for (const [px, py] of [...left, ...right]) ctx.lineTo(px, py);
  ctx.closePath();
  ctx.fillStyle = '#a6defe';
  ctx.fill();
  ctx.strokeStyle = '#5aa6e0';
  ctx.lineWidth = 3.5;
  ctx.stroke();
  // Капля на конце ручейка
  const dx = sway(1), dy = to + 16;
  ctx.beginPath();
  ctx.moveTo(dx, dy - 30);
  ctx.bezierCurveTo(dx + 6, dy - 16, dx + 17, dy - 6, dx + 17, dy + 6);
  ctx.arc(dx, dy + 6, 17, 0, Math.PI);
  ctx.bezierCurveTo(dx - 17, dy - 6, dx - 6, dy - 16, dx, dy - 30);
  ctx.closePath();
  ctx.fillStyle = '#a6defe';
  ctx.fill();
  ctx.stroke();
  // Блик вдоль ручейка и на капле
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.9)';
  ctx.lineWidth = 4;
  ctx.lineCap = 'round';
  ctx.beginPath();
  for (let i = 1; i <= 8; i++) {
    const t = i / 12;
    ctx.lineTo(sway(t) - side * width(t) * 0.35, from + (to - from) * t);
  }
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath(); ctx.arc(dx - 6, dy + 2, 5, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

// Обычный глаз: белок-миндалина, радужка наполовину под верхним веком,
// зрачок и блик. Внешний уголок чуть выше внутреннего
const PLAIN_EYE = { w: 50, up: 40, down: 30 };
function plainEyeShape(ctx, x, y, side) {
  const { w, up, down } = PLAIN_EYE;
  ctx.beginPath();
  ctx.moveTo(x - side * w, y + 6);
  ctx.bezierCurveTo(x - side * w * 0.45, y - up, x + side * w * 0.5, y - up, x + side * w, y - 2);
  ctx.bezierCurveTo(x + side * w * 0.5, y + down, x - side * w * 0.5, y + down, x - side * w, y + 6);
  ctx.closePath();
}

function plainEye(ctx, x, y, color, side, glowOnly = false) {
  const ink = '#2a1c1a';
  const { w, up } = PLAIN_EYE;
  const r = 25, cx = x + side * 2, cy = y - 1;
  ctx.save();
  plainEyeShape(ctx, x, y, side);
  if (!glowOnly) {
    ctx.fillStyle = '#fbf8f3';
    ctx.fill();
  }
  ctx.clip();
  ctx.fillStyle = glowOnly ? '#ffffff' : hex(color, 0.55);
  ctx.beginPath(); ctx.arc(cx, cy, r + 3, 0, Math.PI * 2); ctx.fill();
  if (!glowOnly) {
    const gradient = ctx.createRadialGradient(cx, cy + 6, 3, cx, cy, r);
    gradient.addColorStop(0, hex(color, 1.3));
    gradient.addColorStop(1, color);
    ctx.fillStyle = gradient;
    ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = ink;
    ctx.beginPath(); ctx.arc(cx, cy, r * 0.44, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.arc(cx - 8, cy - 9, 7, 0, Math.PI * 2); ctx.fill();
    // Тень верхнего века на белке
    ctx.fillStyle = 'rgba(90, 50, 40, 0.16)';
    ctx.fillRect(x - w - 4, y - up, w * 2 + 8, 22);
  }
  ctx.restore();
  if (glowOnly) return;
  ctx.strokeStyle = ink;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.moveTo(x - side * w, y + 6);
  ctx.bezierCurveTo(x - side * w * 0.45, y - up, x + side * w * 0.5, y - up, x + side * w, y - 2);
  ctx.stroke();
  // Нижнее веко - тонкий штрих
  ctx.lineWidth = 4;
  ctx.strokeStyle = 'rgba(42, 28, 26, 0.5)';
  ctx.beginPath();
  ctx.moveTo(x - side * w * 0.6, y + 15);
  ctx.quadraticCurveTo(x, y + 25, x + side * w * 0.75, y + 8);
  ctx.stroke();
}

// Большой блестящий глаз, как в аниме: радужка темнеет кверху, два блика,
// густые верхние ресницы с хвостиком к виску. sly - верхнее веко опущено
// и скошено: хитрый, довольный взгляд
function animeEye(ctx, x, y, sly, color, side) {
  const ink = '#2b1a24';
  const w = 44, h = 58, cy = y + 4;
  ctx.save();
  ctx.beginPath();
  ctx.ellipse(x, cy, w + 4, h, 0, 0, Math.PI * 2);
  ctx.clip();
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(x - 60, cy - 70, 120, 140);
  const gradient = ctx.createLinearGradient(0, cy - h, 0, cy + h);
  gradient.addColorStop(0, hex(color, 0.32));
  gradient.addColorStop(0.45, color);
  gradient.addColorStop(1, hex(color, 1.5));
  ctx.fillStyle = gradient;
  ctx.beginPath(); ctx.ellipse(x, cy + 3, w - 4, h - 3, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = hex(color, 0.2);
  ctx.beginPath(); ctx.ellipse(x, cy - 2, 15, 24, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(255, 255, 255, 0.35)';
  ctx.beginPath(); ctx.ellipse(x, cy + 26, 22, 12, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath(); ctx.ellipse(x - 13, cy - 16, 11, 15, -0.3, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(x + 13, cy + 22, 6, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
  // Где проходит верхнее веко: у хитрого глаза - ниже и наискось
  const inner = { x: x - side * (w + 6), y: sly ? cy - h * 0.12 : cy - h * 0.55 };
  const outer = { x: x + side * (w + 6), y: sly ? cy - h * 0.42 : cy - h * 0.55 };
  if (sly) {
    ctx.save();
    ctx.globalCompositeOperation = 'destination-out';
    ctx.beginPath();
    ctx.moveTo(inner.x, inner.y);
    ctx.lineTo(outer.x, outer.y);
    ctx.lineTo(outer.x, cy - h - 20);
    ctx.lineTo(inner.x, cy - h - 20);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
  ctx.strokeStyle = ink;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.lineWidth = 14;
  ctx.beginPath();
  if (sly) {
    ctx.moveTo(inner.x, inner.y);
    ctx.quadraticCurveTo(x, (inner.y + outer.y) / 2 - 8, outer.x, outer.y);
  } else {
    ctx.ellipse(x, cy, w + 5, h + 2, 0, Math.PI * 1.1, Math.PI * 1.9);
  }
  ctx.stroke();
  // Хвостик ресниц к виску
  ctx.lineWidth = 11;
  ctx.beginPath();
  ctx.moveTo(outer.x - side * 6, outer.y + (sly ? 0 : 14));
  ctx.lineTo(outer.x + side * 16, outer.y - 10);
  ctx.stroke();
  // Нижнее веко - тонкий штрих у внешнего края
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.ellipse(x, cy, w + 2, h, 0, side > 0 ? Math.PI * 0.08 : Math.PI * 0.62, side > 0 ? Math.PI * 0.38 : Math.PI * 0.92);
  ctx.stroke();
}

function star(ctx, x, y, r, points) {
  ctx.beginPath();
  for (let i = 0; i < points * 2; i++) {
    const radius = i % 2 ? r * 0.45 : r;
    const a = -Math.PI / 2 + (i * Math.PI) / points;
    ctx.lineTo(x + Math.cos(a) * radius, y + Math.sin(a) * radius);
  }
  ctx.closePath();
  ctx.fill();
}

// closed - глаза закрыты (сон, моргание); брови остаются как у самих глаз
const faceTextures = new Map();
// Рта у фигурок нет: его всё равно не разглядеть, а без него лицо чище
function faceTexture(eyes, eyeColor, hairColor, closed = false) {
  const key = [eyes, eyeColor, hairColor, closed].join('|');
  if (faceTextures.has(key)) return faceTextures.get(key);
  const canvas = document.createElement('canvas');
  canvas.width = FACE_W;
  canvas.height = FACE_H;
  const ctx = canvas.getContext('2d');
  const anime = eyes === 'anime' || eyes === 'sly';
  // Румянец - как у раскрашенной фигурки. У аниме-глаз ярче, со штрихами.
  // У манекена (глаз нет) - ни румянца, ни бровей
  ctx.fillStyle = anime ? 'rgba(255, 100, 130, 0.36)' : 'rgba(255, 110, 130, 0.28)';
  for (const sx of eyes === 'none' ? [] : [-1, 1]) {
    ctx.beginPath(); ctx.ellipse(FACE_W / 2 + sx * 142, 276, anime ? 44 : 40, anime ? 24 : 22, 0, 0, Math.PI * 2); ctx.fill();
    if (anime) {
      ctx.strokeStyle = 'rgba(232, 80, 110, 0.55)';
      ctx.lineWidth = 4;
      ctx.lineCap = 'round';
      for (let i = -1; i <= 1; i++) {
        const bx = FACE_W / 2 + sx * 142 + i * 15;
        ctx.beginPath(); ctx.moveTo(bx + 5, 266); ctx.lineTo(bx - 5, 286); ctx.stroke();
      }
    }
  }
  for (const sx of [-1, 1]) drawEye(ctx, FACE_W / 2 + sx * EYE_X, EYE_Y, closed ? 'closed' : eyes, eyeColor, sx);
  // Слёзы текут, даже когда плачущий моргнул
  if (eyes === 'crying') for (const sx of [-1, 1]) tears(ctx, FACE_W / 2 + sx * EYE_X, EYE_Y, sx);
  // Брови - в цвет волос, так цвет волос виден и без причёски.
  // У аниме-глаз тонкие и высокие, у хитрых - домиком наоборот, у
  // плачущих - домиком: внутренние концы подняты
  if (eyes !== 'star' && eyes !== 'none') {
    ctx.strokeStyle = darker(hairColor, 0.7);
    ctx.lineWidth = anime ? 8 : 12;
    ctx.lineCap = 'round';
    const low = eyes === 'big' || eyes === 'heart' ? 86 : anime ? 92 : eyes === 'crying' ? 78 : 72;
    const high = eyes === 'big' || eyes === 'heart' ? 98 : anime ? 102 : eyes === 'crying' ? 88 : 84;
    const half = anime ? 30 : 34;
    const tilt = eyes === 'sly' ? 10 : eyes === 'crying' ? -15 : 0;   // внутренний конец брови ниже (выше - с минусом)
    for (const sx of [-1, 1]) {
      const bx = FACE_W / 2 + sx * EYE_X;
      ctx.beginPath();
      ctx.moveTo(bx - sx * half, EYE_Y - low + 6 + tilt);
      ctx.quadraticCurveTo(bx, EYE_Y - high, bx + sx * half, EYE_Y - low + 6 - tilt * 0.6);
      ctx.stroke();
    }
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  faceTextures.set(key, texture);
  return texture;
}

// Где на лице светятся глаза (см. setEyesGlow): радужка и блик - белые,
// всё остальное - чёрное, не светится
const glowTextures = new Map();
function eyesGlowTexture(eyes) {
  if (glowTextures.has(eyes)) return glowTextures.get(eyes);
  const canvas = document.createElement('canvas');
  canvas.width = FACE_W;
  canvas.height = FACE_H;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#000000';
  ctx.fillRect(0, 0, FACE_W, FACE_H);
  for (const sx of [-1, 1]) {
    const x = FACE_W / 2 + sx * EYE_X;
    if (eyes === 'happy') {
      // Глаза-дужки светятся целиком
      ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 16; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.arc(x, EYE_Y + 14, 34, Math.PI * 1.1, Math.PI * 1.9); ctx.stroke();
    } else if (eyes === 'plain') {
      // У обычного глаза светится радужка, а не весь белок
      plainEye(ctx, x, EYE_Y, '#ffffff', sx, true);
    } else if (eyes === 'heart') {
      heartEye(ctx, x, EYE_Y, true);
    } else if (eyes === 'crying') {
      // Светится глаз, а не слёзы
      cryingEye(ctx, x, EYE_Y, '#ffffff', sx, true);
    } else {
      drawEye(ctx, x, EYE_Y, eyes, '#ffffff', sx);
    }
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  glowTextures.set(eyes, texture);
  return texture;
}

// ------------------------------------------------------------------ части тела

// Высокая обувь: до какой высоты закрывает ногу. Штаны в неё заправлены -
// штанины кончаются внутри голенища, а голенище обходит их с запасом.
// Шорты не заправлены: голенище облегает голую ногу и кончается под краем
// шорт (см. shaftOf)
const SHAFT = { knee_boots: 0.63, combat: 0.53, uggs: 0.47, boots: 0.41, witch_boots: 0.39, royal_boots: 0.55 };
// Длинные штаны до самой обуви - джинсы, спортивки, карго и другие из
// LONG_PANTS: гольфы под ними не видны (и не проступают сквозь штанины)
const SHORT_LEGS = new Set(['shorts', 'skirt', 'stars', 'bare']);
const LONG_PANTS = new Set(['cargo', 'trackpants', 'royal_pants', 'panda_pants', 'leggings', 'flares', 'neon_jeans', 'shellsuit']);
const longPants = (bottom) => !bottom || LONG_PANTS.has(bottom.style) || (!BOTTOMS[bottom.style] && !SHORT_LEGS.has(bottom.style));
// Заправлены в высокую обувь: длинные штаны и звёздные (они до щиколоток)
const tucked = (bottom) => longPants(bottom) || bottom.style === 'stars';

// Юбка в складку: конус без дна, по краю - складки (радиус то больше, то
// меньше). wave - оборка: край не в складку, а волной
function pleatedGeometry(top, bottom, height, pleats, depth, wave = false) {
  return cached(`pleats|${top}|${bottom}|${height}|${pleats}|${depth}|${wave}`, () => {
    const geometry = new THREE.CylinderGeometry(top, bottom, height, pleats * 2, 4, true);
    const position = geometry.getAttribute('position');
    for (let i = 0; i < position.count; i++) {
      const x = position.getX(i), y = position.getY(i), z = position.getZ(i);
      const angle = Math.atan2(x, z);
      const t = 0.5 - y / height;   // 0 - у пояса, 1 - у подола
      const k = wave ? 1 + depth * Math.sin(angle * pleats) * t
        : 1 + depth * (Math.round(((angle + Math.PI) / (Math.PI * 2)) * pleats * 2) % 2 ? 1 : -1) * (0.3 + 0.7 * t);
      position.setX(i, x * k);
      position.setZ(i, z * k);
    }
    geometry.computeVertexNormals();
    return geometry;
  });
}

// Ноги без штанов: голые или в колготках/гольфах
function bareLegs(g, material, top = 0.71, bottom = 0.25) {
  for (const s of [-1, 1]) box(g, 0.14, top - bottom, 0.16, material, s * 0.11, (top + bottom) / 2, 0, 0.05);
}

// Штанина от top до bottom. В высокой обуви она кончается внутри голенища:
// low - ниже этого не строится
function leg(g, w, top, bottom, d, material, x, r, low = 0) {
  bottom = Math.max(bottom, low);
  if (top - bottom < 0.02) return null;
  return box(g, w, top - bottom, d, material, x, (top + bottom) / 2, 0, r);
}

// Пояс с пряжкой
function belt(g, material, buckle, y = 0.8, width = 0.47) {
  box(g, width, 0.06, 0.31, material, 0, y, 0, 0.025);
  if (buckle) box(g, 0.06, 0.05, 0.02, buckle, 0, y, 0.157, 0.006);
}

const BOTTOMS = {
  // Клетчатая юбка в складку, гольфы и ремень с цепочкой
  plaid(g, item, skin) {
    bareLegs(g, mat(skin));
    for (const s of [-1, 1]) box(g, 0.15, 0.2, 0.17, mat(item.accent || '#1e1b22', { rough: 0.9 }), s * 0.11, 0.37, 0, 0.05);
    const skirt = place(g, pleatedGeometry(0.245, 0.34, 0.3, 12, 0.06), tartanCloth(item.color, item.accent || '#1e1b22'), 0, 0.64, 0);
    skirt.material.side = THREE.DoubleSide;
    const metal = mat('#c7c9cf', { metal: 0.7, rough: 0.25 });
    belt(g, mat('#1a181d', { rough: 0.5 }), metal, 0.79, 0.5);
    for (let i = 0; i < 5; i++) {
      const link = torus(g, 0.018, 0.005, metal, 0.12 + i * 0.03, 0.73 - Math.sin((i / 4) * Math.PI) * 0.05, 0.19);
      link.rotation.y = i % 2 ? Math.PI / 2 : 0;
    }
  },

  // Кожаная юбка-карандаш до колена: узкая, блестит
  pencil(g, item, skin) {
    bareLegs(g, mat(skin), 0.5);
    const leather = mat(item.color, { rough: 0.3, metal: 0.12 });
    const skirt = cylinder(g, 0.245, 0.215, 0.38, leather, 0, 0.62, 0, 28);
    skirt.scale.z = 0.72;
    const waist = cylinder(g, 0.248, 0.248, 0.05, mat(shade(item.color, 0.7), { rough: 0.35, metal: 0.12 }), 0, 0.79, 0, 28);
    waist.scale.z = 0.73;
    box(g, 0.012, 0.12, 0.01, mat(shade(item.color, 0.5)), 0, 0.49, -0.158, 0.003);   // разрез сзади
  },

  // Пышная юбка с оборками в три яруса и кружевом по краю, тёмные колготки
  ruffle(g, item, skin) {
    bareLegs(g, mat(item.accent || '#2c2933', { rough: 0.5 }));
    const cloth = twoSided(item.color, 0.8);
    const lace = twoSided(shade(item.color, 1.22), 0.9);
    const tiers = [[0.24, 0.31, 0.15, 0.755], [0.29, 0.37, 0.14, 0.635], [0.34, 0.43, 0.14, 0.52]];
    for (const [top, bottom, height, y] of tiers) {
      place(g, pleatedGeometry(top, bottom, height, 10, 0.07, true), cloth, 0, y, 0);
      place(g, pleatedGeometry(bottom, bottom + 0.012, 0.025, 10, 0.07, true), lace, 0, y - height / 2 - 0.01, 0);
    }
    belt(g, mat(shade(item.color, 0.7), { rough: 0.5 }), null, 0.8, 0.5);
    neckBow(g, mat(shade(item.color, 0.7), { rough: 0.5 }), { y: 0.8, z: 0.17, size: 0.8 });
  },

  // Брюки карго: широкие, с накладными карманами на бёдрах и манжетами.
  // В берцах карманы чуть выше голенища, в сапогах до колена их не видно
  cargo(g, item, skin, low) {
    const cloth = mat(item.color, { rough: 0.9 });
    const dark = mat(shade(item.color, 0.75));
    const pocket = low > 0.42 ? low + 0.13 : 0.54;
    for (const s of [-1, 1]) {
      const x = s * 0.115;
      leg(g, 0.2, 0.78, 0.26, 0.23, cloth, x, 0.06, low);
      if (pocket < 0.65) {
        box(g, 0.035, 0.13, 0.12, cloth, x + s * 0.112, pocket, 0, 0.012);
        box(g, 0.037, 0.03, 0.125, dark, x + s * 0.113, pocket + 0.06, 0, 0.006);
      }
      if (!low) box(g, 0.2, 0.05, 0.235, dark, x, 0.28, 0, 0.02);
    }
    belt(g, mat('#1a181d', { rough: 0.5 }), mat('#c7c9cf', { metal: 0.7, rough: 0.25 }), 0.79, 0.49);
  },

  // Длинная юбка в мелкую складку - до щиколоток
  pleated(g, item, skin) {
    bareLegs(g, mat(skin), 0.4);
    const skirt = place(g, pleatedGeometry(0.245, 0.33, 0.48, 16, 0.045), twoSided(item.color, 0.75), 0, 0.575, 0);
    skirt.castShadow = true;
    belt(g, mat(shade(item.color, 0.7), { rough: 0.6 }), null, 0.8, 0.5);
  },

  // Пионерские шорты: широкие, почти до колен, со стрелками; кожаный ремень
  // (accent) с большой светлой пряжкой (trim)
  pioneer(g, item, skin, low) {
    const cloth = mat(item.color, { rough: 0.85 });
    const crease = mat(shade(item.color, 0.82));
    for (const s of [-1, 1]) {
      const x = s * 0.115;
      box(g, 0.14, 0.3, 0.16, mat(skin), x, 0.39, 0, 0.05);
      leg(g, 0.205, 0.79, 0.51, 0.235, cloth, x, 0.05, low);
      box(g, 0.008, 0.24, 0.006, crease, x, 0.64, 0.118, 0.002);
      box(g, 0.006, 0.14, 0.03, crease, x + s * 0.1, 0.7, 0.06, 0.002);   // карман сбоку
    }
    box(g, 0.47, 0.1, 0.3, cloth, 0, 0.75, 0, 0.04);
    belt(g, mat(item.accent || '#7b2522', { rough: 0.32, metal: 0.05 }), null, 0.8, 0.48);
    box(g, 0.095, 0.062, 0.022, mat(item.trim || '#ebe1c0', { metal: 0.35, rough: 0.3 }), 0.02, 0.8, 0.158, 0.008);
  },
};

// Ноги от 0.26 до 0.78. shoes - обувь: в высокую штаны заправлены. tail -
// хвост из слота «Хвост»: с ним свой хвост пижамы не нужен
function buildBottom(g, item, skin, shoes = null, tail = null) {
  const color = item ? item.color : '#3d5a8a';
  const style = item ? item.style : 'jeans';
  const low = shoes && SHAFT[shoes.style] && tucked(item) ? SHAFT[shoes.style] - 0.04 : 0;
  if (BOTTOMS[style]) {
    BOTTOMS[style](g, item, skin, low, tail);
    return;
  }
  for (const s of [-1, 1]) {
    const x = s * 0.11;
    if (style === 'shorts') {
      leg(g, 0.19, 0.78, 0.54, 0.22, mat(color), x, 0.05, low);
      box(g, 0.14, 0.34, 0.16, mat(skin), x, 0.42, 0, 0.05);
    } else if (style === 'skirt') {
      box(g, 0.14, 0.46, 0.16, mat(skin), x, 0.48, 0, 0.05);
    } else if (style === 'bare') {
      box(g, 0.145, 0.56, 0.165, mat(skin, { rough: 0.35 }), x, 0.52, 0, 0.055);
    } else if (style === 'stars') {
      // Штанины чуть короче - из-под них видны щиколотки (и носки).
      // Сбоку - жёлтые лампасы
      leg(g, 0.19, 0.79, 0.33, 0.22, starCloth(color, item.accent || '#f2c84b'), x, 0.06, low);
      leg(g, 0.02, 0.78, 0.36, 0.05, mat(item.accent || '#f2c84b', { rough: 0.5 }), x + s * 0.096, 0.008, low);
      if (!low) box(g, 0.14, 0.12, 0.16, mat(skin), x, 0.31, 0, 0.05);
    } else {
      leg(g, 0.18, 0.78, 0.26, 0.21, mat(color), x, 0.06, low);
      if (style === 'sweatpants') {
        if (!low) box(g, 0.2, 0.06, 0.22, mat(shade(color, 0.7)), x, 0.3, 0, 0.02);
        leg(g, 0.02, 0.758, 0.342, 0.215, mat('#f4f1ea'), x + s * 0.09, 0.005, low);
      }
    }
  }
  if (style === 'skirt') {
    cylinder(g, 0.25, 0.36, 0.34, mat(color), 0, 0.64, 0, 28);
  } else if (style === 'bare') {
    box(g, 0.42, 0.14, 0.27, mat(skin, { rough: 0.35 }), 0, 0.78, 0, 0.06);
  } else {
    // Пояс
    box(g, 0.46, 0.08, 0.3, mat(shade(color, style === 'jeans' ? 0.75 : 0.85)), 0, 0.78, 0, 0.03);
    if (style === 'jeans') box(g, 0.08, 0.06, 0.02, mat('#d9b44a', { metal: 0.5, rough: 0.35 }), 0, 0.78, 0.155, 0.01);
  }
}

// Руки: плечо, рукав, кисть. kind - какой рукав: long - длинный,
// short - короткий, puffy - пышный рукав-фонарик с манжетой, puffy_long -
// пышный у плеча и длинный до запястья, bell - широкий книзу; без sleeve -
// голые руки. sleeve - цвет или материал ткани. cuff - манжета (цвет или
// материал), fat - рукав потолще (плюшевая куртка). Руки - в
// g.userData.arms: ими можно помахать (продавец в магазине)
function buildArms(g, sleeve, skin, kind, { cuff = null, fat = false } = {}) {
  const arms = [];
  const cloth = sleeve && (sleeve.isMaterial ? sleeve : mat(sleeve));
  const band = cuff && (cuff.isMaterial ? cuff : mat(cuff));
  const wide = ['puffy', 'puffy_long', 'bell'].includes(kind) || fat;
  for (const s of [-1, 1]) {
    const arm = new THREE.Group();
    arm.position.set(s * 0.3, 1.17, 0);
    arm.rotation.z = s * (wide ? 0.2 : 0.13);
    g.add(arm);
    if (cloth && kind === 'puffy') {
      const puff = sphere(arm, 0.5, cloth, 0, -0.2, 0, 14);
      puff.scale.set(0.27, 0.47, 0.28);
      cylinder(arm, 0.07, 0.074, 0.07, cloth, 0, -0.41, 0.005, 16);
    } else if (cloth && kind === 'puffy_long') {
      const puff = sphere(arm, 0.5, cloth, 0, -0.1, 0, 14);
      puff.scale.set(0.26, 0.3, 0.27);
      box(arm, 0.13, 0.26, 0.14, cloth, 0, -0.29, 0, 0.055);
    } else if (cloth && kind === 'bell') {
      box(arm, 0.15, 0.24, 0.16, cloth, 0, -0.12, 0, 0.06);
      cylinder(arm, 0.08, 0.13, 0.22, cloth, 0, -0.32, 0, 18);
    } else if (cloth && kind === 'long') {
      box(arm, fat ? 0.17 : 0.14, 0.44, fat ? 0.18 : 0.15, cloth, 0, -0.2, 0, fat ? 0.08 : 0.06);
    } else if (cloth) {
      box(arm, 0.155, 0.17, 0.165, cloth, 0, -0.07, 0, 0.06);
      box(arm, 0.12, 0.3, 0.13, mat(skin), 0, -0.26, 0, 0.055);
    } else {
      box(arm, 0.12, 0.44, 0.13, mat(skin), 0, -0.2, 0, 0.055);
    }
    if (band) {
      const bell = kind === 'bell';
      cylinder(arm, bell ? 0.13 : fat ? 0.092 : 0.078, bell ? 0.135 : fat ? 0.094 : 0.08, 0.05, band,
        0, bell ? -0.425 : -0.405, 0, 16);
    }
    sphere(arm, 0.075, mat(skin), 0, -0.45, 0.01, 10);
    arms.push(arm);
  }
  g.userData.arms = arms;
}

// ------------------------------------------------------------------ верх: новые фасоны

// Треугольный вырез спереди (сорочка или майка под пиджаком): плоский
// треугольник на передней стенке туловища от top вниз до bottom
function vNeck(g, material, top, bottom, width, z) {
  const geometry = cached(`v|${top}|${bottom}|${width}`, () => {
    const shape = new THREE.Shape();
    shape.moveTo(-width / 2, top);
    shape.lineTo(width / 2, top);
    shape.lineTo(0, bottom);
    shape.closePath();
    return new THREE.ShapeGeometry(shape);
  });
  return place(g, geometry, material, 0, 0, z);
}

// Лацканы вдоль выреза: полоски от краёв выреза вниз к его острию
function lapels(g, material, top, bottom, width, z, thick = 0.05) {
  const length = Math.hypot(width / 2, top - bottom);
  const angle = Math.atan2(width / 2, top - bottom);
  for (const s of [-1, 1]) {
    const lapel = box(g, thick, length, 0.014, material, s * (width / 4 + thick * 0.45), (top + bottom) / 2, z + 0.006, 0.006);
    lapel.rotation.z = -s * angle;
  }
}

// Пуговицы столбиком по середине: ys - высоты
function buttons(g, material, ys, z, x = 0, radius = 0.016) {
  for (const y of ys) sphere(g, radius, material, x, y, z, 8);
}

// Бант на шее: петли, узелок, у ленты - хвостики
function neckBow(g, material, { y = 1.2, z = 0.16, size = 1, tails = false } = {}) {
  for (const s of [-1, 1]) {
    const loop = sphere(g, 0.5, material, s * 0.045 * size, y, z, 10);
    loop.scale.set(0.085 * size, 0.055 * size, 0.03);
    loop.rotation.z = s * 0.2;
    if (tails) {
      const tail = box(g, 0.03 * size, 0.09 * size, 0.012, material, s * 0.025 * size, y - 0.06 * size, z - 0.004, 0.004);
      tail.rotation.z = s * 0.3;
    }
  }
  sphere(g, 0.02 * size, material, 0, y, z + 0.012, 8);
}

// Пиджак: школьный (с бантом) или смокинг (атласные лацканы и бабочка).
// color - сукно, accent - сорочка, trim - бант или бабочка
function buildSuit(g, item, skin, tuxedo) {
  const cloth = mat(item.color, { rough: tuxedo ? 0.55 : 0.82 });
  const shirt = mat(item.accent || '#f6f3ee', { rough: 0.7 });
  const z = 0.157;
  box(g, 0.47, 0.5, 0.31, cloth, 0, 1.0, 0, 0.06);
  box(g, 0.49, 0.1, 0.32, cloth, 0, 0.78, 0, 0.04);   // полы чуть шире
  vNeck(g, shirt, 1.235, 0.98, 0.17, z);
  // Сорочка у горла и воротничок
  box(g, 0.17, 0.04, 0.27, shirt, 0, 1.235, 0, 0.015);
  const lapel = tuxedo ? mat(item.trim || '#0f0e12', { rough: 0.22, metal: 0.1 }) : mat(shade(item.color, 0.8));
  lapels(g, lapel, 1.235, 0.98, 0.17, z, tuxedo ? 0.055 : 0.048);
  const button = tuxedo ? lapel : mat('#d9b44a', { metal: 0.55, rough: 0.35 });
  buttons(g, button, tuxedo ? [0.94] : [0.93, 0.85], z + 0.004, 0, 0.017);
  // Карманы: клапаны внизу, нагрудный - платок у смокинга, эмблема у школьного
  for (const s of [-1, 1]) box(g, 0.12, 0.022, 0.012, mat(shade(item.color, 0.75)), s * 0.14, 0.86, z + 0.003, 0.005);
  if (tuxedo) {
    box(g, 0.07, 0.035, 0.012, shirt, 0.13, 1.1, z + 0.003, 0.005);
    neckBow(g, mat(item.trim || '#0f0e12', { rough: 0.3 }), { y: 1.2, z: z + 0.01, size: 0.85 });
  } else {
    const badge = cylinder(g, 0.028, 0.028, 0.008, mat('#d9b44a', { metal: 0.55, rough: 0.35 }), 0.13, 1.08, z + 0.003, 14);
    badge.rotation.x = Math.PI / 2;
    neckBow(g, mat(item.trim || '#c9303c', { rough: 0.55 }), { y: 1.2, z: z + 0.01, size: 1.15, tails: true });
  }
  buildArms(g, cloth, skin, 'long', { cuff: shirt });
}

const TOPS = {
  // Бомбер: блестящая стёганая ткань, резинка на поясе, у горла и на
  // манжетах, молния и кармашек на рукаве
  bomber(g, item, skin) {
    const body = mat(item.color, { rough: 0.5 });
    const rib = knitCloth(item.accent);
    box(g, 0.5, 0.44, 0.33, body, 0, 1.03, 0, 0.13);
    box(g, 0.47, 0.08, 0.31, rib, 0, 0.8, 0, 0.035);
    const collar = torus(g, 0.12, 0.04, rib, 0, 1.245, 0.01);
    collar.rotation.x = Math.PI / 2;
    box(g, 0.11, 0.07, 0.02, mat('#f4f1ea'), 0, 1.19, 0.158, 0.01);
    box(g, 0.014, 0.38, 0.012, mat('#c7c9cf', { metal: 0.6, rough: 0.3 }), 0, 1.0, 0.168, 0.004);
    buildArms(g, body, skin, 'long', { cuff: rib });
    const arm = g.userData.arms[1];
    box(arm, 0.02, 0.09, 0.08, mat(shade(item.color, 0.8)), 0.073, -0.12, 0, 0.008);
    box(arm, 0.022, 0.012, 0.03, mat('#c7c9cf', { metal: 0.6, rough: 0.3 }), 0.075, -0.09, 0, 0.003);
  },

  // Варсити: шерстяной корпус, кожаные рукава другого цвета, полосатая
  // резинка, кнопки и большая буква на груди
  varsity(g, item, skin) {
    const body = mat(item.color, { rough: 0.9 });
    const leather = mat(item.accent, { rough: 0.45 });
    const rib = pattern(`varsity-rib|${item.color}|${item.accent}`, 32, 32, (ctx, w, h) => {
      ctx.fillStyle = item.color;
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = item.accent;
      ctx.fillRect(0, 9, w, 5);
      ctx.fillRect(0, 19, w, 5);
    });
    box(g, 0.48, 0.46, 0.32, body, 0, 1.02, 0, 0.12);
    box(g, 0.47, 0.08, 0.31, rib, 0, 0.8, 0, 0.035);
    const collar = torus(g, 0.12, 0.04, rib, 0, 1.245, 0.01);
    collar.rotation.x = Math.PI / 2;
    buttons(g, leather, [0.88, 0.97, 1.06, 1.15], 0.163, 0, 0.017);
    const patch = place(g, cached('patch', () => new THREE.PlaneGeometry(0.15, 0.15)), letterPatch('Л', item.accent, shade(item.color, 0.5)),
      0.12, 1.09, 0.164);
    patch.castShadow = false;
    buildArms(g, leather, skin, 'long', { cuff: rib });
  },

  blazer(g, item, skin) {
    buildSuit(g, item, skin, false);
  },

  tuxedo(g, item, skin) {
    buildSuit(g, item, skin, true);
  },

  // Кардиган: вязаный, с V-вырезом и пуговицами, под ним - светлая майка
  cardigan(g, item, skin) {
    const knit = knitCloth(item.color);
    const inner = mat(item.accent);
    box(g, 0.48, 0.47, 0.31, knit, 0, 1.0, 0, 0.06);
    vNeck(g, inner, 1.225, 1.0, 0.18, 0.157);
    lapels(g, mat(shade(item.color, 0.88), { rough: 0.95 }), 1.225, 1.0, 0.18, 0.157, 0.035);
    box(g, 0.49, 0.06, 0.32, mat(shade(item.color, 0.88), { rough: 0.95 }), 0, 0.79, 0, 0.025);
    buttons(g, mat('#fbf6ee', { rough: 0.3 }), [0.84, 0.91, 0.97], 0.162, 0, 0.016);
    buildArms(g, knit, skin, 'long', { cuff: mat(shade(item.color, 0.88), { rough: 0.95 }) });
  },

  // Жилет с карманами поверх футболки: лямки через плечи, четыре кармана
  utility(g, item, skin) {
    const tee = mat(item.accent);
    const vest = mat(item.color, { rough: 0.8 });
    const dark = mat(shade(item.color, 0.7));
    box(g, 0.44, 0.48, 0.28, tee, 0, 1.0, 0, 0.1);
    box(g, 0.47, 0.4, 0.31, vest, 0, 0.97, 0, 0.06);
    vNeck(g, tee, 1.17, 1.02, 0.15, 0.157);
    for (const s of [-1, 1]) {
      box(g, 0.075, 0.06, 0.32, vest, s * 0.135, 1.2, 0, 0.02);   // лямка через плечо
      box(g, 0.1, 0.07, 0.02, vest, s * 0.115, 1.05, 0.162, 0.008);
      box(g, 0.1, 0.02, 0.022, dark, s * 0.115, 1.085, 0.163, 0.005);
      box(g, 0.13, 0.11, 0.024, vest, s * 0.12, 0.86, 0.163, 0.01);
      box(g, 0.13, 0.025, 0.026, dark, s * 0.12, 0.915, 0.164, 0.006);
    }
    box(g, 0.012, 0.36, 0.01, mat('#a7a9b0', { metal: 0.5, rough: 0.35 }), 0, 0.92, 0.161, 0.003);
    buildArms(g, item.accent, skin, 'short');
  },

  // Тренч: длинный, до колен, двубортный, с поясом и погонами. Полы - полотно
  // вокруг ног (как у кимоно): над пышной юбкой и голенищами они расходятся
  // шире (roomy) - юбка не протыкает тренч насквозь
  trench(g, item, skin, below) {
    const cloth = mat(item.color, { rough: 0.8 });
    const dark = mat(item.accent || shade(item.color, 0.7));
    box(g, 0.48, 0.5, 0.32, cloth, 0, 1.0, 0, 0.07);
    // Полы начинаются внутри туловища (верхний ряд не раздаётся - щели нет)
    // и расходятся книзу, до колен
    const n = 5;
    const base = rowsFrom([[1.0, 0.24, 0.16], [0.9, 0.272, 0.183], [0.35, 0.28, 0.19]], 13);
    const rows = roomy(base, below(), n);
    rows[0] = base[0];
    const key = rowsKey(rows);
    const at = (u, v) => [u * Math.PI * 2, ...rowAt(rows, v)];
    // Точка на полах спереди: x и высота y, над тканью на lift
    const front = (x, y, lift) => {
      const [, a, b] = rowAt(rows, (1.0 - y) / 0.65);
      return [x, y, (b + lift) * Math.max(0, 1 - (Math.abs(x) / (a + lift)) ** n) ** (1 / n)];
    };
    const ring = (y, lift) => [...Array(64).keys()].map((i) => {
      const [, a, b] = rowAt(rows, (1.0 - y) / 0.65);
      const [x, z] = girth((i / 64) * Math.PI * 2, a + lift, b + lift, n);
      return [x, y, z];
    });
    place(g, shell(`trench|${key}`, at, { nu: 64, nv: 13, n }), twoSided(item.color, 0.8));
    piping(g, `trench-hem|${key}`, ring(0.35, 0), 0.01, cloth, true);
    piping(g, `trench-seam|${key}`, [0.82, 0.6, 0.37].map((y) => front(0.03, y, 0.004)), 0.006, dark);   // где полы сходятся
    // Пояс - по полам, с пряжкой
    const [, beltA, beltB] = rowAt(rows, (1.0 - 0.86) / 0.65);
    place(g, shell(`trench-belt|${key}`, (u, v) => [u * Math.PI * 2, mix(0.89, 0.83, v), beltA + 0.01, beltB + 0.01], { nu: 64, nv: 1, n }), dark);
    for (const y of [0.89, 0.83]) piping(g, `trench-belt-${y}|${key}`, ring(y, 0.007), 0.006, dark, true);
    box(g, 0.06, 0.05, 0.02, mat('#c9a253', { metal: 0.55, rough: 0.35 }), 0.06, 0.86, front(0.06, 0.86, 0.012)[2], 0.006);
    vNeck(g, mat('#f2eee6'), 1.235, 1.04, 0.15, 0.162);
    lapels(g, cloth, 1.235, 1.04, 0.15, 0.162, 0.06);
    for (const s of [-1, 1]) {
      buttons(g, dark, [0.95, 1.06], 0.166, s * 0.09, 0.016);
      box(g, 0.1, 0.02, 0.07, cloth, s * 0.17, 1.245, 0, 0.008);   // погоны
    }
    buildArms(g, cloth, skin, 'long', { cuff: dark });
  },

  // Рубашка-батик: тёмная, в золотых завитках, с воротником и планкой
  batik(g, item, skin) {
    const cloth = batikCloth(item.color, item.accent);
    box(g, 0.46, 0.48, 0.3, cloth, 0, 1.0, 0, 0.08);
    box(g, 0.035, 0.44, 0.012, mat(item.color), 0, 0.99, 0.153, 0.004);
    buttons(g, mat(item.accent, { metal: 0.4, rough: 0.35 }), [0.84, 0.94, 1.04, 1.14], 0.161, 0, 0.012);
    for (const s of [-1, 1]) {
      const point = box(g, 0.09, 0.05, 0.02, mat(item.color), s * 0.055, 1.215, 0.15, 0.008);
      point.rotation.z = s * 0.5;
    }
    buildArms(g, cloth, skin, 'long', { cuff: mat(item.color) });
  },

  // Готический корсет: кружевная блузка с пышными рукавами, сверху -
  // корсет со шнуровкой, высокий кружевной воротник
  corset(g, item, skin) {
    const lace = laceCloth(item.color, item.accent);
    box(g, 0.44, 0.48, 0.28, lace, 0, 1.0, 0, 0.1);
    box(g, 0.47, 0.34, 0.31, lacingCloth(shade(item.color, 0.85), item.accent), 0, 0.93, 0, 0.07);
    // Острый мыс корсета книзу и косточки по бокам
    const point = cone(g, 0.07, 0.08, mat(shade(item.color, 0.85), { rough: 0.55 }), 0, 0.735, 0.13, 4);
    point.rotation.x = Math.PI;
    point.scale.z = 0.4;
    for (const s of [-1, 1]) box(g, 0.012, 0.3, 0.012, mat(item.accent, { metal: 0.5, rough: 0.35 }), s * 0.2, 0.93, 0.157, 0.004);
    const collar = cylinder(g, 0.1, 0.1, 0.07, lace, 0, 1.28, 0, 18);
    collar.scale.z = 0.95;
    for (let i = 0; i < 3; i++) {
      const frill = sphere(g, 0.5, lace, 0, 1.16 - i * 0.045, 0.15, 10);
      frill.scale.set(0.12 - i * 0.02, 0.05, 0.04);
    }
    buildArms(g, lace, skin, 'puffy_long', { cuff: mat(item.accent, { rough: 0.8 }) });
  },

  // Панк-топ: короткий, открывает живот; принт - череп и молнии, чокер с кольцом
  punk(g, item, skin) {
    box(g, 0.41, 0.2, 0.27, mat(skin), 0, 0.86, 0, 0.09);
    box(g, 0.46, 0.31, 0.3, mat(item.color, { rough: 0.85 }), 0, 1.085, 0, 0.1);
    const print = place(g, cached('punk-print', () => new THREE.PlaneGeometry(0.22, 0.22)), skullPrint(item.accent), 0, 1.07, 0.152);
    print.castShadow = false;
    const metal = mat('#c7c9cf', { metal: 0.7, rough: 0.25 });
    const choker = torus(g, 0.09, 0.018, mat('#18161b', { rough: 0.5 }), 0, 1.3, 0);
    choker.rotation.x = Math.PI / 2;
    torus(g, 0.022, 0.006, metal, 0, 1.275, 0.093);
    buildArms(g, null, skin, 'none');
    // Напульсники с шипами
    for (const arm of g.userData.arms) {
      cylinder(arm, 0.072, 0.074, 0.07, mat('#18161b', { rough: 0.5 }), 0, -0.37, 0, 14);
      for (let i = 0; i < 4; i++) {
        const a = (i / 4) * Math.PI * 2 + 0.4;
        const spike = cone(arm, 0.012, 0.03, metal, Math.sin(a) * 0.078, -0.37, Math.cos(a) * 0.078, 6);
        spike.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(Math.sin(a), 0, Math.cos(a)));
      }
    }
  },

  // Блузка с бантом: оборка у горла, планка с жемчужными пуговками и
  // защипами по бокам, пышные длинные рукава
  blouse(g, item, skin) {
    const cloth = mat(item.color, { rough: 0.85 });
    const tuck = mat(shade(item.color, 0.9));
    box(g, 0.45, 0.48, 0.29, cloth, 0, 1.0, 0, 0.1);
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      const frill = sphere(g, 0.5, cloth, Math.sin(a) * 0.11, 1.255, Math.cos(a) * 0.11, 8);
      frill.scale.set(0.07, 0.035, 0.07);
    }
    box(g, 0.05, 0.36, 0.012, tuck, 0, 0.98, 0.147, 0.004);
    buttons(g, mat('#fffaf2', { rough: 0.25 }), [0.86, 0.94, 1.02, 1.1], 0.155, 0, 0.011);
    for (const s of [-1, 1]) {
      for (const x of [0.06, 0.085, 0.11]) box(g, 0.008, 0.3, 0.008, tuck, s * x, 1.01, 0.146, 0.002);
    }
    neckBow(g, mat(item.accent, { rough: 0.5 }), { y: 1.2, z: 0.17, size: 1.05, tails: true });
    buildArms(g, cloth, skin, 'puffy_long', { cuff: mat(shade(item.color, 0.92)) });
  },

  // Плюшевая куртка: пушистое боа, джинсовые кокетка, воротник и карманы
  boa(g, item, skin) {
    const fur = furCloth(item.color);
    const denim = mat(item.accent, { rough: 0.9 });
    box(g, 0.53, 0.48, 0.35, fur, 0, 1.01, 0, 0.15);
    box(g, 0.5, 0.08, 0.33, denim, 0, 1.21, 0, 0.04);
    const collar = torus(g, 0.13, 0.045, denim, 0, 1.25, 0.01);
    collar.rotation.x = Math.PI / 2;
    vNeck(g, mat('#f4f1ea'), 1.2, 1.06, 0.12, 0.178);
    for (const s of [-1, 1]) box(g, 0.1, 0.08, 0.02, denim, s * 0.12, 1.06, 0.177, 0.01);
    buttons(g, mat('#c9a253', { metal: 0.55, rough: 0.35 }), [0.88, 0.97], 0.178, 0, 0.016);
    buildArms(g, fur, skin, 'long', { cuff: denim, fat: true });
  },

  // Вязаный жилет косами поверх белой рубашки с воротничком
  knit_vest(g, item, skin) {
    const shirt = mat(item.accent, { rough: 0.7 });
    box(g, 0.44, 0.48, 0.28, shirt, 0, 1.0, 0, 0.1);
    box(g, 0.47, 0.42, 0.31, cableCloth(item.color), 0, 0.97, 0, 0.06);
    vNeck(g, shirt, 1.18, 1.0, 0.17, 0.157);
    lapels(g, mat(shade(item.color, 0.85), { rough: 0.95 }), 1.18, 1.0, 0.17, 0.157, 0.03);
    box(g, 0.48, 0.05, 0.32, mat(shade(item.color, 0.85), { rough: 0.95 }), 0, 0.785, 0, 0.02);
    for (const s of [-1, 1]) {
      const point = box(g, 0.08, 0.05, 0.02, shirt, s * 0.05, 1.215, 0.15, 0.008);
      point.rotation.z = s * 0.55;
    }
    buildArms(g, shirt, skin, 'long', { cuff: shirt });
  },

  // Неоновая техно-куртка: просторная, с капюшоном за спиной; швы, молния,
  // край и свисающие стропы светятся
  neon(g, item, skin) {
    const cloth = mat(item.color, { rough: 0.68 });
    const line = glow(item.accent, 1.6);
    const pink = glow(item.trim || item.accent, 1.6);
    box(g, 0.53, 0.52, 0.35, cloth, 0, 0.99, 0, 0.1);
    box(g, 0.5, 0.12, 0.33, cloth, 0.02, 0.7, 0, 0.05);
    const hood = sphere(g, 0.5, cloth, 0, 1.28, -0.19, 16);
    hood.scale.set(0.5, 0.3, 0.3);
    const rim = torus(g, 0.15, 0.012, line, 0, 1.27, 0.01);
    rim.rotation.x = Math.PI / 2;
    const z = 0.177;
    box(g, 0.016, 0.56, 0.008, line, 0, 0.94, z, 0.003);
    for (const s of [-1, 1]) {
      const seam = box(g, 0.014, 0.3, 0.008, line, s * 0.12, 1.12, z, 0.003);
      seam.rotation.z = s * -0.7;
      box(g, 0.014, 0.2, 0.008, pink, s * 0.2, 0.85, z, 0.003);
    }
    box(g, 0.51, 0.014, 0.34, pink, 0.02, 0.645, 0, 0.004);
    for (const [x, length] of [[-0.14, 0.2], [0.17, 0.14], [0.05, 0.1]]) {
      box(g, 0.022, length, 0.008, x > 0 ? line : pink, x, 0.64 - length / 2, z - 0.004, 0.003);
    }
    buildArms(g, cloth, skin, 'bell', { cuff: line });
    for (const arm of g.userData.arms) box(arm, 0.012, 0.22, 0.012, pink, 0, -0.15, 0.081, 0.003);
  },

  // Пионерская рубашка: белая, с коротким рукавом, воротником, погончиками
  // и карманами; красный галстук (accent) завязан узлом, на груди значок,
  // на левом рукаве нашивка (trim)
  pioneer(g, item, skin) {
    const cloth = mat(item.color, { rough: 0.8 });
    const fold = mat(shade(item.color, 0.9), { rough: 0.85 });
    const red = mat(item.accent || '#c8302b', { rough: 0.55 });
    const gold = mat('#e2b443', { metal: 0.55, rough: 0.35 });
    const z = 0.152;
    box(g, 0.46, 0.48, 0.3, cloth, 0, 1.0, 0, 0.1);
    box(g, 0.036, 0.4, 0.012, fold, 0, 0.97, z, 0.004);
    buttons(g, mat('#fbfaf6', { rough: 0.3 }), [0.84, 0.93], z + 0.008, 0, 0.012);
    for (const s of [-1, 1]) {
      box(g, 0.11, 0.1, 0.012, cloth, s * 0.12, 1.02, z + 0.002, 0.006);
      box(g, 0.116, 0.03, 0.018, fold, s * 0.12, 1.065, z + 0.006, 0.006);
      box(g, 0.1, 0.018, 0.07, fold, s * 0.17, 1.245, 0, 0.006);
    }
    // Галстук: лента вокруг шеи под воротником, узел и два конца вниз
    const scarf = torus(g, 0.108, 0.024, red, 0, 1.24, 0.004);
    scarf.rotation.x = Math.PI / 2 - 0.12;
    for (const s of [-1, 1]) {
      const point = box(g, 0.1, 0.06, 0.02, cloth, s * 0.065, 1.215, 0.15, 0.008);
      point.rotation.z = s * 0.55;
    }
    // Концы галстука сужаются книзу и чуть расходятся, правый - поверх левого
    for (const [s, length, tilt, dz] of [[-1, 0.22, 0.13, 0], [1, 0.27, -0.07, 0.006]]) {
      const end = place(g, cached('tie-end', () => new THREE.CylinderGeometry(0.036, 0.014, 1, 4, 1).rotateY(Math.PI / 4)),
        red, s * 0.016 + s * length * Math.sin(Math.abs(tilt)) / 2, 1.15 - length / 2, 0.166 + dz);
      end.scale.set(1, length, 0.3);
      end.rotation.z = tilt;
    }
    const knot = box(g, 0.06, 0.06, 0.035, red, 0, 1.165, 0.172, 0.014);
    knot.rotation.z = Math.PI / 4;
    // Сзади из-под воротника свисает уголок галстука
    const corner = cone(g, 0.11, 0.16, red, 0, 1.15, -0.155, 3);
    corner.rotation.set(0, Math.PI, Math.PI);
    corner.scale.z = 0.12;
    // Значок: звёздочка на золотом кружке
    const pin = cylinder(g, 0.026, 0.026, 0.008, gold, 0.125, 1.12, z + 0.006, 14);
    pin.rotation.x = Math.PI / 2;
    const flame = sphere(g, 0.5, red, 0.125, 1.12, z + 0.012, 8);
    flame.scale.set(0.03, 0.03, 0.01);
    buildArms(g, cloth, skin, 'short');
    const patch = box(g.userData.arms[1], 0.012, 0.075, 0.06, mat(item.trim || '#e8a93a', { rough: 0.6 }), 0.079, -0.08, 0, 0.004);
    patch.castShadow = false;
    box(g.userData.arms[1], 0.013, 0.05, 0.035, red, 0.08, -0.08, 0, 0.003);
  },
};

// ------------------------------------------------------------------ наряды: выкройки
//
// Вещи сложнее коробок (платья, накидки, кимоно) шьются из «полотен» -
// гладких поверхностей по сетке. Полотно вокруг тела в каждом ряду имеет
// сечение girth - скруглённый прямоугольник, как у туловища. Длинный верх
// (кимоно, хаори, мантия) раздаётся там, где ниже надето что-то широкое
// (юбка, голенища), - так ничего не протыкает полы (roomy)

const signPow = (v, e) => Math.sign(v) * Math.abs(v) ** e;
const mix = (a, b, t) => a + (b - a) * t;
const frac = (x) => x - Math.floor(x);
// Плавный переход от 0 (x у a) к 1 (x у b); a может быть и больше b
const smoothStep = (a, b, x) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
// Зубцы: n зубцов на отрезке x от 0 до 1 - 0 у основания, 1 на острие
const teeth = (x, n) => 1 - Math.abs(2 * frac(x * n) - 1);
const IDENTITY = new THREE.Matrix4();

// Сечение вокруг тела: скруглённый прямоугольник (суперэллипс) с
// полуосями a (вбок) и b (вперёд-назад). t - угол: 0 - середина спины,
// π/2 - левый бок (+x), π - середина груди. n = 2 - эллипс, больше - ближе
// к прямоугольнику туловища
function girth(t, a, b, n = 2.6) {
  return [a * signPow(Math.sin(t), 2 / n), -b * signPow(Math.cos(t), 2 / n)];
}

// Полотно по сетке nu × nv: at(u, v) → [x, y, z], u и v от 0 до 1 (v -
// сверху вниз). Если u идёт вокруг тела по girth, лицевая сторона -
// снаружи. closed - края u = 0 и u = 1 сшиты (шва посередине спины не
// видно). Форма запоминается по ключу
function surface(key, nu, nv, at, closed = false) {
  return cached(`surface|${key}`, () => {
    const pos = [], uv = [], idx = [];
    for (let j = 0; j <= nv; j++) {
      for (let i = 0; i <= nu; i++) {
        pos.push(...at(i / nu, j / nv));
        uv.push(i / nu, 1 - j / nv);
      }
    }
    for (let j = 0; j < nv; j++) {
      for (let i = 0; i < nu; i++) {
        const a = j * (nu + 1) + i, c = a + nu + 1;
        idx.push(a, a + 1, c, a + 1, c + 1, c);
      }
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setIndex(idx);
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    geometry.computeVertexNormals();
    if (closed) {
      const normal = geometry.getAttribute('normal');
      const n = new THREE.Vector3(), m = new THREE.Vector3();
      for (let j = 0; j <= nv; j++) {
        const a = j * (nu + 1), b = a + nu;
        n.fromBufferAttribute(normal, a).add(m.fromBufferAttribute(normal, b)).normalize();
        normal.setXYZ(a, n.x, n.y, n.z);
        normal.setXYZ(b, n.x, n.y, n.z);
      }
    }
    return geometry;
  });
}

// Полотно вокруг тела: at(u, v) → [t, y, a, b] - угол по girth, высота и
// полуоси сечения. Не closed - полы, которые спереди не сходятся
function shell(key, at, { nu = 48, nv = 16, n = 2.6, closed = true } = {}) {
  return surface(key, nu, nv, (u, v) => {
    const [t, y, a, b] = at(u, v);
    const [x, z] = girth(t, a, b, n);
    return [x, y, z];
  }, closed);
}

// Ряды полотна [y, a, b] через равные шаги по высоте - из опорных рядов
// points (сверху вниз), между ними - по прямой
function rowsFrom(points, count) {
  const top = points[0][0], low = points[points.length - 1][0];
  const rows = [];
  for (let j = 0; j <= count; j++) {
    const y = mix(top, low, j / count);
    let i = 0;
    while (i < points.length - 2 && points[i + 1][0] > y) i++;
    const [y0, a0, b0] = points[i], [y1, a1, b1] = points[i + 1];
    const k = (y0 - y) / (y0 - y1);
    rows.push([y, mix(a0, a1, k), mix(b0, b1, k)]);
  }
  return rows;
}

// Ряд полотна при v от 0 (верхний ряд) до 1 (нижний) - между рядами rows
function rowAt(rows, v) {
  const f = Math.min(1, Math.max(0, v)) * (rows.length - 1);
  const j = Math.min(rows.length - 2, Math.floor(f));
  return rows[j].map((value, i) => mix(value, rows[j + 1][i], f - j));
}

// Ключ формы по рядам: раздавшееся полотно запоминается отдельно
const rowsKey = (rows) => rows.map(([, a, b]) => `${a.toFixed(3)}/${b.toFixed(3)}`).join(',');

// Точки частей фигурки (обувь, низ) в координатах тела: [x, y, z] - все
// вершины, а на длинных рёбрах ещё и точки через каждые 0.02 по высоте. У
// юбки в складку треугольники крупные: по одним вершинам полотно над ней
// раздалось бы не везде, и складки торчали бы между рядами вершин
function pointsOf(...groups) {
  const out = [];
  const a = new THREE.Vector3(), b = new THREE.Vector3();
  for (const group of groups) {
    group.parent.updateMatrixWorld(true);
    const back = group.parent.matrixWorld.clone().invert();
    group.traverse((mesh) => {
      if (!mesh.isMesh) return;
      const matrix = back.clone().multiply(mesh.matrixWorld);
      const position = mesh.geometry.getAttribute('position'), index = mesh.geometry.index;
      const at = (n, v) => v.fromBufferAttribute(position, index ? index.getX(n) : n).applyMatrix4(matrix);
      for (let i = 0; i < position.count; i++) {
        a.fromBufferAttribute(position, i).applyMatrix4(matrix);
        out.push([a.x, a.y, a.z]);
      }
      const corners = index ? index.count : position.count;
      for (let t = 0; t + 2 < corners; t += 3) {
        for (const [i, j] of [[0, 1], [1, 2], [2, 0]]) {
          at(t + i, a);
          at(t + j, b);
          const steps = Math.floor(Math.abs(a.y - b.y) / 0.02);
          for (let k = 1; k < steps; k++) out.push([mix(a.x, b.x, k / steps), mix(a.y, b.y, k / steps), mix(a.z, b.z, k / steps)]);
        }
      }
    });
  }
  return out;
}

// Ряды полотна (сечение girth с показателем n), раздвинутые так, чтобы
// точки pts - что надето ниже - оказались внутри с запасом. Раздаются ряды
// не выше from. Ниже места, где пришлось раздаться, полотно уже не
// сужается, а выше - расходится плавно
function roomy(rows, pts, n, from = Infinity) {
  if (!pts || !pts.length) return rows;
  const k = rows.map(([y, a, b]) => {
    if (y > from) return 1;
    let need = 1;
    for (const [px, py, pz] of pts) {
      if (Math.abs(py - y) > 0.04) continue;
      need = Math.max(need, ((Math.abs(px) / a) ** n + (Math.abs(pz) / b) ** n) ** (1 / n));
    }
    return need > 1 ? need * 1.035 : 1;
  });
  for (let j = 1; j < k.length; j++) if (rows[j][0] <= from) k[j] = Math.max(k[j], k[j - 1]);
  for (let j = k.length - 2; j >= 0; j--) k[j] = Math.max(k[j], 1 + (k[j + 1] - 1) * 0.5);
  return rows.map(([y, a, b], j) => [y, a * k[j], b * k[j]]);
}

// Трубка вдоль кривой толщиной radiusAt(t) (t от 0 до 1 вдоль неё): кант,
// оторочка, пояс, край капюшона. closed - кривая замкнута в кольцо
function tubeAlong(points, radiusAt, { closed = false, segments = 64, radial = 12 } = {}) {
  const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)), closed);
  const frames = curve.computeFrenetFrames(segments, closed);
  const pos = [], nor = [], uv = [], idx = [];
  const n = new THREE.Vector3();
  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    const p = curve.getPointAt(closed && i === segments ? 0 : t);
    const r = radiusAt(t);
    const k = closed && i === segments ? 0 : i;
    for (let j = 0; j <= radial; j++) {
      const a = (j / radial) * Math.PI * 2;
      n.set(0, 0, 0).addScaledVector(frames.normals[k], -Math.cos(a)).addScaledVector(frames.binormals[k], Math.sin(a)).normalize();
      pos.push(p.x + r * n.x, p.y + r * n.y, p.z + r * n.z);
      nor.push(n.x, n.y, n.z);
      uv.push(j / radial, t);
    }
  }
  for (let i = 0; i < segments; i++) {
    for (let j = 0; j < radial; j++) {
      const a = i * (radial + 1) + j, b = a + radial + 1;
      idx.push(a, b, a + 1, b, b + 1, a + 1);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setIndex(idx);
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  return geometry;
}

// Кант по краю полотна: трубка через точки краёв (уже в координатах тела)
function piping(g, key, points, radius, material, closed = false) {
  if (points.length < 2) return null;
  return place(g, cached(`piping|${key}`, () => tubeAlong(points, () => radius, { closed, segments: Math.max(24, points.length * 3) })), material);
}

// Холсты рисунков ткани: каждый рисуется один раз
const canvases = new Map();
function canvasOf(key, width, height, draw) {
  if (!canvases.has(key)) {
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    draw(canvas.getContext('2d'), width, height);
    canvases.set(key, canvas);
  }
  return canvases.get(key);
}

// Ткань с повторяющимся рисунком: repeat - сколько раз рисунок
// укладывается по u и по v. alpha - кружево: где на холсте пусто, там дырка
function fabric(key, width, height, draw, { repeat = [1, 1], rough = 0.85, metal = 0.02, side = THREE.DoubleSide, alpha = false } = {}) {
  const id = `fabric|${key}|${repeat.join(',')}|${rough}|${metal}|${side}|${alpha}`;
  if (!materials.has(id)) {
    const texture = new THREE.CanvasTexture(canvasOf(key, width, height, draw));
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = 4;
    texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
    texture.repeat.set(repeat[0], repeat[1]);
    materials.set(id, new THREE.MeshStandardMaterial({
      map: texture, roughness: rough, metalness: metal, side, ...(alpha ? { alphaTest: 0.5 } : {}),
    }));
  }
  return materials.get(id);
}

// Однотонная ткань, видная только снаружи (FrontSide) или только изнутри
// (BackSide): накидка чёрная снаружи и фиолетовая на изнанке - одна форма,
// два материала
function sided(color, side, rough = 0.8) {
  const key = `sided|${new THREE.Color(color).getHexString()}|${side}|${rough}`;
  if (!materials.has(key)) materials.set(key, new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: 0.02, side }));
  return materials.get(key);
}

// Копия формы, покрашенная по высоте: colorAt(y) → THREE.Color, y - в
// координатах тела (matrix - где форма стоит в теле). Ткань с переходом
// цвета: хаори от белых плеч к синему подолу. key - чем красили (цвета)
function tinted(key, geometry, matrix, colorAt) {
  const where = matrix.elements.map((value) => value.toFixed(3)).join(',');
  return cached(`tint|${key}|${geometry.uuid}|${where}`, () => {
    const copy = geometry.clone();
    const position = copy.getAttribute('position');
    const colors = new Float32Array(position.count * 3);
    const p = new THREE.Vector3();
    for (let i = 0; i < position.count; i++) {
      const c = colorAt(p.fromBufferAttribute(position, i).applyMatrix4(matrix).y);
      colors[i * 3] = c.r;
      colors[i * 3 + 1] = c.g;
      colors[i * 3 + 2] = c.b;
    }
    copy.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    return copy;
  });
}

// Коробка-туловище, на которую рисунок ложится «по кругу»: u - угол вокруг
// тела (0.5 - середина груди, 0 и 1 - середина спины), v - высота от y0 до
// y1. Так шеврон олимпийки обходит грудь, бока и спину одним куском.
// y - где коробка стоит
function wrapped(w, h, d, r, y, y0, y1) {
  return cached(`wrapped|${w}|${h}|${d}|${r}|${y}|${y0}|${y1}`, () => {
    // Копия: общую форму коробки (она в кеше) трогать нельзя
    const source = roundedBox(w, h, d, r);
    const geometry = source.index ? source.toNonIndexed() : source.clone();
    const position = geometry.getAttribute('position'), uv = geometry.getAttribute('uv');
    for (let i = 0; i < position.count; i += 3) {
      const us = [0, 1, 2].map((k) => 0.5 + Math.atan2(position.getX(i + k), position.getZ(i + k)) / (Math.PI * 2));
      // Треугольник через шов на спине: u с одной стороны шва - за единицей
      const across = Math.max(...us) - Math.min(...us) > 0.5;
      for (let k = 0; k < 3; k++) {
        uv.setXY(i + k, across && us[k] < 0.5 ? us[k] + 1 : us[k], (position.getY(i + k) + y - y0) / (y1 - y0));
      }
    }
    return geometry;
  });
}

// Руки без рукавов - кожа и кисть, а рукав пришивается отдельно: sew(arm, s)
// строит его в координатах руки (-y - вниз вдоль руки, s - сторона: s * x
// смотрит наружу). wide - руки разведены чуть шире (широкие рукава, пышная
// юбка)
function sewSleeves(g, skin, sew, wide = false) {
  buildArms(g, null, skin, 'none');
  for (const arm of g.userData.arms) {
    const s = Math.sign(arm.position.x);
    if (wide) arm.rotation.z = s * 0.2;
    arm.updateMatrix();
    sew(arm, s);
  }
}

// ------------------------------------------------------------------ наряды: ткани

// Флис пижамы: мягкий ворс - мелкие завитки вразброс, чуть светлее и темнее
// основы. Рисунок без швов повторяется (repeat) - для полотен, трубок и
// коробок
function plushCloth(color, repeat = [1, 1]) {
  return fabric(`plush|${color}`, 128, 128, (ctx, w, h) => {
    ctx.fillStyle = color;
    ctx.fillRect(0, 0, w, h);
    ctx.lineWidth = 2.2;
    ctx.lineCap = 'round';
    let seed = 5;
    const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < 420; i++) {
      const x = rand() * w, y = rand() * h, turn = rand() * Math.PI * 2, r = 2.2 + rand() * 2;
      ctx.strokeStyle = hex(color, rand() < 0.5 ? 0.9 : 1.07);
      for (const ox of [-w, 0, w]) {
        for (const oy of [-h, 0, h]) {
          ctx.beginPath(); ctx.arc(x + ox, y + oy, r, turn, turn + 3.2); ctx.stroke();
        }
      }
    }
  }, { repeat, rough: 1 });
}

// Полосатые чулки: n полосок цвета a по цвету b поперёк ноги
function stripeCloth(a, b, n) {
  return pattern(`stripes|${a}|${b}|${n}`, 16, 128, (ctx, w, h) => {
    ctx.fillStyle = b;
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = a;
    for (let i = 0; i < n; i++) ctx.fillRect(0, (i * h) / n, w, h / n / 2);
  }, 0.85);
}

// Горностай: белый мех в завитках, по нему - чёрные хвостики
function ermineCloth(repeat) {
  return fabric('ermine', 128, 128, (ctx, w, h) => {
    ctx.fillStyle = '#f6f2ea';
    ctx.fillRect(0, 0, w, h);
    ctx.lineWidth = 2;
    ctx.lineCap = 'round';
    for (let i = 0; i < 200; i++) {
      const x = (i * 37) % w, y = (i * 59 + (i % 5) * 7) % h;
      ctx.strokeStyle = i % 3 ? '#e0d9cd' : '#ffffff';
      for (const ox of [-w, 0, w]) {
        ctx.beginPath(); ctx.arc(x + ox, y, 3, (i % 4) * 1.4, (i % 4) * 1.4 + 3.4); ctx.stroke();
      }
    }
    ctx.fillStyle = '#17151b';
    for (const [x, y] of [[32, 26], [96, 26], [0, 90], [64, 90], [128, 90]]) {
      ctx.beginPath(); ctx.ellipse(x, y, 4.5, 9, 0, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.moveTo(x - 3.5, y + 6); ctx.lineTo(x, y + 18); ctx.lineTo(x + 3.5, y + 6); ctx.fill();
    }
  }, { repeat, rough: 0.95 });
}

// Олимпийка по кругу (wrapped): шеврон - зигзаг вокруг тела, вверху у
// боков и остриём вниз посередине груди и спины: бирюзовая, белая и
// коралловая полосы. На груди справа от молнии - надпись
function windbreakerCloth(color, accent, trim) {
  return fabric(`windbreaker|${color}|${accent}|${trim}`, 512, 256, (ctx, w, h) => {
    ctx.fillStyle = color;
    ctx.fillRect(0, 0, w, h);
    const zig = (x) => 1 - Math.abs(((((x - 128) % 256) + 256) % 256) - 128) / 128;
    const band = (top, thick, fill) => {
      const xs = [-128, 0, 128, 256, 384, 512, 640];
      ctx.fillStyle = fill;
      ctx.beginPath();
      xs.forEach((x, i) => ctx[i ? 'lineTo' : 'moveTo'](x, top + 108 * zig(x)));
      for (const x of [...xs].reverse()) ctx.lineTo(x, top + thick + 108 * zig(x));
      ctx.closePath();
      ctx.fill();
    };
    band(4, 40, accent);
    band(44, 12, '#f7f3ea');
    band(56, 40, trim);
    ctx.fillStyle = '#f7f3ea';
    ctx.font = 'italic 900 11px "Arial Black", Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('LENIVKA', 288, 58);
  }, { rough: 0.45, metal: 0.04, side: THREE.FrontSide });
}

// Рукав олимпийки: те же полосы поперёк у плеча
function windbreakerSleeve(color, accent, trim) {
  return pattern(`windbreaker-sleeve|${color}|${accent}|${trim}`, 32, 256, (ctx, w, h) => {
    ctx.fillStyle = color;
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = accent;
    ctx.fillRect(0, 0, w, 34);
    ctx.fillStyle = '#f7f3ea';
    ctx.fillRect(0, 34, w, 10);
    ctx.fillStyle = trim;
    ctx.fillRect(0, 44, w, 34);
  }, 0.45);
}

// Ткань кимоно: по синему полю белые ветки с цветами, бутонами и
// листиками, кое-где - лепестки. Рисунок без швов: то, что вылезло за
// край холста, продолжается с другой стороны
function kimonoCloth(color, accent, repeat) {
  return fabric(`kimono|${color}|${accent}`, 512, 512, (ctx, w, h) => {
    ctx.fillStyle = color;
    ctx.fillRect(0, 0, w, h);
    let seed = 11;
    const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const branches = [];
    for (let b = 0; b < 8; b++) {
      const x = rand() * w, y = rand() * h, a = rand() * Math.PI * 2, length = 110 + rand() * 90, bend = (rand() - 0.5) * 1.6;
      const pts = [[x, y]];
      for (let i = 1; i <= 10; i++) {
        const angle = a + bend * (i / 10);
        const [px, py] = pts[i - 1];
        pts.push([px + (Math.cos(angle) * length) / 10, py + (Math.sin(angle) * length) / 10]);
      }
      const blooms = [], leaves = [];
      for (let i = 3; i <= 10; i += 2 + Math.floor(rand() * 2)) {
        const [px, py] = pts[i], side = rand() < 0.5 ? -1 : 1;
        const angle = a + bend * (i / 10) + side * (0.7 + rand() * 0.6), reach = 12 + rand() * 14;
        blooms.push([px + Math.cos(angle) * reach, py + Math.sin(angle) * reach, 8 + rand() * 6, rand() * 6, px, py]);
        if (rand() < 0.75) leaves.push([px, py, 13 + rand() * 8, angle - side * 1.3]);
      }
      branches.push({ pts, blooms, leaves });
    }
    const petals = [...Array(16)].map(() => [rand() * w, rand() * h, 3 + rand() * 3, rand() * 6]);
    const flower = (x, y, r, turn) => {
      ctx.fillStyle = accent;
      for (let i = 0; i < 5; i++) {
        const a = turn + (i / 5) * Math.PI * 2;
        ctx.beginPath();
        ctx.ellipse(x + Math.cos(a) * r * 0.55, y + Math.sin(a) * r * 0.55, r * 0.55, r * 0.4, a, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = color;
      ctx.beginPath(); ctx.arc(x, y, r * 0.24, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = accent;
      ctx.beginPath(); ctx.arc(x, y, r * 0.1, 0, Math.PI * 2); ctx.fill();
    };
    const leaf = (x, y, length, angle) => {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(angle);
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.quadraticCurveTo(length * 0.5, -length * 0.34, length, 0);
      ctx.quadraticCurveTo(length * 0.5, length * 0.34, 0, 0);
      ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(length * 0.8, 0); ctx.stroke();
      ctx.restore();
    };
    const paint = (ox, oy) => {
      ctx.strokeStyle = accent;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      for (const { pts, blooms, leaves } of branches) {
        ctx.lineWidth = 3.4;
        ctx.beginPath();
        pts.forEach(([x, y], i) => ctx[i ? 'lineTo' : 'moveTo'](x + ox, y + oy));
        ctx.stroke();
        ctx.lineWidth = 1.8;
        for (const [x, y, , , px, py] of blooms) {
          ctx.beginPath(); ctx.moveTo(px + ox, py + oy); ctx.lineTo(x + ox, y + oy); ctx.stroke();
        }
        for (const [x, y, length, angle] of leaves) leaf(x + ox, y + oy, length, angle);
        for (const [x, y, r, turn] of blooms) flower(x + ox, y + oy, r, turn);
      }
      ctx.fillStyle = accent;
      for (const [x, y, r, turn] of petals) {
        ctx.beginPath(); ctx.ellipse(x + ox, y + oy, r, r * 0.6, turn, 0, Math.PI * 2); ctx.fill();
      }
    };
    for (const ox of [-w, 0, w]) for (const oy of [-h, 0, h]) paint(ox, oy);
  }, { repeat, rough: 0.72 });
}

// Оби: сливочная парча - ромбики и золотые цветочки
function obiCloth(color, repeat) {
  return fabric(`obi|${color}`, 128, 64, (ctx, w, h) => {
    ctx.fillStyle = color;
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = hex(color, 0.88);
    ctx.lineWidth = 1;
    for (let x = -h; x < w + h; x += 16) {
      ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x + h, h); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(x + h, 0); ctx.lineTo(x, h); ctx.stroke();
    }
    ctx.fillStyle = '#c9a04a';
    for (const [x, y] of [[32, 16], [96, 48]]) {
      for (let i = 0; i < 4; i++) {
        const a = (i / 4) * Math.PI * 2 + 0.4;
        ctx.beginPath(); ctx.arc(x + Math.cos(a) * 4, y + Math.sin(a) * 4, 3.4, 0, Math.PI * 2); ctx.fill();
      }
    }
  }, { repeat, rough: 0.55, metal: 0.08 });
}

// Лиф в сборку: частые поперечные складочки
function shirringCloth(color) {
  return pattern(`shirring|${color}`, 32, 128, (ctx, w, h) => {
    ctx.fillStyle = color;
    ctx.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 6) {
      ctx.fillStyle = hex(color, 1.06);
      ctx.fillRect(0, y, w, 1.5);
      ctx.fillStyle = hex(color, 0.5);
      ctx.fillRect(0, y + 3.5, w, 1);
    }
  }, 0.85);
}

// Кружевная кайма: сверху сеточка, снизу фестоны с дырочками
function laceTrim(color, repeat) {
  return fabric(`lace-trim|${color}`, 128, 32, (ctx, w) => {
    ctx.fillStyle = color;
    ctx.fillRect(0, 0, w, 18);
    for (let x = 8; x < w; x += 16) { ctx.beginPath(); ctx.arc(x, 18, 8, 0, Math.PI); ctx.fill(); }
    ctx.globalCompositeOperation = 'destination-out';
    for (let y = 4; y < 16; y += 5) {
      for (let x = (Math.round(y / 5) % 2) * 4; x < w; x += 8) { ctx.beginPath(); ctx.arc(x + 2, y, 1.6, 0, Math.PI * 2); ctx.fill(); }
    }
    for (let x = 8; x < w; x += 16) { ctx.beginPath(); ctx.arc(x, 20, 3, 0, Math.PI * 2); ctx.fill(); }
    ctx.globalCompositeOperation = 'source-over';
  }, { repeat, rough: 0.8, alpha: true });
}

// Колготки в сетку: кожа в чёрных ромбиках
function fishnetCloth(skin) {
  return fabric(`fishnet|${new THREE.Color(skin).getHexString()}`, 64, 64, (ctx, w, h) => {
    ctx.fillStyle = `#${new THREE.Color(skin).getHexString()}`;
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = '#1b191e';
    ctx.lineWidth = 3;
    for (let x = -64; x <= 64; x += 32) {
      ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x + 64, 64); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(x + 64, 0); ctx.lineTo(x, 64); ctx.stroke();
    }
  }, { repeat: [2.5, 9], rough: 0.7, side: THREE.FrontSide });
}

// ------------------------------------------------------------------ наряды: платья, капюшон

// Платья и кимоно - верх, который закрывает и низ: юбки и штаны под ним не
// видны (и не протыкают его). Вместо низа - ноги: голые или в колготках
const DRESSES = new Map([['kimono', 'bare'], ['shirtdress', 'bare'], ['gothic_dress', 'fishnet']]);
const dressLegs = (top) => (top && DRESSES.has(top.style) ? { style: 'legs', tights: DRESSES.get(top.style) } : null);
// Верх ниже бёдер: на картинке вещи нужна почти вся фигурка (isLong). Из
// него спереди открыты (полы не сходятся) - OPEN_FRONT
const OPEN_FRONT = new Set(['mantle', 'haori']);
const LONG_TOPS = new Set([...DRESSES.keys(), ...OPEN_FRONT, 'trench']);

// Край выреза капюшона - полярный угол (от макушки) для азимута theta (0 -
// спереди): надо лбом - высоко, по бокам лица спускается к шее, сзади -
// чуть ниже затылка
function hoodEdge(theta) {
  const side = Math.abs(theta);
  return Math.PI * (0.39 + 0.35 * smoothStep(0.5, 1.25, side) + 0.07 * smoothStep(1.7, 2.8, side));
}

// Точка капюшона (HOOD.outer) - азимут theta, полярный угол polar, lift -
// на сколько над поверхностью
function hoodPoint(theta, polar, lift = 0) {
  const [cx, cy, cz] = HOOD.center, [rx, ry, rz] = HOOD.outer;
  return [cx + (rx + lift) * Math.sin(polar) * Math.sin(theta), cy + (ry + lift) * Math.cos(polar),
    cz + (rz + lift) * Math.sin(polar) * Math.cos(theta)];
}

// Нижний край капюшона - без выреза для лица: у лица - на уровне подбородка
function hoodBottom(theta) {
  return Math.PI * (0.74 + 0.07 * smoothStep(1.7, 2.8, Math.abs(theta)));
}

// Волосы под капюшоном и в вырезе у лица (выше нижнего края, с запасом)
// прижаты внутрь HOOD.inner: пышная причёска не торчит ни сквозь капюшон,
// ни из выреза. Ниже края волосы видны как есть
function tuckUnderHood(p) {
  const [cx, cy, cz] = HOOD.center, [rx, ry, rz] = HOOD.inner;
  const x = (p.x - cx) / rx, y = (p.y - cy) / ry, z = (p.z - cz) / rz;
  const d = Math.hypot(x, y, z);
  if (d <= 1) return false;
  if (Math.acos(Math.max(-1, Math.min(1, y / d))) > hoodBottom(Math.atan2(x, z)) + 0.1) return false;
  p.set(cx + (x / d) * rx, cy + (y / d) * ry, cz + (z / d) * rz);
  return true;
}

// Группа на капюшоне: её +y - ось up (у ушка - наружу), +z - как можно
// ближе к hint (у ушка - вперёд, у пятнышка на мордочке - наружу)
function hoodFrame(head, theta, polar, lift, up, hint) {
  const y = new THREE.Vector3(...up).normalize();
  const z = new THREE.Vector3(...hint).addScaledVector(y, -new THREE.Vector3(...hint).dot(y)).normalize();
  const group = new THREE.Group();
  group.position.set(...hoodPoint(theta, polar, lift));
  group.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(new THREE.Vector3().crossVectors(y, z), y, z));
  head.add(group);
  return group;
}

// Капюшон пижамы «малая панда»: рыжий плюш вокруг головы (HOOD), вырез для
// лица с пушистым краем. Над лицом - мордочка: носик на краю, глазки, белые
// щёчки и брови; сверху - круглые ушки с белым пухом внутри
function pandaHood(head, item) {
  const color = item.color || '#b9672e', white = item.accent || '#f4ede2', dark = item.trim || '#4a2b1c';
  place(head, surface('panda-hood', 72, 22, (u, v) => {
    const theta = Math.PI * (1 - 2 * u);
    return hoodPoint(theta, v * hoodEdge(theta));
  }, true), plushCloth(color, [10, 3]));
  const rim = [];
  for (let i = 0; i < 72; i++) {
    const theta = Math.PI * (1 - (2 * i) / 72);
    rim.push(hoodPoint(theta, hoodEdge(theta), -0.012));
  }
  place(head, cached('panda-hood-rim', () => tubeAlong(rim, (t) => 0.03 + 0.024 * Math.max(0, 1 - Math.abs(t - 0.5) * 3.2) ** 0.7,
    { closed: true, segments: 144, radial: 14 })), plushCloth(color, [2, 30]));
  const center = new THREE.Vector3(...HOOD.center);
  const normal = (theta, polar) => new THREE.Vector3(...hoodPoint(theta, polar)).sub(center).normalize().toArray();
  const front = hoodEdge(0);
  const fluff = mat(white, { rough: 0.95 });
  // Пятнышко на мордочке: сплюснутый шар, лежит на капюшоне
  const spot = (theta, polar, lift, size, material) => {
    const n = normal(theta, polar);
    const frame = hoodFrame(head, theta, polar, lift, [-n[1] * n[0], 1 - n[1] * n[1], -n[1] * n[2]], n);
    sphere(frame, 0.5, material, 0, 0, 0, 12).scale.set(...size);
    return frame;
  };
  spot(0, front - 0.05, 0.05, [0.085, 0.06, 0.06], mat(dark, { rough: 0.4 }));
  for (const s of [-1, 1]) {
    spot(s * 0.24, front - 0.07, 0.03, [0.13, 0.085, 0.05], fluff);
    const eye = spot(s * 0.29, front - 0.2, 0.012, [0.052, 0.058, 0.035], mat('#17120f', { rough: 0.25 }));
    sphere(eye, 0.008, mat('#ffffff', { rough: 0.2 }), -0.008, 0.011, 0.015, 6);
    spot(s * 0.3, front - 0.33, 0.006, [0.09, 0.05, 0.028], fluff);
  }
  // Ушки: стоят на макушке по бокам, чуть разведены наружу
  for (const s of [-1, 1]) {
    const n = normal(s * 0.8, 0.21 * Math.PI);
    const ear = hoodFrame(head, s * 0.8, 0.21 * Math.PI, -0.03, [n[0] + s * 0.15, n[1] + 0.25, n[2]], [0, 0, 1]);
    const outer = sphere(ear, 0.5, plushCloth(color), 0, 0.1, 0, 16);
    outer.scale.set(0.2, 0.25, 0.09);
    const inner = sphere(ear, 0.5, fluff, 0, 0.095, 0.026, 14);
    inner.scale.set(0.125, 0.17, 0.05);
  }
}

// Хвост пижамы: толстый, пушистый, рыжий в тёмных кольцах - свисает до
// пола и загибается кончиком вбок
function pandaTail(g, color, dark) {
  const tail = new THREE.Group();
  tail.position.set(0, 0.62, -0.165);
  g.add(tail);
  const fur = new THREE.Color(color), ring = new THREE.Color(dark);
  const points = [[0, 0, 0], [0.01, -0.06, -0.11], [0.04, -0.17, -0.2], [0.09, -0.3, -0.24], [0.16, -0.385, -0.2], [0.23, -0.395, -0.11], [0.27, -0.34, -0.03]];
  strand(tail, `panda-tail|${color}|${dark}`, points, 0.092, 0.07, vertexMat(0.95), {
    segments: 72, radial: 16, ease: 0.6, colors: (t) => (t > 0.9 || Math.floor(t * 9 + 0.5) % 2 ? ring : fur),
  });
  sphere(tail, 0.07, mat(dark, { rough: 0.95 }), ...points[points.length - 1], 12);
}

// Новые фасоны верха: наряды
Object.assign(TOPS, {
  // Олимпийка из 90-х: просторная нейлоновая куртка, по груди и спине -
  // шеврон бирюзовой, белой и коралловой полос (они же на рукавах),
  // воротник-стойка, белая молния, косые карманы, резинка по низу и на
  // манжетах
  windbreaker(g, item, skin) {
    const accent = item.accent || '#1fb5b0', trim = item.trim || '#ff6f5e';
    const rib = knitCloth(hex(item.color, 0.88));
    place(g, wrapped(0.52, 0.47, 0.35, 0.13, 1.02, 0.785, 1.255), windbreakerCloth(item.color, accent, trim), 0, 1.02, 0);
    box(g, 0.49, 0.08, 0.33, rib, 0, 0.78, 0, 0.035);
    place(g, cached('windbreaker-collar', () => new THREE.CylinderGeometry(0.188, 0.205, 0.08, 36, 1, true, 0.16, Math.PI * 2 - 0.32)),
      sided(item.color, THREE.DoubleSide, 0.45), 0, 1.245, 0);
    const zip = mat('#f7f3ea', { rough: 0.4 });
    box(g, 0.022, 0.5, 0.012, zip, 0, 1.03, 0.176, 0.004);
    box(g, 0.03, 0.04, 0.016, mat('#d9dade', { metal: 0.6, rough: 0.3 }), 0, 1.215, 0.18, 0.005);
    box(g, 0.014, 0.055, 0.008, zip, 0, 1.17, 0.19, 0.003);
    for (const s of [-1, 1]) {
      const pocket = box(g, 0.012, 0.12, 0.008, mat(shade(item.color, 0.62)), s * 0.12, 0.9, 0.176, 0.003);
      pocket.rotation.z = s * 0.42;
    }
    buildArms(g, windbreakerSleeve(item.color, accent, trim), skin, 'long', { cuff: rib, fat: true });
  },

  // Ведьминская мантия к шляпе: чёрный корсаж со шнуровкой, пелерина с
  // зубцами по подолу и фиолетовой изнанкой (застёжка - золотой полумесяц,
  // по пелерине - звёздочки, как на шляпе), рукава-колокола с зубцами
  witch_robe(g, item, skin) {
    const black = item.color || '#25222d', purple = item.accent || '#7b45c9';
    const gold = mat(item.trim || '#e8c25a', { metal: 0.6, rough: 0.3 });
    const cloth = mat(black, { rough: 0.8 });
    const outside = sided(black, THREE.FrontSide), inside = sided(purple, THREE.BackSide, 0.7);
    box(g, 0.46, 0.48, 0.3, cloth, 0, 1.0, 0, 0.1);
    place(g, roundedBox(0.17, 0.3, 0.014, 0.006), lacingCloth(hex(black, 1.06), purple), 0, 0.93, 0.15);
    const point = cone(g, 0.07, 0.08, cloth, 0, 0.735, 0.13, 4);
    point.rotation.x = Math.PI;
    point.scale.z = 0.4;
    // Пелерина: спереди расходится от застёжки, по подолу - зубцы
    const count = 9;
    const rows = rowsFrom([[1.275, 0.16, 0.14], [1.235, 0.32, 0.205], [1.19, 0.405, 0.25], [1.1, 0.448, 0.272], [1.02, 0.47, 0.29]], 8);
    const cape = (u, v) => {
      const d = mix(0.1, 0.45, v);
      const [y, a, b] = rowAt(rows, v);
      return [Math.PI + d + u * (Math.PI * 2 - 2 * d), y - 0.08 * teeth(u, count) * smoothStep(0.45, 1, v), a, b];
    };
    const capelet = shell('witch-capelet', cape, { nu: count * 8, nv: 12, n: 2.5, closed: false });
    place(g, capelet, outside);
    place(g, capelet, inside);
    // Фиолетовый кант по зубцам и по краям выреза
    const rim = [];
    for (let i = 12; i >= 1; i--) rim.push([0, i / 12]);
    for (let i = 0; i <= count * 2; i++) rim.push([i / (count * 2), 1]);
    for (let i = 1; i <= 12; i++) rim.push([1, (13 - i) / 12]);
    piping(g, 'witch-capelet-rim', rim.map(([u, v]) => {
      const [t, y, a, b] = cape(u, v);
      const [x, z] = girth(t, a, b, 2.5);
      return [x, y, z];
    }), 0.011, mat(purple, { rough: 0.6 }));
    for (const [u, v] of [[0.17, 0.72], [0.4, 0.5], [0.62, 0.66], [0.86, 0.55]]) {
      const [t, y, a, b] = cape(u, v);
      const [x, z] = girth(t, a + 0.008, b + 0.008, 2.5);
      sphere(g, 0.018, glow('#ffd86b', 0.8), x, y, z, 6);
    }
    // Застёжка-полумесяц с камешком
    const moon = new THREE.Group();
    moon.position.set(0, 1.2, 0.254);
    g.add(moon);
    for (const s of [-1, 1]) {
      const arc = [];
      for (let i = 0; i <= 6; i++) {
        const a = Math.PI + s * (i / 6) * 2.1;
        arc.push([0.036 * Math.cos(a) + 0.012, 0.036 * Math.sin(a), 0]);
      }
      strand(moon, `witch-moon|${s}`, arc, 0.013, 0.003, gold, { segments: 14, radial: 8 });
    }
    sphere(moon, 0.011, glow(purple, 0.6), 0.016, 0, 0.004, 8);
    sewSleeves(g, skin, (arm) => {
      box(arm, 0.15, 0.26, 0.16, cloth, 0, -0.1, 0, 0.06);
      const bell = shell('witch-bell', (u, v) => [u * Math.PI * 2, mix(-0.2, -0.42, v) - 0.075 * teeth(u + 0.125, 4) * smoothStep(0.4, 1, v),
        mix(0.077, 0.135, v ** 1.3), mix(0.082, 0.142, v ** 1.3)], { nu: 32, nv: 8, n: 2.2 });
      place(arm, bell, outside);
      place(arm, bell, inside);
    }, true);
  },

  // Королевская мантия к короне: алый бархатный плащ до пола с горностаевой
  // оторочкой и пелериной, золотая цепь с медальоном. Под ней - синий
  // камзол с золотой планкой, поясом и баской, кружево на манжетах
  mantle(g, item, skin, below) {
    const red = item.color || '#a3162b', blue = item.accent || '#25408f';
    const gold = mat(item.trim || '#e6bd52', { metal: 0.6, rough: 0.3 });
    const tunic = mat(blue, { rough: 0.6 });
    box(g, 0.47, 0.49, 0.31, tunic, 0, 1.005, 0, 0.1);
    box(g, 0.05, 0.2, 0.012, gold, 0, 0.94, 0.157, 0.004);
    buttons(g, gold, [0.88, 0.94, 1.0], 0.166, 0, 0.013);
    // Баска: короткая юбочка камзола - над широкой юбкой расходится шире
    const peplum = roomy(rowsFrom([[0.83, 0.244, 0.164], [0.71, 0.282, 0.2]], 4), below(), 2.6, 0.84);
    const peplumAt = (u, v) => [u * Math.PI * 2, ...rowAt(peplum, v)];
    const peplumKey = rowsKey(peplum);
    place(g, shell(`mantle-peplum|${peplumKey}`, peplumAt, { nu: 48, nv: 4 }), twoSided(blue, 0.6));
    const hemOf = (at, v, count, lift = 0, n = 2.6) => [...Array(count).keys()].map((i) => {
      const [t, y, a, b] = at(i / count, v);
      const [x, z] = girth(t, a + lift, b + lift, n);
      return [x, y, z];
    });
    piping(g, `mantle-peplum-hem|${peplumKey}`, hemOf(peplumAt, 1, 48), 0.012, gold, true);
    place(g, shell('mantle-belt', (u, v) => [u * Math.PI * 2, mix(0.865, 0.815, v), 0.247, 0.168], { nu: 40, nv: 1 }), gold);
    const buckle = box(g, 0.085, 0.07, 0.02, gold, 0, 0.84, 0.172, 0.012);
    buckle.castShadow = false;
    sphere(g, 0.018, mat('#d1263c', { rough: 0.2, metal: 0.1 }), 0, 0.84, 0.184, 8);
    // Плащ: от плеч до пола, спереди открыт; сверху - за руками, внизу -
    // расходится и чуть волочится сзади; складки к подолу глубже
    const capeRows = roomy(rowsFrom([[1.16, 0.405, 0.25], [0.9, 0.465, 0.33], [0.5, 0.505, 0.42], [0.172, 0.53, 0.47]], 14), below(), 2.5, 0.85);
    const capeKey = rowsKey(capeRows);
    const capeAt = (u, v) => {
      const d = mix(1.78, 1.22, v ** 1.1);
      const t = Math.PI + d + u * (Math.PI * 2 - 2 * d);
      const [y, a, b] = rowAt(capeRows, v);
      const k = 1 + 0.035 * Math.sin(t * 7) * v ** 1.2;
      const [x, z] = girth(t, a * k, b * k, 2.5);
      return [x, y, z - 0.09 * v];
    };
    const cape = surface(`mantle-cape|${capeKey}`, 40, 28, capeAt);
    place(g, cape, sided(red, THREE.FrontSide, 0.62));
    place(g, cape, sided(shade(red, 0.55), THREE.BackSide, 0.75));
    // Горностаевая оторочка: по краям плаща и по подолу
    const edge = [];
    for (let i = 0; i <= 10; i++) edge.push(capeAt(0, mix(0.14, 1, i / 10)));
    for (let i = 1; i < 20; i++) edge.push(capeAt(i / 20, 1));
    for (let i = 10; i >= 0; i--) edge.push(capeAt(1, mix(0.14, 1, i / 10)));
    place(g, cached(`mantle-ermine|${capeKey}`, () => tubeAlong(edge, () => 0.034, { segments: 180, radial: 12 })), ermineCloth([1, 34]));
    // Горностаевая пелерина на плечах
    const capeletRows = rowsFrom([[1.278, 0.16, 0.14], [1.24, 0.33, 0.215], [1.19, 0.408, 0.257], [1.1, 0.452, 0.283], [1.0, 0.48, 0.302]], 10);
    const capeletAt = (u, v) => [u * Math.PI * 2, ...rowAt(capeletRows, v)];
    place(g, shell('mantle-capelet', capeletAt, { nu: 64, nv: 12 }), ermineCloth([7, 1.3]));
    piping(g, 'mantle-capelet-hem', hemOf(capeletAt, 1, 48), 0.022, ermineCloth([1, 20]), true);
    // Золотая цепь по пелерине и медальон с рубином
    for (let i = 0; i <= 14; i++) {
      const s = i / 14;
      const t = mix(Math.PI / 2 + 0.5, Math.PI * 1.5 - 0.5, s);
      const y = 1.19 - 0.075 * Math.sin(Math.PI * s);
      const [, a, b] = rowAt(capeletRows, (1.278 - y) / 0.278);
      const [x, z] = girth(t, a + 0.012, b + 0.012);
      if (i % 2) {
        sphere(g, 0.016, gold, x, y, z, 8);
      } else {
        const plaque = box(g, 0.036, 0.028, 0.012, gold, x, y, z, 0.005);
        plaque.rotation.y = Math.atan2(x, z);
      }
    }
    const [, , medalB] = rowAt(capeletRows, (1.278 - 1.075) / 0.278);
    const medal = cylinder(g, 0.046, 0.046, 0.014, gold, 0, 1.075, medalB + 0.016, 18);
    medal.rotation.x = Math.PI / 2;
    sphere(g, 0.022, mat('#d1263c', { rough: 0.2, metal: 0.1 }), 0, 1.075, medalB + 0.028, 10);
    buildArms(g, tunic, skin, 'long', { cuff: gold });
    for (const arm of g.userData.arms) {
      place(arm, pleatedGeometry(0.074, 0.105, 0.06, 9, 0.12, true), twoSided('#f8f5ee', 0.85), 0, -0.445, 0.005);
    }
  },

  // Кофта пижамы «малая панда»: рыжий плюш, тёмные пушистые рукава
  panda_top(g, item, skin) {
    const color = item.color || '#b9672e', dark = item.accent || '#4a2b1c';
    box(g, 0.52, 0.5, 0.35, plushCloth(color, [2, 2]), 0, 0.995, 0, 0.15);
    const collar = torus(g, 0.14, 0.05, plushCloth(color, [6, 1]), 0, 1.245, 0.005);
    collar.rotation.x = Math.PI / 2;
    box(g, 0.012, 0.38, 0.01, mat(shade(color, 0.78)), 0, 0.99, 0.176, 0.004);
    buildArms(g, plushCloth(dark, [1, 2]), skin, 'long', { cuff: plushCloth(hex(dark, 1.15), [3, 1]), fat: true });
  },
});

// Ткань, перетекающая по высоте от color (белые плечи) к accent (синий
// подол) - хаори. Цвета смешиваются как на картинке (в sRGB): иначе белый
// забивает синий почти до самого подола
function haoriTint(item) {
  const srgb = (value) => new THREE.Color(value).getRGB({ r: 0, g: 0, b: 0 }, THREE.SRGBColorSpace);
  const light = srgb(item.color || '#f5f7f9'), deep = srgb(item.accent || '#1d79b4');
  return (y) => {
    const t = smoothStep(1.24, 0.58, y) ** 0.8;
    return new THREE.Color().setRGB(mix(light.r, deep.r, t), mix(light.g, deep.g, t), mix(light.b, deep.b, t), THREE.SRGBColorSpace);
  };
}

Object.assign(TOPS, {
  // Хаори: лёгкая накидка до середины бедра, спереди не запахнута, с
  // широкими рукавами до середины предплечья. Ткань перетекает от белых плеч
  // к синему подолу; вдоль пол и вокруг шеи - воротник-полоса. Под ней -
  // чёрная футболка (trim)
  haori(g, item, skin, below) {
    const colorAt = haoriTint(item);
    const key = `${item.color}|${item.accent}`;
    const paint = vertexMat(0.82, true);
    box(g, 0.44, 0.48, 0.28, mat(item.trim || '#17171b', { rough: 0.85 }), 0, 1.0, 0, 0.1);
    const n = 3;
    const rows = roomy(rowsFrom([[1.25, 0.236, 0.158], [1.13, 0.268, 0.184], [0.55, 0.276, 0.19]], 14), below(), n, 0.86);
    const rowKey = rowsKey(rows);
    // Полы: у шеи их края у её боков, ниже - на ширине x = ±edge
    const edgeAt = (v) => mix(0.115, 0.078, smoothStep(0, 0.2, v));
    const at = (u, v) => {
      const [y, a, b] = rowAt(rows, v);
      const d = Math.asin(Math.min(1, (edgeAt(v) / a) ** (n / 2)));
      return [Math.PI + d + u * (Math.PI * 2 - 2 * d), y, a, b];
    };
    const point = (u, v, lift = 0) => {
      const [t, y, a, b] = at(u, v);
      const [x, z] = girth(t, a + lift, b + lift, n);
      return [x, y, z];
    };
    place(g, tinted(key, shell(`haori|${rowKey}`, at, { nu: 56, nv: 28, n, closed: false }), IDENTITY, colorAt), paint);
    // Воротник-полоса: от подола вверх по краю полы, вокруг шеи сзади и вниз
    // по другой поле
    const collar = [];
    for (let i = 10; i >= 1; i--) collar.push(point(0, i / 10, 0.004));
    collar.push([-0.13, 1.248, 0.13], [-0.19, 1.25, 0.0], [-0.14, 1.255, -0.14], [0, 1.26, -0.19], [0.14, 1.255, -0.14], [0.19, 1.25, 0.0], [0.13, 1.248, 0.13]);
    for (let i = 1; i <= 10; i++) collar.push(point(1, i / 10, 0.004));
    const band = cached(`haori-collar|${rowKey}`, () => tubeAlong(collar, () => 0.027, { segments: 140, radial: 10 }));
    place(g, tinted(key, band, IDENTITY, colorAt), paint);
    const hem = [];
    for (let i = 0; i <= 24; i++) hem.push(point(i / 24, 1));
    place(g, tinted(key, cached(`haori-hem|${rowKey}`, () => tubeAlong(hem, () => 0.011, { segments: 72, radial: 8 })), IDENTITY, colorAt), paint);
    // Широкие рукава до середины предплечья
    sewSleeves(g, skin, (arm) => {
      const matrix = new THREE.Matrix4().makeTranslation(0, -0.155, -0.01).premultiply(arm.matrix);
      place(arm, tinted(key, roundedBox(0.18, 0.41, 0.28, 0.05), matrix, colorAt), paint, 0, -0.155, -0.01);
    });
  },

  // Кимоно: синее, в белых ветках с цветами, длинное - до щиколоток; запах
  // левой полой поверх правой, ворот крест-накрест с белым подворотничком.
  // Широкий оби (trim) со шнуром и украшением, сзади - большой бант.
  // Рукава широкие, свисают до запястий. Над высокими сапогами и пушистыми
  // уггами подол расходится шире
  kimono(g, item, skin, below) {
    const blue = item.color || '#2f5fae', white = item.accent || '#f7f4ec', obiColor = item.trim || '#ece2c9';
    const n = 2.8;
    const rows = roomy(rowsFrom([[1.275, 0.16, 0.135], [1.235, 0.236, 0.158], [1.15, 0.253, 0.17], [1.0, 0.25, 0.168],
      [0.86, 0.252, 0.17], [0.66, 0.262, 0.18], [0.27, 0.255, 0.178]], 20), below(), n, 0.8);
    const rowKey = rowsKey(rows);
    const vAt = (y) => (rows[0][0] - y) / (rows[0][0] - rows[rows.length - 1][0]);
    const at = (u, v) => [u * Math.PI * 2, ...rowAt(rows, v)];
    // Точка на груди: x и высота y, над тканью на lift
    const front = (x, y, lift = 0) => {
      const [, a, b] = rowAt(rows, vAt(y));
      return [x, y, (b + lift) * Math.max(0, 1 - (Math.abs(x) / (a + lift)) ** n) ** (1 / n)];
    };
    place(g, shell(`kimono|${rowKey}`, at, { nu: 64, nv: 40, n }), kimonoCloth(blue, white, [3, 2]));
    const edge = mat(shade(blue, 0.82), { rough: 0.7 });
    // Подол - мягкий кант
    const hem = [];
    for (let i = 0; i < 48; i++) {
      const [t, y, a, b] = at(i / 48, 1);
      const [x, z] = girth(t, a, b, n);
      hem.push([x, y, z]);
    }
    piping(g, `kimono-hem|${rowKey}`, hem, 0.015, edge, true);
    // Край верхней полы - от пояса до подола, чуть наискось
    piping(g, `kimono-overlap|${rowKey}`, [0.86, 0.7, 0.55, 0.42, 0.29].map((y, i) => front(-0.03 - i * 0.014, y, 0.004)), 0.011, edge);
    // Ворот: белый подворотничок в вырезе и синие канты крест-накрест -
    // левая пола (+x) поверх правой
    vNeck(g, mat(white, { rough: 0.7 }), 1.23, 1.04, 0.2, front(0, 1.12)[2] + 0.002);
    const collar = (s, end) => [[0, 1.262, -0.19], [s * 0.14, 1.256, -0.135], [s * 0.19, 1.25, 0.0], [s * 0.13, 1.235, 0.14],
      front(s * 0.06, 1.15, 0.006), front(end * 0.02, end > 0 ? 1.0 : 1.04, 0.006)];
    piping(g, 'kimono-collar-l', collar(1, -1), 0.024, edge);
    piping(g, 'kimono-collar-r', collar(-1, 1), 0.022, edge);
    piping(g, 'kimono-eri-l', [front(0.105, 1.23, 0.012), front(0.035, 1.14, 0.012), front(-0.015, 1.06, 0.012)], 0.009, mat(white, { rough: 0.7 }));
    piping(g, 'kimono-eri-r', [front(-0.105, 1.23, 0.01), front(-0.035, 1.14, 0.01), front(0, 1.09, 0.01)], 0.009, mat(white, { rough: 0.7 }));
    // Оби - широкий пояс, по нему шнур с украшением
    const obi = obiCloth(obiColor, [3, 1]);
    const obiAt = (u, v) => {
      const y = mix(1.02, 0.86, v);
      const [, a, b] = rowAt(rows, vAt(y));
      return [u * Math.PI * 2, y, a + 0.014, b + 0.014];
    };
    place(g, shell(`kimono-obi|${rowKey}`, obiAt, { nu: 64, nv: 2, n }), obi);
    const ring = (v, lift) => [...Array(48).keys()].map((i) => {
      const [t, y, a, b] = obiAt(i / 48, v);
      const [x, z] = girth(t, a + lift, b + lift, n);
      return [x, y, z];
    });
    const obiEdge = mat(shade(obiColor, 0.85), { rough: 0.6 });
    piping(g, `kimono-obi-top|${rowKey}`, ring(0, 0), 0.009, obiEdge, true);
    piping(g, `kimono-obi-low|${rowKey}`, ring(1, 0), 0.009, obiEdge, true);
    piping(g, `kimono-obijime|${rowKey}`, ring(0.55, 0.006), 0.009, mat('#c99a45', { metal: 0.35, rough: 0.45 }), true);
    const [, , obiB] = obiAt(0.5, 0.55);
    box(g, 0.06, 0.04, 0.025, mat('#d24a5c', { rough: 0.35 }), 0, mix(1.02, 0.86, 0.55), obiB + 0.018, 0.012);
    // Большой бант сзади: две пышные петли, узел и свисающие концы
    const bow = new THREE.Group();
    bow.position.set(0, 0.93, -(obiB + 0.02));
    g.add(bow);
    for (const s of [-1, 1]) {
      // Петля - пышная подушка, уходит в сторону и чуть вверх и назад
      const loop = new THREE.Group();
      loop.position.set(s * 0.06, 0.02, -0.06);
      loop.rotation.set(0, s * 0.3, s * 0.16);
      bow.add(loop);
      box(loop, 0.34, 0.23, 0.1, obi, s * 0.16, 0, 0, 0.085);
      for (const dy of [-0.045, 0.045]) box(loop, 0.24, 0.012, 0.102, obiEdge, s * 0.19, dy, 0, 0.005);
      // Концы свисают из-под узла, чуть врозь
      const tail = box(bow, 0.13, 0.32, 0.034, obi, s * 0.06, -0.19, -0.075, 0.014);
      tail.rotation.z = s * 0.1;
    }
    box(bow, 0.12, 0.17, 0.12, obi, 0, 0.01, -0.09, 0.045);
    box(bow, 0.124, 0.025, 0.124, obiEdge, 0, 0.01, -0.09, 0.008);
    // Рукава: широкие, свисают до запястий
    const sleeve = kimonoCloth(blue, white, [0.85, 1.15]);
    sewSleeves(g, skin, (arm) => {
      place(arm, roundedBox(0.18, 0.5, 0.34, 0.075), sleeve, 0, -0.19, -0.03);
    });
  },

  // Платье-рубашка (голубое): приталенный лиф с воротником, планкой и
  // деревянными пуговицами, пояс на талии, рукава-фонарики с отворотом.
  // Юбка широкая, ниже колен; внизу - волан, пришитый наискось
  shirtdress(g, item, skin) {
    const color = item.color || '#9fbcd9';
    const cloth = mat(color, { rough: 0.88 });
    const fold = mat(shade(color, 0.9), { rough: 0.9 });
    const wood = mat(item.accent || '#8a6548', { rough: 0.5 });
    box(g, 0.45, 0.47, 0.29, cloth, 0, 1.005, 0, 0.1);
    const band = torus(g, 0.165, 0.028, cloth, 0, 1.235, 0.005);
    band.rotation.x = Math.PI / 2;
    for (const s of [-1, 1]) {
      const point = box(g, 0.13, 0.07, 0.018, fold, s * 0.07, 1.2, 0.152, 0.008);
      point.rotation.z = s * 0.6;
    }
    box(g, 0.042, 0.4, 0.012, fold, 0, 0.99, 0.148, 0.004);
    buttons(g, wood, [0.86, 0.94, 1.02, 1.1], 0.156, 0, 0.012);
    box(g, 0.468, 0.055, 0.302, fold, 0, 0.8, 0, 0.022);
    // Юбка: от талии расходится колоколом; шов волана идёт наискось
    const drop = (y) => 0.82 - y;
    const radius = (d) => [0.236 + 0.24 * (1 - (1 - Math.min(1, d / 0.44)) ** 1.3), 0.153 + 0.21 * (1 - (1 - Math.min(1, d / 0.44)) ** 1.3)];
    const seamAt = (t) => 0.53 + 0.075 * Math.cos(t - 0.9);
    const folds = (t, d) => 1 + 0.03 * Math.sin(t * 8) * smoothStep(0, 0.35, d);
    const skirt = shell('shirtdress-skirt', (u, v) => {
      const t = u * Math.PI * 2, y = mix(0.82, seamAt(t), v);
      const [a, b] = radius(drop(y));
      return [t, y, a * folds(t, drop(y)), b * folds(t, drop(y))];
    }, { nu: 72, nv: 12, n: 2.3 });
    const flounce = shell('shirtdress-flounce', (u, v) => {
      const t = u * Math.PI * 2, y = mix(seamAt(t), 0.365 + 0.012 * Math.cos(t - 0.9), v);
      const [a, b] = radius(drop(seamAt(t)));
      const k = folds(t, drop(seamAt(t))) * (1 + 0.14 * v ** 0.8) * (1 + (0.01 + 0.04 * v) * Math.sin(t * 26));
      return [t, y, a * k, b * k];
    }, { nu: 156, nv: 6, n: 2.3 });
    const fabricBoth = twoSided(color, 0.88);
    place(g, skirt, fabricBoth);
    place(g, flounce, fabricBoth);
    const seam = [];
    for (let i = 0; i < 72; i++) {
      const t = (i / 72) * Math.PI * 2;
      const [a, b] = radius(drop(seamAt(t)));
      const [x, z] = girth(t, a * folds(t, drop(seamAt(t))), b * folds(t, drop(seamAt(t))), 2.3);
      seam.push([x, seamAt(t), z]);
    }
    piping(g, 'shirtdress-seam', seam, 0.009, fold, true);
    // Пуговицы планки продолжаются по юбке
    for (const y of [0.74, 0.66]) {
      const [, b] = radius(drop(y));
      sphere(g, 0.012, wood, 0, y, b * folds(Math.PI, drop(y)) + 0.006, 8);
    }
    sewSleeves(g, skin, (arm) => {
      const puff = sphere(arm, 0.5, cloth, 0, -0.075, 0, 16);
      puff.scale.set(0.2, 0.25, 0.21);
      cylinder(arm, 0.083, 0.087, 0.05, fold, 0, -0.19, 0, 18);
    }, true);
  },

  // Готическое платье: чёрное, плечи открыты - двойная оборка с кружевом
  // по краю; лиф в сборку, рукава-колокола с кружевными манжетами, ремень
  // с пряжкой-сердцем и цепочкой, короткая юбка-солнце с кружевом. Ноги -
  // в колготках в сетку (DRESSES)
  gothic_dress(g, item, skin) {
    const black = item.color || '#1d1b21', laceColor = item.accent || '#2c2a31';
    const silver = mat(item.trim || '#c7c9cf', { metal: 0.7, rough: 0.25 });
    const cloth = twoSided(black, 0.8);
    box(g, 0.45, 0.48, 0.29, mat(skin), 0, 1.0, 0, 0.1);
    box(g, 0.462, 0.37, 0.302, shirringCloth(black), 0, 0.955, 0, 0.09);
    // Оборка с открытыми плечами: два яруса, по краю - кружево
    for (const [top, low, a0, a1, b0, b1, key] of [[1.188, 1.03, 0.392, 0.452, 0.176, 0.24, 'low'], [1.192, 1.095, 0.388, 0.428, 0.172, 0.208, 'up']]) {
      const k = (t, v) => 1 + (0.012 + 0.03 * v) * Math.sin(t * 22);
      const at = (u, v) => {
        const t = u * Math.PI * 2;
        return [t, mix(top, low, v), mix(a0, a1, v) * k(t, v), mix(b0, b1, v) * k(t, v)];
      };
      place(g, shell(`goth-frill-${key}`, at, { nu: 132, nv: 4, n: 2.4 }), cloth);
      place(g, shell(`goth-frill-lace-${key}`, (u, v) => {
        const t = u * Math.PI * 2;
        return [t, mix(low + 0.004, low - 0.034, v), (a1 + 0.006 * v) * k(t, 1), (b1 + 0.006 * v) * k(t, 1)];
      }, { nu: 132, nv: 1, n: 2.4 }), laceTrim(laceColor, [22, 1]));
    }
    const elastic = [];
    for (let i = 0; i < 48; i++) {
      const [x, z] = girth((i / 48) * Math.PI * 2, 0.384, 0.166, 2.4);
      elastic.push([x, 1.19, z]);
    }
    piping(g, 'goth-elastic', elastic, 0.02, mat(black, { rough: 0.8 }), true);
    // Юбка-солнце до середины бедра, по подолу - кружево
    const fold = (t, v) => 1 + 0.045 * Math.sin(t * 9) * smoothStep(0.05, 0.6, v);
    const skirtAt = (u, v) => {
      const t = u * Math.PI * 2;
      return [t, mix(0.815, 0.5, v), mix(0.236, 0.37, v ** 0.85) * fold(t, v), mix(0.155, 0.32, v ** 0.85) * fold(t, v)];
    };
    place(g, shell('goth-skirt', skirtAt, { nu: 72, nv: 12, n: 2.3 }), cloth);
    place(g, shell('goth-skirt-lace', (u, v) => {
      const t = u * Math.PI * 2;
      return [t, mix(0.505, 0.462, v), (0.37 + 0.008 * v) * fold(t, 1), (0.32 + 0.008 * v) * fold(t, 1)];
    }, { nu: 72, nv: 1, n: 2.3 }), laceTrim(laceColor, [26, 1]));
    // Ремень: чёрная кожа, пряжка-сердце, от неё к боку - цепочка
    place(g, shell('goth-belt', (u, v) => [u * Math.PI * 2, mix(0.845, 0.79, v), 0.243, 0.161], { nu: 40, nv: 1 }), mat('#121015', { rough: 0.4, metal: 0.05 }));
    const heart = [];
    for (let i = 0; i < 32; i++) {
      const a = (i / 32) * Math.PI * 2;
      heart.push([0.0024 * 16 * Math.sin(a) ** 3, 0.817 + 0.0024 * (13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a)), 0.172]);
    }
    piping(g, 'goth-heart', heart, 0.0065, silver, true);
    for (let i = 0; i < 13; i++) {
      const s = i / 12;
      const x = mix(0.02, 0.205, s), y = 0.79 - 0.1 * Math.sin(Math.PI * s) * (1 - 0.2 * s);
      const v = (0.815 - y) / 0.315;
      const a = mix(0.236, 0.37, v ** 0.85), b = mix(0.155, 0.32, v ** 0.85);
      const z = b * Math.max(0, 1 - (x / a) ** 2.3) ** (1 / 2.3) + 0.014;
      const link = torus(g, 0.011, 0.0032, silver, x, y, z);
      link.rotation.set(i % 2 ? 0 : Math.PI / 2, 0.5, 0.6);
    }
    // Рукава-колокола с кружевными манжетами
    sewSleeves(g, skin, (arm) => {
      box(arm, 0.14, 0.27, 0.15, mat(black, { rough: 0.8 }), 0, -0.1, 0, 0.06);
      place(arm, shell('goth-bell', (u, v) => [u * Math.PI * 2, mix(-0.2, -0.42, v), mix(0.074, 0.14, v ** 1.3), mix(0.078, 0.145, v ** 1.3)],
        { nu: 32, nv: 8, n: 2.2 }), cloth);
      place(arm, shell('goth-bell-lace', (u, v) => [u * Math.PI * 2, mix(-0.416, -0.458, v), 0.14 + 0.01 * v, 0.145 + 0.01 * v],
        { nu: 32, nv: 1, n: 2.2 }), laceTrim(laceColor, [7, 1]));
    }, true);
  },
});

// Новые фасоны низа: наряды
Object.assign(BOTTOMS, {
  // Ноги под платьем (DRESSES): голые или в колготках в сетку
  legs(g, item, skin) {
    bareLegs(g, item.tights === 'fishnet' ? fishnetCloth(skin) : mat(skin), 0.8, 0.25);
  },

  // Ведьминская юбка: чёрная, подол - острыми лоскутами, из-под них -
  // фиолетовая нижняя юбка; полосатые чулки и кушак с золотой пряжкой
  witch_skirt(g, item, skin) {
    const black = item.color || '#25222d', purple = item.accent || '#7b45c9';
    const stockings = stripeCloth(purple, hex(black, 1.15), 7);
    for (const s of [-1, 1]) box(g, 0.15, 0.5, 0.17, stockings, s * 0.11, 0.5, 0, 0.05);
    const layer = (key, top, hem, a, b, phase, depth) => shell(key, (u, v) => [u * Math.PI * 2,
      mix(top, hem, v) - depth * teeth(u + phase, 9) * smoothStep(0.4, 1, v), mix(0.237, a, v ** 0.9), mix(0.157, b, v ** 0.9)],
    { nu: 72, nv: 10, n: 2.4 });
    place(g, layer('witch-petticoat', 0.8, 0.53, 0.345, 0.29, 0.5 / 9, 0.07), twoSided(purple, 0.75));
    place(g, layer('witch-skirt', 0.815, 0.56, 0.375, 0.315, 0, 0.13), twoSided(black, 0.8));
    belt(g, mat(purple, { rough: 0.7 }), mat(item.trim || '#e8c25a', { metal: 0.6, rough: 0.3 }), 0.8, 0.49);
  },

  // Королевские брюки: белые, с золотыми лампасами; пояс с золотой
  // пряжкой и рубином
  royal_pants(g, item, skin, low) {
    const cloth = mat(item.color || '#f3eee4', { rough: 0.75 });
    const gold = mat(item.accent || '#e6bd52', { metal: 0.6, rough: 0.3 });
    for (const s of [-1, 1]) {
      const x = s * 0.112;
      leg(g, 0.19, 0.79, 0.26, 0.22, cloth, x, 0.06, low);
      const bottom = Math.max(0.28, low);
      if (0.77 - bottom > 0.02) box(g, 0.012, 0.77 - bottom, 0.032, gold, x + s * 0.095, (0.77 + bottom) / 2, 0, 0.004);
    }
    belt(g, mat(item.trim || '#7a1424', { rough: 0.5 }), null, 0.79, 0.47);
    box(g, 0.075, 0.06, 0.02, gold, 0, 0.79, 0.16, 0.01);
    sphere(g, 0.016, mat('#d1263c', { rough: 0.2, metal: 0.1 }), 0, 0.79, 0.172, 8);
  },

  // Спортивные штаны 90-х к олимпийке: нейлоновые, свободные, по боку -
  // бирюзовая, белая и коралловая полоски; резинка на поясе (со шнурком)
  // и у щиколоток
  trackpants(g, item, skin, low) {
    const nylon = mat(item.color, { rough: 0.48, metal: 0.04 });
    const rib = knitCloth(hex(item.color, 0.88));
    const hem = low || 0.315;
    for (const s of [-1, 1]) {
      const x = s * 0.115;
      leg(g, 0.2, 0.79, hem, 0.23, nylon, x, 0.07);
      for (const [color, z] of [[item.accent || '#1fb5b0', -0.025], ['#f7f3ea', 0], [item.trim || '#ff6f5e', 0.025]]) {
        if (0.77 - hem > 0.02) box(g, 0.01, 0.77 - hem, 0.022, mat(color, { rough: 0.5 }), x + s * 0.1, (0.77 + hem) / 2, z, 0.003);
      }
      if (!low) box(g, 0.18, 0.065, 0.21, rib, x, 0.285, 0, 0.028);
    }
    box(g, 0.47, 0.08, 0.31, rib, 0, 0.785, 0, 0.03);
    for (const s of [-1, 1]) {
      const cord = cylinder(g, 0.007, 0.007, 0.1, mat('#f7f3ea'), s * 0.03, 0.72, 0.162, 6);
      cord.rotation.z = s * 0.12;
      sphere(g, 0.013, mat('#f7f3ea'), s * 0.036, 0.668, 0.163, 6);
    }
  },

  // Штаны пижамы «малая панда»: рыжие, от колен - тёмные, широкие и
  // пушистые. Сзади - полосатый хвост (если в слоте «Хвост» ничего нет);
  // он - своей частью, не штанина
  panda_pants(g, item, skin, low, tail) {
    const color = item.color || '#b9672e', dark = item.accent || '#4a2b1c';
    for (const s of [-1, 1]) {
      const x = s * 0.115;
      leg(g, 0.215, 0.79, 0.5, 0.245, plushCloth(color, [1, 1.5]), x, 0.08, low);
      leg(g, 0.21, 0.52, 0.26, 0.24, plushCloth(dark, [1, 1.3]), x, 0.08, low);
    }
    box(g, 0.5, 0.13, 0.335, plushCloth(color, [2, 0.6]), 0, 0.745, 0, 0.06);
    if (!tail) pandaTail(part(g.parent, 'pants_tail'), color, dark);
  },
});

// Туловище от 0.76 до 1.24. below() - точки того, что надето ниже (обувь и
// низ, см. pointsOf): длинный верх их обходит
function buildTop(g, item, skin, below = () => []) {
  const color = item ? item.color : '#4f7fe0';
  const accent = item && item.accent ? item.accent : shade(color, 1.35);
  const style = item ? item.style : 'tshirt';
  const torsoY = 1.0;
  if (TOPS[style]) {
    TOPS[style](g, item, skin, below);
  } else if (style === 'bare') {
    // Манекен: гладкое туловище без одежды
    box(g, 0.44, 0.48, 0.29, mat(skin, { rough: 0.35 }), 0, torsoY, 0, 0.12);
    buildArms(g, null, skin, 'none');
  } else if (style === 'jacket') {
    box(g, 0.44, 0.48, 0.28, mat(accent), 0, torsoY, 0, 0.1);
    for (const s of [-1, 1]) {
      box(g, 0.2, 0.5, 0.3, mat(color), s * 0.13, torsoY, 0, 0.08);
      const lapel = box(g, 0.08, 0.2, 0.02, mat(shade(color, 0.8)), s * 0.07, 1.14, 0.155, 0.01);
      lapel.rotation.z = s * -0.35;
    }
    buildArms(g, color, skin, 'long');
  } else if (style === 'cloud') {
    // Худи-облачко: свободное, короткое и нараспашку, под ним майка
    // цвета accent. Рукава-фонарики, большой капюшон, две тёмные завязки
    // и чокер на шее
    const cloth = cloudCloth(color);
    box(g, 0.4, 0.47, 0.27, mat(accent), 0, torsoY, 0, 0.1);
    box(g, 0.54, 0.42, 0.13, cloth, 0, 1.04, -0.1, 0.06);
    for (const s of [-1, 1]) box(g, 0.15, 0.43, 0.34, cloth, s * 0.205, 1.035, 0.005, 0.07);
    const hood = sphere(g, 0.5, cloth, 0, 1.21, -0.19, 16);
    hood.scale.set(0.5, 0.24, 0.3);
    const tie = mat('#3b3e4b', { rough: 0.6 });
    for (const s of [-1, 1]) {
      const band = box(g, 0.055, 0.25, 0.025, tie, s * 0.06, 1.1, 0.17, 0.012);
      band.rotation.z = s * 0.12;
      sphere(g, 0.032, tie, s * 0.075, 0.97, 0.172, 8);
    }
    const choker = torus(g, 0.088, 0.017, mat('#24222a', { rough: 0.45 }), 0, 1.27, 0);
    choker.rotation.x = Math.PI / 2;
    buildArms(g, cloth, skin, 'puffy');
  } else {
    box(g, style === 'tank' ? 0.42 : 0.46, 0.48, 0.3, mat(color), 0, torsoY, 0, 0.11);
    if (style === 'hoodie') {
      // Капюшон за шеей, карман-кенгуру и шнурки
      const hood = torus(g, 0.16, 0.07, mat(shade(color, 0.88)), 0, 1.24, -0.1);
      hood.rotation.x = Math.PI / 2 + 0.35;
      box(g, 0.3, 0.13, 0.03, mat(shade(color, 0.85)), 0, 0.86, 0.15, 0.02);
      for (const s of [-1, 1]) cylinder(g, 0.012, 0.012, 0.16, mat('#f4f1ea'), s * 0.06, 1.12, 0.155, 6);
      buildArms(g, color, skin, 'long');
    } else if (style === 'sweater') {
      box(g, 0.47, 0.08, 0.31, mat(accent), 0, 1.04, 0, 0.03);
      for (let i = -2; i <= 2; i++) box(g, 0.035, 0.035, 0.01, mat(color), i * 0.08, 1.04, 0.158, 0.005);
      const collar = torus(g, 0.1, 0.035, mat(shade(color, 0.8)), 0, 1.24, 0);
      collar.rotation.x = Math.PI / 2;
      buildArms(g, color, skin, 'long');
    } else if (style === 'tank') {
      buildArms(g, null, skin, 'none');
    } else {
      buildArms(g, color, skin, 'short');
    }
  }
  // Шея
  cylinder(g, 0.085, 0.09, 0.12, mat(skin), 0, 1.28, 0, 16);
}

// ------------------------------------------------------------------ голова

// Часть фигурки - своей группой с userData.part: причёску под шапкой можно
// прижать (tuck), а тесты проверяют, что вещи не протыкают друг друга
function part(parent, name) {
  const group = new THREE.Group();
  group.userData.part = name;
  parent.add(group);
  return group;
}

function buildHead(g, look, colors) {
  const head = new THREE.Group();
  head.position.set(0, HEAD_Y, 0);
  g.add(head);

  const shape = new THREE.Group();
  shape.scale.set(1, HEAD_SQUASH, 0.97);
  head.add(shape);
  sphere(shape, R, mat(colors.skin), 0, 0, 0, 20);
  const hat = look.headwear;
  // Ушки, которые видно: под некоторыми уборами и украшениями они прячутся (EARS_HIDDEN)
  const hides = (item) => Boolean(item && EARS_HIDDEN[earKind(look.ears)].has(item.style));
  const ears = look.ears && !hides(hat) && !hides(look.head_extra) ? look.ears : null;
  // Обычные уши - если на их месте нет эльфийских
  if (!ears || earKind(ears) !== 'elf') {
    const plain = part(head, 'plain_ears');
    for (const s of [-1, 1]) sphere(plain, 0.075, mat(colors.skin), s * R * 0.97, -0.03, -0.01, 8);
  }

  const eyes = look.eyes ? look.eyes.style : 'round';
  const faceMaterial = new THREE.MeshStandardMaterial({
    map: faceTexture(eyes, colors.eye, colors.hair), transparent: true, roughness: 0.6, depthWrite: false,
  });
  const face = new THREE.Mesh(
    cached('face', () => new THREE.SphereGeometry(R * 1.004, 40, 24, Math.PI / 2 - FACE_PHI, FACE_PHI * 2, FACE_THETA0, FACE_THETA)),
    faceMaterial,
  );
  face.renderOrder = 1;
  shape.add(face);
  // Глаза закрываются сменой картинки лица - см. setEyesClosed(). Материал
  // берём у самого лица: его могли заменить копией (двойник в мини-игре)
  g.userData.eyesClosed = false;
  g.userData.closeEyes = (closed) => {
    face.material.map = faceTexture(eyes, colors.eye, colors.hair, closed);
  };
  g.userData.face = face;
  g.userData.eyes = eyes;
  // «Счастливые» глаза-дужки и так почти закрыты - им моргать незачем,
  // а под очками и повязкой глаз не видно
  g.userData.blinks = eyes !== 'happy' && !EYEWEAR.has(eyes);
  if (EYEWEAR.has(eyes)) buildEyewear(part(head, 'eyewear'), look.eyes);

  buildNose(head, look.nose, colors.skin);
  const covered = Boolean(hat && COVERING.has(hat.style));
  const crowned = Boolean(hat && CROWNING.has(hat.style));
  const hairStyle = look.hair ? look.hair.style : 'short';
  // Рожки и ушки из макушки - верхние шипы «торчком» их бы спрятали
  const topEars = Boolean(ears && TOP_EARS.has(earKind(ears)));
  const crowded = !covered && (topEars || Boolean(look.head_extra && look.head_extra.style === 'horns'));
  // Причёска под шапкой прижимается внутрь (tuck). Лента красной банданы
  // ложится по самой причёске - правило для неё считается по волосам
  // (bandFit); с ушками на макушке лента впереди них, с рожками - позади
  const hair = part(head, 'hair');
  buildHair(hair, hairStyle, colors.hair, { covered, crowned, crowded, colors });
  const horns = Boolean(look.head_extra && look.head_extra.style === 'horns');
  const way = BAND_WAYS[topEars ? 'ears' : horns ? 'horns' : 'plain'];
  const rule = hat && HAT_TUCK[hat.style] && (HAT_TUCK[hat.style].band ? bandFit(hair, way) : HAT_TUCK[hat.style]);
  if (rule) tuck(hair, rule);
  // Ушки растут из-под волос: из пышной причёски - выше (earLift)
  const earsTop = ears ? buildEars(part(head, 'ears'), ears, colors, hair) : -Infinity;
  const headwear = hat ? part(head, 'headwear') : null;
  if (hat) buildHeadwear(headwear, hat, colors, look.hair ? hairStyle : 'bald', look.head_extra, topEars, rule);
  // Рожки тоже растут из головы - под шапкой их не видно. Нимб парит над
  // ушками на макушке и над узлом красной банданы (на пышной причёске он высоко)
  const extra = look.head_extra;
  if (extra && !(covered && extra.style === 'horns')) {
    const knotTop = hat && hat.style === 'bandana' ? topOver(head, headwear) : -Infinity;
    buildHeadExtra(part(head, 'head_extra'), extra, hat, g, hairStyle, Math.max(topEars ? earsTop : -Infinity, knotTop));
  }
}

// Докуда поднимается группа над центром головы (по вершинам)
function topOver(head, group) {
  head.updateWorldMatrix(true, true);
  return new THREE.Box3().setFromObject(group, true).max.y - head.matrixWorld.elements[13];
}

// Прижимает волосы под головной убор (rule - из HAT_TUCK): точки, которые
// вышли бы сквозь него, сдвигаются внутрь. Меняются копии геометрий - общие
// (cached) не трогаются, а копии тоже кешируются
const tuckPoint = new THREE.Vector3();
function tuck(group, rule) {
  group.updateMatrixWorld(true);
  const toGroup = group.matrixWorld.clone().invert();
  const meshes = [];
  group.traverse((object) => { if (object.isMesh) meshes.push(object); });
  for (const mesh of meshes) {
    const local = toGroup.clone().multiply(mesh.matrixWorld);
    const key = `tuck|${JSON.stringify(rule)}|${mesh.geometry.uuid}|${local.elements.map((v) => v.toFixed(4)).join(',')}`;
    const source = mesh.geometry;
    mesh.geometry = cached(key, () => {
      const back = local.clone().invert();
      const geometry = source.clone();
      const position = geometry.getAttribute('position');
      for (let i = 0; i < position.count; i++) {
        tuckPoint.fromBufferAttribute(position, i).applyMatrix4(local);
        if (!tuckInside(tuckPoint, rule)) continue;
        tuckPoint.applyMatrix4(back);
        position.setXYZ(i, tuckPoint.x, tuckPoint.y, tuckPoint.z);
      }
      return geometry;
    });
  }
}

// Точка p (в координатах головы) под убором? Если нет - сдвигает её внутрь
// и возвращает true
function tuckInside(p, rule) {
  if (rule.hood) return tuckUnderHood(p);
  if (rule.kerchief) return tuckUnderKerchief(p);
  if (rule.band) return tuckUnderBand(p, rule);
  if (rule.brim !== undefined) {
    const limit = rule.brim - brimDrop(rule.droop, Math.hypot(p.x, p.z));
    if (p.y <= limit) return false;
    p.y = limit;
    return true;
  }
  const [cy, radius, squash] = rule.dome;
  if (p.y < rule.from) return false;
  const dy = (p.y - cy) / squash;
  const distance = Math.hypot(p.x, dy, p.z);
  if (distance <= radius) return false;
  const k = radius / distance;
  p.set(p.x * k, cy + dy * k * squash, p.z * k);
  return true;
}

// ------------------------------------------------------------------ ушки

// Фасон ушек: неизвестный строится кошачьими
const earKind = (item) => (EARS_HIDDEN[item.style] ? item.style : 'cat');

// Насколько ушко выдвигается из пышной причёски. Ушко растёт из головы:
// корень root, ось axis (единичная, от корня к кончику). Сначала ищется,
// какой кусок ушка ушёл бы в волосы: лучи вдоль оси - снаружи к корню, по
// всему основанию ушка (across - поперёк ушка, base - полуширина и
// полутолщина основания), до первой встречи с волосами. Из пяти лучей
// берётся самый глубокий: завитки вокруг корня закрывают ушко так же, как
// гладкие волосы. Но не глубже самого мелкого луча плюс 0.06 - шип,
// торчащий над остальными волосами, не в счёт. Всё, что глубже deep, ушко
// выдвигается вдоль оси: из афро его торчит столько же, сколько из
// короткой стрижки. Запоминается по ушку и формам причёски (они общие -
// cached)
const earRay = new THREE.Raycaster();
const earLifts = new Map();
function earLift(hair, key, root, axis, across, base, deep) {
  const meshes = [];
  hair.traverse((object) => { if (object.isMesh) meshes.push(object); });
  if (!meshes.length) return 0;
  const id = `${key}|${meshes.map((mesh) => mesh.geometry.uuid).join(',')}`;
  if (!earLifts.has(id)) {
    hair.updateWorldMatrix(true, true);
    const toWorld = hair.matrixWorld, toHair = toWorld.clone().invert();
    const depth = new THREE.Vector3().crossVectors(axis, across).normalize();
    const inward = axis.clone().negate().transformDirection(toWorld);
    const buried = [];
    for (const [a, b] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const start = root.clone().addScaledVector(across, a * base[0]).addScaledVector(depth, b * base[1]);
      earRay.set(start.clone().addScaledVector(axis, 1.5).applyMatrix4(toWorld), inward);
      const hit = earRay.intersectObjects(meshes, false)[0];
      buried.push(hit ? Math.max(0, hit.point.applyMatrix4(toHair).sub(start).dot(axis)) : 0);
    }
    const deepest = Math.min(Math.max(...buried), Math.min(...buried) + 0.06);
    earLifts.set(id, Math.max(0, deepest - deep));
  }
  return earLifts.get(id);
}

// Лепесток ушка вдоль +y от from до to. В сечении - эллипс с полуосями
// width(u) по x и width(u) * flat по z (u = 0 у корня, 1 у кончика), его
// середина - spine(y) → [x, z]: так ушко изгибается
function earBlade(key, from, to, width, flat, spine = () => [0, 0]) {
  return cached(`ear|${key}`, () => {
    const steps = 24, radial = 16;
    const points = [];
    const pole = (y) => { const [x, z] = spine(y); points.push(x, y, z); };
    pole(from);
    for (let i = 1; i < steps; i++) {
      const u = i / steps, y = from + (to - from) * u, w = width(u);
      const [x, z] = spine(y);
      for (let j = 0; j < radial; j++) {
        const a = (j / radial) * Math.PI * 2;
        points.push(x + Math.cos(a) * w, y, z + Math.sin(a) * w * flat);
      }
    }
    pole(to);
    const ring = (i) => 1 + (i - 1) * radial;
    const top = points.length / 3 - 1, last = ring(steps - 1);
    const index = [];
    for (let j = 0; j < radial; j++) {
      const k = (j + 1) % radial;
      index.push(0, ring(1) + j, ring(1) + k, last + j, top, last + k);
      for (let i = 1; i < steps - 1; i++) {
        const a = ring(i) + j, b = ring(i) + k, c = ring(i + 1) + j, d = ring(i + 1) + k;
        index.push(a, d, b, a, c, d);
      }
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setIndex(index);
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
    geometry.computeVertexNormals();
    return geometry;
  });
}

// Ушко-лепесток на стороне s: группа с началом в корне ушка, её +y - вдоль
// оси ушка, +z - лицевая сторона (как можно ближе к face). Задаётся левое
// ушко (+x), правое - его отражение. Из пышной причёски ушко выдвигается
// вдоль оси (earLift)
function earOn(head, hair, key, s, { root, axis, face, base, deep }) {
  const y = new THREE.Vector3(...axis).normalize();
  const f = new THREE.Vector3(...face);
  const z = f.addScaledVector(y, -f.dot(y)).normalize();
  const x = new THREE.Vector3().crossVectors(y, z);
  const mirror = (v) => new THREE.Vector3(s * v.x, v.y, v.z);
  const lift = earLift(hair, `${key}|${s}`, mirror(new THREE.Vector3(...root)), mirror(y), mirror(x), base, deep);
  const side = new THREE.Group();
  side.scale.x = s;
  head.add(side);
  const ear = new THREE.Group();
  ear.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z));
  ear.position.set(...root).addScaledVector(y, lift);
  side.add(ear);
  return ear;
}

// Кошачьи ушки - в цвет волос, внутри розовые (accent): сплющенные конусы,
// чуть развёрнутые наружу
function catEars(head, item, colors, hair) {
  const outer = mat(colors.hair, { rough: 0.85 });
  const inner = mat(item.accent || '#ffb3c6', { rough: 0.9 });
  for (const s of [-1, 1]) {
    const ear = new THREE.Group();
    ear.rotation.set(-0.12, s * 0.2, s * -0.42);
    const axis = new THREE.Vector3(0, 1, 0).applyEuler(ear.rotation);
    const across = new THREE.Vector3(1, 0, 0).applyEuler(ear.rotation);
    const at = new THREE.Vector3(s * 0.245, 0.31, -0.03);
    const lift = earLift(hair, `cat|${s}`, at.clone().addScaledVector(axis, -0.035), axis, across, [0.08, 0.04], 0.11);
    ear.position.copy(at).addScaledVector(axis, lift);
    head.add(ear);
    const o = cone(ear, 0.14, 0.27, outer, 0, 0.1, 0, 18);
    o.scale.z = 0.5;
    const i = cone(ear, 0.085, 0.18, inner, 0, 0.075, 0.035, 18);
    i.scale.z = 0.3;
  }
}

// Заячьи ушки: длинные, из макушки, чуть разведены в стороны и отогнуты
// назад. В цвет волос, внутри розовые (accent). Узкие у корня, шире всего
// выше середины, кончик круглый
const RABBIT = { length: 0.5, wide: 0.085, flat: 0.36, bend: 0.13 };
const rabbitWidth = (u) => (u < 0.6 ? 0.62 + 0.38 * Math.sin((u / 0.6) * Math.PI / 2) : Math.sqrt(Math.max(0, 1 - ((u - 0.6) / 0.4) ** 2)));

function rabbitEars(head, item, colors, hair) {
  const { length, wide, flat, bend } = RABBIT;
  const outer = mat(colors.hair, { rough: 0.85 });
  const inner = mat(item.accent || '#ffb3c6', { rough: 0.9 });
  const spine = (y) => [0, -bend * y * y / length];
  const front = (y) => spine(y)[1] + wide * rabbitWidth(Math.min(1, Math.max(0, y / length))) * flat;
  // Розовое - на лицевой стороне, чуть выступает из неё
  const from = 0.12 * length, to = 0.88 * length;
  const innerWidth = (u) => 0.55 * (u < 0.6 ? 0.45 + 0.55 * Math.sin((u / 0.6) * Math.PI / 2) : Math.sqrt(Math.max(0, 1 - ((u - 0.6) / 0.4) ** 2)));
  const innerSpine = (y) => [0, front(y) - wide * innerWidth((y - from) / (to - from)) * 0.22 * 0.6];
  const outerShape = earBlade(`rabbit|${length}`, 0, length, (u) => wide * rabbitWidth(u), flat, spine);
  const innerShape = earBlade(`rabbit-in|${length}`, from, to, (u) => wide * innerWidth(u), 0.22, innerSpine);
  for (const s of [-1, 1]) {
    const ear = earOn(head, hair, 'rabbit', s, {
      root: onSkull(toward(0.5, Math.PI / 2 + 0.12), -0.03), axis: [0.3, 0.95, -0.1], face: [0.25, 0.1, 1],
      base: [0.07, 0.025], deep: 0.115,
    });
    place(ear, outerShape, outer);
    place(ear, innerShape, inner);
  }
}

// Эльфийские ушки - вместо обычных ушей, цвета кожи: длинные и острые,
// торчат в стороны и чуть вверх-назад. У корня - круглая мочка (она чуть
// ниже оси ушка), внутри ушко темнее и розовее
const ELF = { length: 0.35, wide: 0.076, flat: 0.42 };
const elfWidth = (u) => Math.sqrt(Math.sin(Math.min(1, u / 0.28) * Math.PI / 2)) * (u < 0.28 ? 1 : ((1 - u) / 0.72) ** 1.25);

function elfEars(head, item, colors, hair) {
  const { length, wide, flat } = ELF;
  const skin = mat(colors.skin);
  const inner = mat(new THREE.Color(colors.skin).lerp(new THREE.Color('#d9787a'), 0.22).multiplyScalar(0.9), { rough: 0.8 });
  // Мочка - ниже оси (+x ушка смотрит вниз), кончик чуть загнут вверх
  const spine = (y) => {
    const u = Math.min(1, Math.max(0, y / length));
    return [wide * (0.35 * (1 - u) ** 2 - 0.25 * u ** 3), 0];
  };
  const from = 0.07 * length, to = 0.8 * length;
  const innerWidth = (u) => 0.5 * elfWidth(0.04 + 0.86 * u);
  const innerSpine = (y) => {
    const u = Math.min(1, Math.max(0, y / length));
    return [spine(y)[0] + 0.15 * wide * (1 - u), wide * elfWidth(u) * flat - wide * innerWidth((y - from) / (to - from)) * 0.25 * 0.6];
  };
  const outerShape = earBlade(`elf|${length}`, 0, length, (u) => wide * elfWidth(u), flat, spine);
  const innerShape = earBlade(`elf-in|${length}`, from, to, (u) => wide * innerWidth(u), 0.25, innerSpine);
  for (const s of [-1, 1]) {
    const ear = earOn(head, hair, 'elf', s, {
      root: [0.36, -0.03, -0.015], axis: [0.86, 0.47, -0.18], face: [0.2, 0.35, 0.92],
      base: [0.05, 0.03], deep: 0.06,
    });
    place(ear, outerShape, skin);
    place(ear, innerShape, inner);
  }
}

const EAR_BUILDERS = { cat: catEars, rabbit: rabbitEars, elf: elfEars };

// Ушки. Отдаёт, докуда они поднимаются над центром головы (по вершинам):
// нимб парит выше
function buildEars(head, item, colors, hair) {
  EAR_BUILDERS[earKind(item)](head, item, colors, hair);
  head.updateWorldMatrix(true, true);
  const box = new THREE.Box3().setFromObject(head, true);
  return box.max.y - head.matrixWorld.elements[13];
}

// Над головой: нимб - светится и чуть парит; рожки - изогнутые, темнеют к концам.
// Нимб - в userData.halo (его можно покачивать). Над высокой шляпой он
// парит выше, над пышной причёской - тоже (HAIR_FIT), если её не прячет
// шапка или не приминает украшение на макушке. earsTop - докуда
// поднимаются ушки на макушке и узел красной банданы: нимб - над ними
// (длинные заячьи ушки, узел на пышной причёске)
function buildHeadExtra(head, item, hat, figure, hairStyle = 'short', earsTop = -Infinity) {
  if (item.style === 'halo') {
    const high = hat && TALL_HATS.has(hat.style);
    const free = !hat || !(COVERING.has(hat.style) || CROWNING.has(hat.style));
    const glowColor = new THREE.Color(item.accent || item.color).getHex();
    const y = high ? 1.02 : 0.66 + ((free && (HAIR_FIT[hairStyle] || {}).halo) || 0);
    const ring = torus(head, 0.21, 0.03, mat(item.color, { emissive: glowColor, glow: 0.9, rough: 0.3, metal: 0.25 }),
      0, Math.max(y, earsTop + 0.1), -0.05);
    ring.rotation.x = Math.PI / 2 - 0.3;
    figure.userData.halo = ring;
  } else if (item.style === 'horns') {
    const horn = vertexMat(0.38);
    for (const s of [-1, 1]) {
      strand(head, `horn|${s}|${item.color}|${item.accent}`,
        [[s * 0.15, 0.25, 0.17], [s * 0.2, 0.42, 0.14], [s * 0.25, 0.54, 0.04], [s * 0.26, 0.58, -0.09]],
        0.068, 0.008, horn, { colors: [item.color, item.accent || '#2c1452'], ease: 0.85 });
    }
  }
}

// Маска на лице - вместо носа. Это кусок сферы чуть больше головы: по
// горизонтали ±MASK_PHI от середины лица, по вертикали от MASK_THETA0 вниз
// на MASK_THETA. Сама маска, лямки к ушам и принт нарисованы на холсте, а
// всё вокруг них прозрачное
const MASK_PHI = 1.5;
const MASK_THETA0 = 0.5 * Math.PI;
const MASK_THETA = 0.35 * Math.PI;
const MASK_W = 512, MASK_H = 256;
// Холст растянут по горизонтали сильнее, чем по вертикали: принт рисуется
// сжатым по x, чтобы на лице кружки были кружками
const MASK_SQUEEZE = 0.81;

const maskX = (offset) => ((offset + MASK_PHI) / (MASK_PHI * 2)) * MASK_W;   // offset - радианы от середины лица
const maskY = (theta) => ((theta - MASK_THETA0) / MASK_THETA) * MASK_H;

function drawMaskPrint(ctx, print, ink) {
  ctx.save();
  ctx.translate(MASK_W / 2, 0);
  ctx.scale(MASK_SQUEEZE, 1);
  ctx.strokeStyle = ink;
  ctx.fillStyle = ink;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.lineWidth = 7;
  const mouth = (y, r = 14) => {
    ctx.beginPath(); ctx.arc(-r, y, r, 0.05, Math.PI - 0.15); ctx.stroke();
    ctx.beginPath(); ctx.arc(r, y, r, 0.15, Math.PI - 0.05); ctx.stroke();
  };
  const whiskers = (y) => {
    ctx.lineWidth = 5;
    for (const s of [-1, 1]) {
      for (let i = 0; i < 3; i++) {
        ctx.beginPath();
        ctx.moveTo(s * 62, y + i * 13);
        ctx.lineTo(s * 168, y - 18 + i * 22);
        ctx.stroke();
      }
    }
    ctx.lineWidth = 7;
  };
  if (print === 'kawaii') {
    // ˃ ω ˂ и румянец
    ctx.lineWidth = 8;
    for (const s of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(s * 62, 84); ctx.lineTo(s * 36, 100); ctx.lineTo(s * 62, 116);
      ctx.stroke();
    }
    ctx.lineWidth = 6;
    mouth(118, 11);
    ctx.fillStyle = 'rgba(255, 128, 160, 0.75)';
    for (const s of [-1, 1]) { ctx.beginPath(); ctx.ellipse(s * 96, 132, 22, 11, 0, 0, Math.PI * 2); ctx.fill(); }
    ctx.restore();
    return;
  }
  // Носик-сердечко или треугольник, от него вниз - ротик «ω»
  ctx.beginPath();
  if (print === 'cat') {
    ctx.moveTo(0, 96);
    ctx.bezierCurveTo(-30, 76, -18, 58, 0, 70);
    ctx.bezierCurveTo(18, 58, 30, 76, 0, 96);
  } else {
    ctx.moveTo(-16, 70); ctx.quadraticCurveTo(0, 64, 16, 70); ctx.lineTo(0, 90); ctx.closePath();
  }
  ctx.fill();
  ctx.beginPath(); ctx.moveTo(0, 92); ctx.lineTo(0, 104); ctx.stroke();
  mouth(104);
  whiskers(92);
  if (print === 'tongue') {
    ctx.fillStyle = '#ff7f9f';
    ctx.beginPath();
    ctx.moveTo(-4, 116); ctx.lineTo(24, 114);
    ctx.bezierCurveTo(28, 146, -2, 150, -4, 116);
    ctx.fill();
    ctx.strokeStyle = '#d4566f';
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(11, 120); ctx.lineTo(11, 136); ctx.stroke();
  }
  ctx.restore();
}

function maskCloth(item) {
  const color = item.color || '#24232b', ink = item.accent || '#f4f1ea';
  return pattern(`mask|${item.print}|${color}|${ink}`, MASK_W, MASK_H, (ctx) => {
    const side = maskX(1.15), top = maskY(0.6 * Math.PI), low = maskY(0.74 * Math.PI);
    const eye = maskY(0.607 * Math.PI), bridge = maskY(0.548 * Math.PI), chin = maskY(0.835 * Math.PI);
    const left = MASK_W - side, mid = MASK_W / 2, under = maskX(0.32) - mid;
    // Лямки к ушам
    ctx.strokeStyle = hex(color, 0.8);
    ctx.lineWidth = 10;
    ctx.lineCap = 'round';
    for (const [x0, x1] of [[left, 0], [side, MASK_W]]) {
      ctx.beginPath(); ctx.moveTo(x0, top + 10); ctx.quadraticCurveTo((x0 + x1) / 2, top - 10, x1, 6); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(x0, low - 8); ctx.quadraticCurveTo((x0 + x1) / 2, low - 30, x1, 44); ctx.stroke();
    }
    ctx.beginPath();
    ctx.moveTo(left, top);
    ctx.quadraticCurveTo(left + 90, top + 12, mid - under, eye);
    ctx.quadraticCurveTo(mid - 20, bridge + 4, mid, bridge);
    ctx.quadraticCurveTo(mid + 20, bridge + 4, mid + under, eye);
    ctx.quadraticCurveTo(side - 90, top + 12, side, top);
    ctx.lineTo(side, low);
    ctx.quadraticCurveTo(side - 60, chin, mid, chin);
    ctx.quadraticCurveTo(left + 60, chin, left, low);
    ctx.closePath();
    const gradient = ctx.createLinearGradient(0, bridge, 0, chin);
    gradient.addColorStop(0, hex(color, 1.25));
    gradient.addColorStop(0.25, color);
    gradient.addColorStop(1, hex(color, 0.8));
    ctx.fillStyle = gradient;
    ctx.fill();
    // Складка ткани посередине
    ctx.strokeStyle = hex(color, 0.75);
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(left + 20, (top + low) / 2 + 30); ctx.quadraticCurveTo(mid, chin - 30, side - 20, (top + low) / 2 + 30); ctx.stroke();
    drawMaskPrint(ctx, item.print, ink);
  }, 0.9, true);
}

function buildMask(head, item) {
  const shape = new THREE.Group();
  shape.scale.set(1, HEAD_SQUASH, 0.97);
  head.add(shape);
  const geometry = cached('mask', () => new THREE.SphereGeometry(R * 1.035, 48, 20, Math.PI / 2 - MASK_PHI, MASK_PHI * 2,
    MASK_THETA0, MASK_THETA));
  const mask = place(shape, geometry, maskCloth(item));
  mask.renderOrder = 2;
}

// Маска ниндзя: ткань обёрнута вокруг головы до самых глаз, сзади - узел
// с двумя хвостами
function buildNinjaMask(head, item) {
  const cloth = pattern(`ninja|${item.color}`, 256, 64, (ctx, w, h) => {
    ctx.fillStyle = item.color;
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = hex(item.color, 0.72);
    ctx.lineWidth = 2;
    for (const y of [20, 38, 52]) {
      ctx.beginPath(); ctx.moveTo(0, y); ctx.bezierCurveTo(w * 0.3, y + 6, w * 0.7, y - 6, w, y); ctx.stroke();
    }
    ctx.fillStyle = hex(item.color, 1.3);
    ctx.fillRect(0, 0, w, 3);
  });
  const shape = new THREE.Group();
  shape.scale.set(1, HEAD_SQUASH, 0.97);
  head.add(shape);
  place(shape, cached('ninja', () => new THREE.SphereGeometry(R * 1.045, 48, 14, 0, Math.PI * 2, 0.575 * Math.PI, 0.32 * Math.PI)), cloth);
  const knotMaterial = mat(item.accent || shade(item.color, 1.2), { rough: 0.85 });
  sphere(head, 0.055, knotMaterial, 0, -0.1, -0.43, 10);
  for (const s of [-1, 1]) {
    flatStrand(head, `ninja-tail|${s}`, [[s * 0.02, -0.1, -0.45], [s * 0.08, -0.22, -0.5], [s * 0.13, -0.38, -0.47]],
      0.05, 0.03, knotMaterial, [1, 1, 0.4], { segments: 10 });
  }
}

// Очки и повязка на глаза (EYEWEAR) - поверх лица без глаз
function buildEyewear(head, item) {
  if (item.style === 'blindfold') buildBlindfold(head, item);
  else if (item.style === 'shades') buildShades(head, item);
}

// Повязка на глаза, как у Иллидана: тёмная ткань вокруг головы на уровне
// глаз - между бровями и румянцем, сквозь неё зелёным светятся глаза.
// Сзади узел и два хвоста. На холсте - вся лента вокруг головы: перед
// (глаза) - на четверти ширины, как у сферы three.js
const BLINDFOLD = { theta0: 0.458 * Math.PI, theta: 0.125 * Math.PI, radius: R * 1.05 };
function buildBlindfold(head, item) {
  const color = item.color || '#2c2a31', light = item.accent || '#6ef0a6';
  const key = `blindfold|${color}|${light}`;
  if (!patterns.has(key)) {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 64;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = color;
    ctx.fillRect(0, 0, 512, 64);
    // Складки ткани
    ctx.strokeStyle = hex(color, 0.6);
    ctx.lineWidth = 2;
    for (const y of [14, 30, 48]) {
      ctx.beginPath(); ctx.moveTo(0, y); ctx.bezierCurveTo(170, y + 5, 340, y - 5, 512, y); ctx.stroke();
    }
    ctx.fillStyle = hex(color, 1.35);
    ctx.fillRect(0, 0, 512, 3);
    ctx.fillRect(0, 61, 512, 3);
    // Глаза светятся сквозь ткань: (π/2 ± 0.324) / 2π ширины холста
    ctx.shadowColor = light;
    ctx.shadowBlur = 10;
    ctx.fillStyle = light;
    for (const u of [0.25 - 0.0516, 0.25 + 0.0516]) {
      ctx.beginPath(); ctx.ellipse(u * 512, 36, 15, 4, 0, 0, Math.PI * 2); ctx.fill();
    }
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = 4;
    patterns.set(key, new THREE.MeshStandardMaterial({
      map: texture, roughness: 0.85, metalness: 0.02,
      emissiveMap: texture, emissive: new THREE.Color(0xffffff), emissiveIntensity: 0.55,
    }));
  }
  const shape = new THREE.Group();
  shape.scale.set(1, HEAD_SQUASH, 0.97);
  head.add(shape);
  const { theta0, theta, radius } = BLINDFOLD;
  place(shape, cached('blindfold', () => new THREE.SphereGeometry(radius, 48, 6, 0, Math.PI * 2, theta0, theta)), patterns.get(key));
  // Узел и хвосты сзади
  const y = radius * Math.cos(theta0 + theta / 2) * HEAD_SQUASH;
  const knot = mat(hex(color, 1.12), { rough: 0.85 });
  sphere(head, 0.05, knot, 0, y, -radius * 0.97 - 0.01, 10);
  for (const s of [-1, 1]) {
    flatStrand(head, `blindfold-tail|${s}`, [[s * 0.02, y, -0.43], [s * 0.08, y - 0.12, -0.48], [s * 0.12, y - 0.27, -0.46]],
      0.045, 0.03, knot, [1, 1, 0.4], { segments: 10 });
  }
}

// Пиксельные очки, как в меме «deal with it»: чёрные квадратики - сверху
// сплошная планка, под ней две одинаковые линзы со ступеньками слева, на
// линзах белые блики. Чуть изогнуты по лицу и висят перед ним (нос - в
// просвете между линзами), дужки уходят к ушам
const SHADES = {
  pixel: 0.033, z: 0.46, bend: 0.3, top: 0.06,
  rows: [
    'XXXXXXXXXXXXXXXXXXXXXXXXX',
    '.XXXWWXXXXXXXXXXWWXXXXXX.',
    '..XXXWWXXXXX..XXXWWXXXXX.',
    '...XXXXXXXXX...XXXXXXXXX.',
    '....XXXXXXX.....XXXXXXX..',
  ],
};
function buildShades(head, item) {
  const { pixel: q, z, bend, top, rows } = SHADES;
  const frame = mat(item.color || '#141416', { rough: 0.25, metal: 0.3 });
  const shine = mat(item.accent || '#f2f2f6', { rough: 0.35, emissive: 0xffffff, glow: 0.18 });
  const cube = cached('shades-pixel', () => new THREE.BoxGeometry(q, q, q * 0.8));
  const cells = { X: [], W: [] };
  const width = rows[0].length;
  rows.forEach((row, r) => [...row].forEach((c, col) => {
    if (!cells[c]) return;
    const x = (col - (width - 1) / 2) * q;
    cells[c].push(new THREE.Matrix4().makeTranslation(x, top - q / 2 - r * q, z - bend * x * x));
  }));
  for (const [c, material] of [['X', frame], ['W', shine]]) {
    const mesh = new THREE.InstancedMesh(cube, material, cells[c].length);
    cells[c].forEach((matrix, i) => mesh.setMatrixAt(i, matrix));
    mesh.castShadow = mesh.receiveShadow = true;
    head.add(mesh);
  }
  // Дужки - от концов планки назад к ушам, чуть снаружи головы
  const end = ((width - 1) / 2) * q;
  for (const s of [-1, 1]) {
    stick(head, [s * end, top - q / 2, z - bend * end * end], [s * (R + 0.02), top - q, -0.03], q * 0.36, frame, 4);
  }
}

function buildNose(head, item, skin) {
  const style = item ? item.style : 'button';
  if (style === 'none') return;
  if (style === 'mask') return buildMask(head, item);
  if (style === 'ninja') return buildNinjaMask(head, item);
  const z = R * 0.95;
  const y = -0.07;
  if (style === 'dot') {
    sphere(head, 0.03, mat(shade(skin, 0.7)), 0, y, z + 0.005, 8);
  } else {
    sphere(head, 0.055, mat(shade(skin, 0.92)), 0, y, z + 0.01, 10);
  }
}

// Шапочка волос: наклонена назад - спереди открывает лоб, сзади ниже
function hairCap(head, color, thetaLength = 0.47 * Math.PI, radius = R * 1.07) {
  const cap = dome(head, radius, thetaLength, mat(color, { rough: 0.85 }), 0.015);
  cap.rotation.x = -0.42;
  cap.scale.set(1, HEAD_SQUASH, 1);
  return cap;
}

// Плоская прядь: трубка по точкам, сплющенная по одной из осей (flat -
// масштаб по x, y, z). Сплющивается вокруг своей середины, а не вокруг головы
function flatStrand(g, key, points, r0, r1, material, flat, options = {}) {
  const center = points.reduce((sum, p) => sum.map((v, i) => v + p[i] / points.length), [0, 0, 0]);
  const group = new THREE.Group();
  group.position.set(...center);
  group.scale.set(...flat);
  g.add(group);
  strand(group, key, points.map((p) => p.map((v, i) => v - center[i])), r0, r1, material, options);
  return group;
}

// ------------------------------------------------------------------ лепка гладких причёсок

// Гладкая причёска не собирается из отдельных деталей, а лепится, как из
// пластилина. Форму задаёт «поле»: про любую точку (x, y, z) оно говорит,
// как далеко она от поверхности - внутри формы с минусом, снаружи с плюсом.
// Простые формы (капля, прядь) сливаются без швов (melt), из них вырезается
// место для лица и шеи (carve), а sculpt() обтягивает готовую форму сеткой.

// Две формы сливаются в одну: на стыке не складка, а плавная ложбинка шириной k
function melt(a, b, k) {
  const h = Math.max(k - Math.abs(a - b), 0) / k;
  return Math.min(a, b) - h * h * k * 0.25;
}
// Из формы a вырезана форма b, край выреза скруглён
const carve = (a, b, k) => -melt(-a, b, k);

// Капля - вытянутый шар: центр и три радиуса
function blob(cx, cy, cz, rx, ry, rz) {
  const least = Math.min(rx, ry, rz);
  return (x, y, z) => {
    const px = (x - cx) / rx, py = (y - cy) / ry, pz = (z - cz) / rz;
    const k0 = Math.sqrt(px * px + py * py + pz * pz);
    const k1 = Math.sqrt((px / rx) ** 2 + (py / ry) ** 2 + (pz / rz) ** 2);
    return k1 > 1e-6 ? (k0 * (k0 - 1)) / k1 : -least;
  };
}

// Брусок со скруглёнными рёбрами: центр, половины сторон, радиус скругления
function slab(cx, cy, cz, hx, hy, hz, r) {
  return (x, y, z) => {
    const qx = Math.abs(x - cx) - hx + r, qy = Math.abs(y - cy) - hy + r, qz = Math.abs(z - cz) - hz + r;
    const ox = Math.max(qx, 0), oy = Math.max(qy, 0), oz = Math.max(qz, 0);
    return Math.sqrt(ox * ox + oy * oy + oz * oz) + Math.min(Math.max(qx, qy, qz), 0) - r;
  };
}

// Пряди. Каждая - толстая «колбаска» со скруглённым концом вдоль плавной
// кривой через точки [x, y, z, толщина]. Соседние пряди сливаются, между
// ними остаётся ложбинка шириной k. steps - на сколько кусочков делится
// кривая между двумя точками.
// Поле прядей спрашивают с пределом limit: «интересно только то, что ближе
// limit». Пряди, которые заведомо дальше, не считаются - так быстрее
function strands(list, k, steps = 4) {
  const parts = list.map((points) => {
    const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(p[0], p[1], p[2])));
    const spans = points.length - 1, count = spans * steps;
    const dots = [];
    for (let i = 0; i <= count; i++) {
      const p = curve.getPoint(i / count);
      const at = Math.min(spans - 1, Math.floor(i / steps)), t = i / steps - at;
      dots.push([p.x, p.y, p.z, points[at][3] + (points[at + 1][3] - points[at][3]) * t]);
    }
    // Кусочек между соседними точками - конус со скруглёнными концами.
    // Всё, что не зависит от точки (x, y, z), считается заранее
    const cones = new Float64Array(count * 12);
    for (let i = 0; i < count; i++) {
      const a = dots[i], b = dots[i + 1];
      const bx = b[0] - a[0], by = b[1] - a[1], bz = b[2] - a[2];
      const l2 = bx * bx + by * by + bz * bz, rr = a[3] - b[3];
      cones.set([a[0], a[1], a[2], bx, by, bz, l2, rr, l2 - rr * rr, 1 / l2, a[3], b[3]], i * 12);
    }
    // Шар, в который помещаются точки с from по to: [x, y, z, радиус]
    const ball = (from, to) => {
      const some = dots.slice(from, to + 1);
      const mid = [0, 1, 2].map((axis) => some.reduce((sum, p) => sum + p[axis], 0) / some.length);
      return [...mid, Math.max(...some.map((p) => Math.hypot(p[0] - mid[0], p[1] - mid[1], p[2] - mid[2]) + p[3]))];
    };
    // Такой шар - вокруг всей пряди и вокруг каждого её отрезка
    const balls = new Float64Array(spans * 4);
    for (let s = 0; s < spans; s++) balls.set(ball(s * steps, (s + 1) * steps), s * 4);
    return { cones, balls, whole: ball(0, count) };
  });
  const size = steps * 12;
  return (x, y, z, limit = 1e9) => {
    let d = 1e9;
    for (let n = 0; n < parts.length; n++) {
      const { cones, balls, whole } = parts[n];
      const near = Math.min(limit, d + k);
      let far = near + whole[3];
      let mx = x - whole[0], my = y - whole[1], mz = z - whole[2];
      if (far <= 0 || mx * mx + my * my + mz * mz >= far * far) continue;
      let best = 1e9;
      for (let s = 0; s * 4 < balls.length; s++) {
        far = Math.min(near, best) + balls[s * 4 + 3];
        mx = x - balls[s * 4]; my = y - balls[s * 4 + 1]; mz = z - balls[s * 4 + 2];
        if (far <= 0 || mx * mx + my * my + mz * mz >= far * far) continue;
        for (let o = s * size, end = o + size; o < end; o += 12) {
          const ax = x - cones[o], ay = y - cones[o + 1], az = z - cones[o + 2];
          const bx = cones[o + 3], by = cones[o + 4], bz = cones[o + 5];
          const l2 = cones[o + 6], rr = cones[o + 7], a2 = cones[o + 8], il2 = cones[o + 9];
          const along = ax * bx + ay * by + az * bz, past = along - l2;
          const qx = ax * l2 - bx * along, qy = ay * l2 - by * along, qz = az * l2 - bz * along;
          const x2 = qx * qx + qy * qy + qz * qz;
          const edge = Math.sign(rr) * rr * rr * x2;
          let one;
          if (Math.sign(past) * a2 * past * past * l2 > edge) one = Math.sqrt(x2 + past * past * l2) * il2 - cones[o + 11];
          else if (Math.sign(along) * a2 * along * along * l2 < edge) one = Math.sqrt(x2 + along * along * l2) * il2 - cones[o + 10];
          else one = (Math.sqrt(x2 * a2 * il2) + along * rr) * il2 - cones[o + 10];
          if (one < best) best = one;
        }
      }
      if (best < 1e8) d = d > 1e8 ? best : melt(d, best, k);
    }
    return d;
  };
}

// Рёбра кубика: пары его углов. Угол номер c - это (c & 1, c >> 1 & 1, c >> 2)
const CUBE_EDGES = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]];

// Обтягивает форму сеткой. Пространство bounds = [x0, y0, z0, x1, y1, z1]
// режется на кубики со стороной cell, поле считается в их углах. В каждом
// кубике, через который проходит поверхность, ставится одна вершина -
// посередине между точками, где поверхность пересекает его рёбра; соседние
// вершины соединяются гранями. Гладкой форму делает освещение: нормаль
// вершины - направление, в котором поле растёт быстрее всего.
// hidden(x, y, z) - точка спрятана (под кожей): грани из таких точек не нужны.
// Чтобы не считать поле лишний раз, оно сначала считается через узел - в
// углах больших кубиков 2×2×2. Если во всех восьми углах большого кубика до
// поверхности далеко (дальше FAR кубиков) и с одной стороны от неё, внутри
// неё нет - его узлы не считаются, а смешиваются из углов. Каждый узел
// считается только у поверхности
const FAR = 6;

function sculpt(field, [x0, y0, z0, x1, y1, z1], cell, hidden = null) {
  const even = (span) => Math.ceil(span / cell / 2) * 2;
  const nx = even(x1 - x0), ny = even(y1 - y0), nz = even(z1 - z0);
  const row = nx + 1, layer = row * (ny + 1);
  const values = new Float32Array(layer * (nz + 1));
  const exact = new Uint8Array(values.length);
  for (let k = 0; k <= nz; k += 2) {
    for (let j = 0; j <= ny; j += 2) {
      for (let i = 0; i <= nx; i += 2) {
        const n = i + j * row + k * layer;
        values[n] = field(x0 + i * cell, y0 + j * cell, z0 + k * cell);
        exact[n] = 1;
      }
    }
  }
  const big = new Float32Array(8), far = cell * FAR;
  const lerp = (a, b, t) => a + (b - a) * t;
  for (let k = 0; k < nz; k += 2) {
    for (let j = 0; j < ny; j += 2) {
      for (let i = 0; i < nx; i += 2) {
        let calm = true;
        for (let c = 0; c < 8; c++) {
          big[c] = values[i + (c & 1) * 2 + (j + ((c >> 1) & 1) * 2) * row + (k + (c >> 2) * 2) * layer];
          if (Math.abs(big[c]) < far || (big[c] < 0) !== (big[0] < 0)) calm = false;
        }
        for (let dk = 0; dk <= 2; dk++) {
          for (let dj = 0; dj <= 2; dj++) {
            for (let di = 0; di <= 2; di++) {
              const n = i + di + (j + dj) * row + (k + dk) * layer;
              if (exact[n]) continue;
              if (calm) {
                const fx = di / 2, fy = dj / 2;
                values[n] = lerp(lerp(lerp(big[0], big[1], fx), lerp(big[2], big[3], fx), fy),
                  lerp(lerp(big[4], big[5], fx), lerp(big[6], big[7], fx), fy), dk / 2);
              } else {
                values[n] = field(x0 + (i + di) * cell, y0 + (j + dj) * cell, z0 + (k + dk) * cell);
                exact[n] = 1;
              }
            }
          }
        }
      }
    }
  }
  // Как быстро поле растёт в узле n вдоль одной оси - по двум соседним узлам
  const slope = (n, at, last, step) => values[n + (at < last ? step : 0)] - values[n - (at > 0 ? step : 0)];
  const stride = [1, nx, nx * ny];        // шаг до соседнего кубика по x, y, z
  const vertexOf = new Int32Array(nx * ny * nz).fill(-1);
  const corner = new Float32Array(8);
  const points = [], normals = [], faces = [];
  const ijk = [0, 0, 0];
  for (let k = 0; k < nz; k++) {
    for (let j = 0; j < ny; j++) {
      for (let i = 0; i < nx; i++) {
        const base = i + j * row + k * layer;
        let mask = 0;
        for (let c = 0; c < 8; c++) {
          corner[c] = values[base + (c & 1) + ((c >> 1) & 1) * row + (c >> 2) * layer];
          if (corner[c] < 0) mask |= 1 << c;
        }
        if (mask === 0 || mask === 255) continue;
        let px = 0, py = 0, pz = 0, crossings = 0;
        for (const [a, b] of CUBE_EDGES) {
          if (((mask >> a) & 1) === ((mask >> b) & 1)) continue;
          const t = corner[a] / (corner[a] - corner[b]);
          px += (a & 1) + ((b & 1) - (a & 1)) * t;
          py += ((a >> 1) & 1) + (((b >> 1) & 1) - ((a >> 1) & 1)) * t;
          pz += (a >> 2) + ((b >> 2) - (a >> 2)) * t;
          crossings++;
        }
        px /= crossings; py /= crossings; pz /= crossings;
        // Нормаль - из наклонов поля в восьми углах кубика, смешанных по
        // тому, как близко к каждому углу стоит вершина
        let gx = 0, gy = 0, gz = 0;
        for (let c = 0; c < 8; c++) {
          const ci = i + (c & 1), cj = j + ((c >> 1) & 1), ck = k + (c >> 2);
          const n = ci + cj * row + ck * layer;
          const weight = (c & 1 ? px : 1 - px) * ((c >> 1) & 1 ? py : 1 - py) * (c >> 2 ? pz : 1 - pz);
          gx += weight * slope(n, ci, nx, 1);
          gy += weight * slope(n, cj, ny, row);
          gz += weight * slope(n, ck, nz, layer);
        }
        const length = Math.hypot(gx, gy, gz) || 1;
        const here = i + j * nx + k * nx * ny;
        vertexOf[here] = points.length / 3;
        points.push(x0 + (i + px) * cell, y0 + (j + py) * cell, z0 + (k + pz) * cell);
        normals.push(gx / length, gy / length, gz / length);
        // Грань - поперёк ребра кубика, на котором поле меняет знак: её углы -
        // вершины четырёх кубиков вокруг этого ребра
        ijk[0] = i; ijk[1] = j; ijk[2] = k;
        for (let axis = 0; axis < 3; axis++) {
          const inside = mask & 1;
          if (inside === ((mask >> (1 << axis)) & 1)) continue;
          const u = (axis + 1) % 3, v = (axis + 2) % 3;
          if (!ijk[u] || !ijk[v]) continue;
          const q0 = vertexOf[here], q1 = vertexOf[here - stride[u]];
          const q2 = vertexOf[here - stride[u] - stride[v]], q3 = vertexOf[here - stride[v]];
          if (inside) faces.push(q0, q1, q2, q0, q2, q3);
          else faces.push(q0, q3, q2, q0, q2, q1);
        }
      }
    }
  }
  // Спрятанные грани выбрасываются, вершины нумеруются заново
  const count = points.length / 3;
  const out = new Uint8Array(count);
  if (hidden) for (let n = 0; n < count; n++) out[n] = hidden(points[n * 3], points[n * 3 + 1], points[n * 3 + 2]) ? 1 : 0;
  const renumber = new Int32Array(count).fill(-1);
  const position = [], normal = [], index = [];
  for (let f = 0; f < faces.length; f += 3) {
    if (out[faces[f]] && out[faces[f + 1]] && out[faces[f + 2]]) continue;
    for (let c = 0; c < 3; c++) {
      const n = faces[f + c];
      if (renumber[n] < 0) {
        renumber[n] = position.length / 3;
        position.push(points[n * 3], points[n * 3 + 1], points[n * 3 + 2]);
        normal.push(normals[n * 3], normals[n * 3 + 1], normals[n * 3 + 2]);
      }
      index.push(renumber[n]);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setIndex(index);
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3));
  return geometry;
}

// Точка на высоте y и на расстоянии radius от оси головы. angle - куда
// от лица: 0 - лицо, π/2 - левое ухо фигурки (+x), π - затылок
const around = (angle, radius, y) => [Math.sin(angle) * radius, y, Math.cos(angle) * radius];
// Точка под кожей головы - с запасом, чтобы край волос уходил под кожу, а не обрывался
const underSkin = (x, y, z) => (x / R) ** 2 + (y / (R * HEAD_SQUASH)) ** 2 + (z / (R * 0.97)) ** 2 < 0.88;

// Гладкая причёска: shape() отдаёт поле формы, сетка запоминается по ключу.
// bounds - в каких пределах лежит причёска, cell - мелкость сетки (см. sculpt).
// Под кожей у причёски остаются срезы (вырез для лица, место для шеи). В
// тень three.js по умолчанию пишет обратные грани, и эти срезы бросали бы на
// лоб тень полоской у края волос - поэтому тень здесь только от лицевых граней
function sculptHair(head, key, color, shape, bounds, hidden = underSkin, cell = 0.025) {
  const geometry = cached(`sculpt|${key}`, () => sculpt(shape(), bounds, cell, hidden));
  return place(head, geometry, mat(color, { rough: 0.82, frontShadow: true }));
}

// Каре с чёлкой: гладкий объём закрывает затылок и бока до подбородка,
// понизу - мягкие скруглённые пряди, чуть подвёрнутые внутрь. Лицо
// обрамляют две пряди, по лбу - чёлка из нескольких округлых прядей
function bobShape(covered) {
  // Купол по всей голове
  const cap = blob(0, 0.02, -0.015, 0.452, 0.436, 0.455);
  // Пряди по кругу, от макушки до подбородка: первая и последняя - у лица.
  // Наверху они спрятаны под куполом и выходят из него ниже ушей
  const ring = [];
  const count = 11, first = 1.12;
  for (let i = 0; i < count; i++) {
    const a = first + (i / (count - 1)) * (Math.PI * 2 - first * 2);
    const drop = (i % 2) * 0.014;   // через одну - чуть длиннее
    ring.push([
      [...around(a, 0.2, 0.2), 0.1],
      [...around(a, 0.36, 0), 0.105],
      [...around(a, 0.385, -0.19), 0.102],
      [...around(a, 0.362, -0.262 - drop), 0.086],
    ]);
  }
  // Чёлка: пряди расходятся от пробора (чуть правее середины) и ложатся на
  // лоб. У каждой - куда вокруг головы и на какой высоте её кончик
  const fringe = [];
  const tips = covered ? [] : [[-0.76, 0.148], [-0.385, 0.195], [-0.01, 0.21], [0.365, 0.198], [0.74, 0.15]];
  for (const [a, y] of tips) {
    fringe.push([
      [0.04, 0.3, 0.1, 0.09],
      [...around(a * 0.62 + 0.03, 0.183, 0.31), 0.082],
      [...around(a, Math.sqrt(0.378 ** 2 - y * y), y), 0.073],
    ]);
  }
  const locks = strands(ring, 0.04), bangs = strands(fringe, 0.03);
  // Вырез для лица и пустота под головой - там шея и плечи
  const face = slab(0, -0.4, 0.55, 0.3, 0.66, 0.45, 0.13);
  const hollow = blob(0, -0.38, -0.02, 0.352, 0.44, 0.352);
  return (x, y, z) => {
    let d = carve(cap(x, y, z), face(x, y, z), 0.04);
    d = melt(d, locks(x, y, z, d + 0.052), 0.04);
    d = carve(d, hollow(x, y, z), 0.04);
    return fringe.length ? melt(d, bangs(x, y, z, d + 0.039), 0.03) : d;
  };
}

// Купол волос по всей голове
const hairDome = () => blob(0, 0.02, -0.015, 0.452, 0.436, 0.455);

// Короткая чёлка: округлые пряди от пробора на лоб. tips - у каждой пряди
// куда вокруг головы и на какой высоте её кончик
function bangsOf(tips) {
  return strands(tips.map(([a, y]) => [
    [0.04, 0.3, 0.1, 0.09],
    [...around(a * 0.62 + 0.03, 0.183, 0.31), 0.082],
    [...around(a, Math.sqrt(0.378 ** 2 - y * y), y), 0.066],
  ]), 0.03);
}
const SHORT_BANGS = [[-0.5, 0.215], [-0.17, 0.2], [0.17, 0.205], [0.5, 0.215]];

// Короткая стрижка: купол до линии волос - спереди она над лбом, сзади
// спускается на затылок - и чёлка
function cropShape(covered) {
  const cap = hairDome(), bangs = bangsOf(covered ? [] : SHORT_BANGS);
  return (x, y, z) => {
    const d = carve(cap(x, y, z), 0.913 * y - 0.408 * z - 0.04, 0.04);
    return melt(d, bangs(x, y, z, d + 0.039), 0.03);
  };
}

// Длинные волосы: как каре, но пряди на затылке спускаются на спину
function longShape(covered) {
  const cap = hairDome(), bangs = bangsOf(covered ? [] : SHORT_BANGS);
  const ring = [];
  const count = 11, first = 1.2;
  for (let i = 0; i < count; i++) {
    const a = first + (i / (count - 1)) * (Math.PI * 2 - first * 2);
    const back = Math.max(0, -Math.cos(a));   // 0 - у лица, 1 - на затылке
    const end = -0.3 - 0.22 * back - (i % 2) * 0.016;
    ring.push([
      [...around(a, 0.2, 0.2), 0.1],
      [...around(a, 0.36, 0), 0.105],
      [...around(a, 0.375 - 0.05 * back, end * 0.55), 0.1],
      [...around(a, 0.35 - 0.07 * back, end), 0.08],
    ]);
  }
  const locks = strands(ring, 0.04);
  const face = slab(0, -0.4, 0.55, 0.3, 0.66, 0.45, 0.13);
  const hollow = blob(0, -0.5, 0, 0.33, 0.62, 0.22);
  return (x, y, z) => {
    let d = carve(cap(x, y, z), face(x, y, z), 0.04);
    d = melt(d, locks(x, y, z, d + 0.052), 0.04);
    d = carve(d, hollow(x, y, z), 0.04);
    return melt(d, bangs(x, y, z, d + 0.039), 0.03);
  };
}

// ------------------------------------------------------------------ пряди по коже головы

// Голова - эллипсоид с такими полуосями (см. buildHead)
const SKULL = [R, R * HEAD_SQUASH, R * 0.97];

// Направление от центра головы. polar - угол от макушки (0 - макушка,
// π/2 - высота глаз), angle - вокруг головы, как у around()
const toward = (polar, angle) => [Math.sin(angle) * Math.sin(polar), Math.cos(polar), Math.cos(angle) * Math.sin(polar)];

// Точка в направлении dir на высоте lift над кожей головы (под кожей - с минусом)
function onSkull(dir, lift = 0) {
  const n = Math.hypot(dir[0], dir[1], dir[2]);
  const ux = dir[0] / n, uy = dir[1] / n, uz = dir[2] / n;
  const s = 1 / Math.hypot(ux / SKULL[0], uy / SKULL[1], uz / SKULL[2]) + lift;
  return [ux * s, uy * s, uz * s];
}

// Направление между a и b - по дуге: t = 0 - a, t = 1 - b
function between(a, b, t) {
  const na = Math.hypot(...a), nb = Math.hypot(...b);
  const ua = a.map((v) => v / na), ub = b.map((v) => v / nb);
  const omega = Math.acos(Math.min(1, Math.max(-1, ua[0] * ub[0] + ua[1] * ub[1] + ua[2] * ub[2])));
  if (omega < 1e-4) return ua;
  const ka = Math.sin((1 - t) * omega) / Math.sin(omega), kb = Math.sin(t * omega) / Math.sin(omega);
  return [ua[0] * ka + ub[0] * kb, ua[1] * ka + ub[1] * kb, ua[2] * ka + ub[2] * kb];
}

// Плавный переход от 0 к 1, пока t идёт от a до b (a может быть и больше b)
function ramp(a, b, t) {
  const u = Math.min(1, Math.max(0, (t - a) / (b - a)));
  return u * u * (3 - 2 * u);
}

// Линия роста волос: на каком polar она проходит в направлении angle. Над
// лбом - выше всего, перед ухом спускается бакенбардом (sideburn - насколько
// низко), на затылке - ниже всего
function hairline(angle, sideburn = 0.7) {
  const a = Math.abs(angle > Math.PI ? angle - Math.PI * 2 : angle);
  const back = (1 - Math.cos(a)) / 2;
  return 0.92 + 1.18 * back * back + sideburn * Math.exp(-(((a - 1.22) / 0.16) ** 2));
}
// У гладко зачёсанных волос бакенбарды короче
const combedLine = (angle) => hairline(angle, 0.22);

// Гладкий слой волос толщиной thick: у линии роста волос он плавно уходит
// под кожу - край не обрывается ступенькой
function sleek(thick, line = hairline) {
  const [a, b, c] = SKULL;
  return (x, y, z) => {
    const qx = x / a, qy = y / b, qz = z / c;
    const height = (Math.sqrt(qx * qx + qy * qy + qz * qz) - 1) * R;
    // Далеко от кожи линия роста волос не важна - хватает оценки
    if (height > thick + 0.12) return height - thick;
    if (height < -0.15) return height + 0.035;
    const edge = line(Math.atan2(x, z));
    const t = ramp(edge + 0.03, edge - 0.09, Math.acos(y / (Math.sqrt(x * x + y * y + z * z) || 1e-6)));
    return height + 0.035 - (thick + 0.035) * t;
  };
}

// Пряди по кругу головы: count штук, angle от 0 до 2π
const allAround = (count) => [...Array(count).keys()].map((i) => ((i + 0.5) / count) * Math.PI * 2);

// Пряди, зачёсанные к одной точке (пучок, хвостик): каждая начинается чуть
// выше линии роста волос в направлении angle и идёт по голове к направлению
// to. Начало пряди спрятано под гладким слоем волос, дальше её верх
// поднимается до top над кожей. thick - толщина пряди
function combed(angles, to, { thick = 0.06, top = 0.06, k = 0.03, line = combedLine } = {}) {
  return strands(angles.map((angle) => {
    const from = toward(line(angle) - 0.13, angle);
    return [0, 0.15, 0.35, 0.58, 0.8, 1].map((t) => [...onSkull(between(from, to, t), top * ramp(0, 0.4, t) - thick), thick]);
  }), k, 3);
}

// Два направления поперёк единичного направления n и друг друга
function across(n) {
  let u = [n[1], -n[0], 0];
  if (Math.hypot(...u) < 1e-3) u = [0, n[2], -n[1]];
  const length = Math.hypot(...u);
  u = u.map((v) => v / length);
  return [u, [n[1] * u[2] - n[2] * u[1], n[2] * u[0] - n[0] * u[2], n[0] * u[1] - n[1] * u[0]]];
}

// Бороздка по шару (центр center, радиус r): спираль вокруг оси n от polar0
// до polar1 (углы от оси), turns витков, count точек, thick - толщина. Так
// на пучке и шишке видно, как свернулись волосы
function spiralOnBall(center, r, n, [polar0, polar1], turns, thick, { count = 14 } = {}) {
  const [u, v] = across(n);
  const points = [];
  for (let i = 0; i <= count; i++) {
    const s = i / count, polar = polar0 + (polar1 - polar0) * s, turn = s * turns * Math.PI * 2;
    points.push([0, 1, 2].map((m) => center[m] + r * (n[m] * Math.cos(polar) + (u[m] * Math.cos(turn) + v[m] * Math.sin(turn)) * Math.sin(polar)))
      .concat(thick));
  }
  return points;
}

// Торчком: волосы - это сами шипы. Толстые у основания, они сливаются в одну
// шапку, а к концу сужаются в острый кончик и чуть выгнуты наружу, как языки
// пламени. Спереди острая чёлка, на макушке шипы смотрят вверх и назад, по
// бокам - в стороны, на затылке - назад и вниз.
// Шип: [polar и angle корня, polar и angle кончика, как далеко кончик от
// центра головы, толщина у корня]
const SPIKES = [
  // чёлка - на лоб, и на висках - вниз
  [0.42, 0.02, 1.08, 0.04, 0.47, 0.115], [0.5, 0.5, 1.02, 0.58, 0.48, 0.105], [0.5, -0.48, 1.04, -0.55, 0.48, 0.105],
  [0.78, 0.98, 1.36, 0.98, 0.47, 0.1], [0.78, -0.98, 1.36, -0.98, 0.47, 0.1],
  // макушка - вверх и назад
  [0.2, 3.1, 0.38, 2.9, 0.76, 0.14], [0.38, 1.0, 0.55, 1.25, 0.73, 0.13], [0.38, -1.0, 0.55, -1.25, 0.73, 0.13],
  [0.55, 2.3, 0.75, 2.45, 0.74, 0.13], [0.55, -2.3, 0.75, -2.45, 0.74, 0.13],
  // бока - в стороны, перед ушами - вниз
  [0.95, 1.55, 1.05, 1.85, 0.66, 0.12], [0.95, -1.55, 1.05, -1.85, 0.66, 0.12],
  [1.0, 1.15, 1.62, 1.25, 0.52, 0.1], [1.0, -1.15, 1.62, -1.25, 0.52, 0.1],
  // затылок - назад и вниз
  [0.95, 3.14, 1.62, 3.14, 0.72, 0.14], [1.25, 2.55, 1.75, 2.62, 0.64, 0.12], [1.25, -2.55, 1.75, -2.62, 0.64, 0.12],
  [1.7, 3.14, 2.15, 3.14, 0.58, 0.11],
];
// Под шапкой видны только короткие шипы, торчащие из-под неё: перед ушами,
// за ушами и на затылке
const SPIKES_UNDER_HAT = [
  [1.45, 1.18, 1.98, 1.25, 0.5, 0.095], [1.45, -1.18, 1.98, -1.25, 0.5, 0.095],
  [1.55, 2.1, 2.0, 2.2, 0.54, 0.1], [1.55, -2.1, 2.0, -2.2, 0.54, 0.1],
  [1.6, 2.65, 2.1, 2.75, 0.56, 0.105], [1.6, -2.65, 2.1, -2.75, 0.56, 0.105],
  [1.7, 3.14, 2.15, 3.14, 0.58, 0.11],
];
// Спереди волосы растут ниже - между шипами чёлки не видно лба
const spikyLine = (angle) => hairline(angle) + 0.16 * Math.max(0, Math.cos(angle));

function spikeOf([rootPolar, rootAngle, tipPolar, tipAngle, reach, base]) {
  const root = onSkull(toward(rootPolar, rootAngle), -0.03);
  const tip = toward(tipPolar, tipAngle).map((v) => v * reach);
  const mid = root.map((v, i) => (v + tip[i]) / 2);
  const out = Math.hypot(...mid);
  return [[...root, base], [...mid.map((v) => v * (1 + 0.06 / out)), base * 0.6], [...tip, 0.014]];
}

// Под украшением на макушке (crowned) нет шипов, торчащих вверх, а под
// шапкой (covered) - только те, что торчат из-под неё
function spikyShape(covered, crowned) {
  const list = covered ? SPIKES_UNDER_HAT : SPIKES.filter((s) => !(crowned && Math.cos(s[2]) * s[4] > 0.4));
  const spikes = strands(list.map(spikeOf), 0.045);
  const cap = sleek(0.05, spikyLine);
  return (x, y, z) => {
    const d = cap(x, y, z);
    return melt(d, spikes(x, y, z, d + 0.045), 0.045);
  };
}


// Пучок: волосы гладко зачёсаны вверх, к пучку на макушке, у лица - две
// короткие прядки. Сам пучок - тугой шар, по которому от основания к
// верхушке вьётся бороздка, как у свёрнутой косы. Под шапкой пучок собран
// низко, на затылке, под украшением на макушке (корона, бант) - на затылке повыше
const BUN = { high: [0.52, Math.PI], low: [1.92, Math.PI], back: [1.32, Math.PI] };
const BUN_SIZE = { high: 0.155, low: 0.13, back: 0.14 };

// spot и sizes - где пучок и какой (у «Пучка с прядкой» - свои), wisps -
// прядки у лица, nape - прядка, выбившаяся у шеи
function bunShape(where, { spot = BUN, sizes = BUN_SIZE, wisps = true, nape = false } = {}) {
  const n = toward(...spot[where]);
  const size = sizes[where];
  const center = onSkull(n, size * 0.8);
  const ball = blob(...center, size, size, size);
  const groove = strands([spiralOnBall(center, size * 1.03, n, [2.25, 0.2], 2.3, 0.026, { count: 30 })], 0.01, 2);
  const hair = combed(allAround(where === 'high' ? 14 : 12), n);
  const loose = [];
  // Прядки у лица: от виска выгибаются наружу и кончиком подворачиваются к щеке
  if (wisps) {
    for (const s of [-1, 1]) loose.push(lockOn([[1.0, s * 1.08, -0.015, 0.045], [1.3, s * 1.16, 0.035, 0.042], [1.58, s * 1.15, 0.05, 0.034], [1.8, s * 1.04, 0.03, 0.022]]));
  }
  // Прядка у шеи, за левым ухом: висит из-под волос и кончиком отгибается
  if (nape) loose.push(lockOn([[1.85, Math.PI - 0.9, -0.02, 0.06], [2.08, Math.PI - 0.92, 0.03, 0.058], [2.3, Math.PI - 0.98, 0.07, 0.042], [2.4, Math.PI - 1.15, 0.12, 0.016]]));
  const strayLocks = loose.length ? strands(loose, 0.02) : null;
  const cap = sleek(0.035, combedLine);
  return (x, y, z) => {
    let d = cap(x, y, z);
    d = melt(d, hair(x, y, z, d + 0.03), 0.03);
    if (strayLocks) d = melt(d, strayLocks(x, y, z, d + 0.02), 0.02);
    const b = ball(x, y, z);
    return melt(d, carve(b, groove(x, y, z, 0.016 - b), 0.016), 0.035);
  };
}

// Резинка у основания пучка: кольцо там, где шар пучка выходит из волос
function bunBand(head, where, color) {
  const n = toward(...BUN[where]);
  const size = BUN_SIZE[where], lift = 0.05;
  const ring = Math.sqrt(size * size - (size * 0.8 - lift) ** 2);
  const band = torus(head, ring, 0.024, mat(color), ...onSkull(n, lift));
  band.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), new THREE.Vector3(...n));
}

// Хвостик: волосы гладко зачёсаны назад, к резинке на затылке, на лбу -
// чёлка. Хвост от резинки пружинит вверх-назад и спадает вниз, уходя вбок, -
// поэтому его видно и спереди. Вбок - направо от фигурки (-x): этим боком она
// повёрнута к зрителю в редакторе и на картинках вещей. Хвост свит из четырёх
// прядей, к концу они сходятся в острый кончик. Под шапкой (covered) хвост
// собран ниже, чёлки не видно. tie - где резинка (polar, angle), path -
// середина хвоста, radii - его толщина от резинки до кончика
const PONYTAIL = {
  high: { tie: [1.0, Math.PI + 0.2], path: [[-0.1, 0.33, -0.52], [-0.18, 0.26, -0.66], [-0.26, 0.06, -0.69], [-0.31, -0.16, -0.59], [-0.3, -0.36, -0.46]],
    radii: [0.075, 0.125, 0.14, 0.13, 0.095, 0.035] },
  low: { tie: [1.98, Math.PI + 0.2], path: [[-0.1, -0.24, -0.48], [-0.17, -0.36, -0.51], [-0.24, -0.48, -0.46], [-0.27, -0.58, -0.38]],
    radii: [0.065, 0.105, 0.11, 0.085, 0.035] },
};
const PONYTAIL_BANGS = [[-0.66, 0.2], [-0.33, 0.168], [0.0, 0.178], [0.33, 0.166], [0.66, 0.2]];

// Где резинка и куда от неё идёт хвост
function ponytailTie(covered) {
  const { tie, path } = PONYTAIL[covered ? 'low' : 'high'];
  const at = onSkull(toward(...tie), 0.04);
  const to = path[0].map((v, i) => v - at[i]);
  const n = Math.hypot(...to);
  return { at, along: to.map((v) => v / n) };
}

function ponytailShape(covered) {
  const { path, radii, tie } = PONYTAIL[covered ? 'low' : 'high'];
  const { at } = ponytailTie(covered);
  const middle = new THREE.CatmullRomCurve3([at, ...path].map((p) => new THREE.Vector3(...p)));
  const steps = 16, span = radii.length - 1;
  const tail = [0, 1, 2, 3].map((j) => {
    const points = [];
    for (let i = 0; i <= steps; i++) {
      const s = i / steps;
      const p = middle.getPoint(s), tangent = middle.getTangent(s);
      const side = new THREE.Vector3(1, 0, 0).cross(tangent).normalize();
      const up = new THREE.Vector3().crossVectors(tangent, side);
      const k = Math.min(span - 1, Math.floor(s * span)), f = s * span - k;
      const radius = radii[k] + (radii[k + 1] - radii[k]) * f;
      const turn = (j / 4) * Math.PI * 2 + s * 2.4;
      const off = radius * 0.45 + 0.012 * s * s;
      p.addScaledVector(side, Math.cos(turn) * off).addScaledVector(up, Math.sin(turn) * off);
      points.push([p.x, p.y, p.z, Math.max(0.021, radius * 0.6)]);
    }
    return points;
  });
  const locks = strands(tail, 0.03, 2);
  // Спереди, где чёлка, зачёсанных прядей нет
  const angles = allAround(13).filter((a) => covered || Math.abs(a - Math.PI) < 2.25);
  const hair = combed(angles, toward(...tie));
  const fringe = covered ? null : bangsOf(PONYTAIL_BANGS);
  const cap = sleek(0.035, combedLine);
  return (x, y, z) => {
    let d = cap(x, y, z);
    d = melt(d, hair(x, y, z, d + 0.03), 0.03);
    if (fringe) d = melt(d, fringe(x, y, z, d + 0.03), 0.03);
    return melt(d, locks(x, y, z, d + 0.03), 0.03);
  };
}

// Ирокез: гребень из округлых прядей вдоль макушки, бока головы голые
function mohawkShape() {
  const crest = strands([...Array(11).keys()].map((i) => {
    const a = -0.95 + i * 0.2, top = 0.57 - Math.abs(i - 5) * 0.012;
    return [[0, Math.cos(a) * 0.33, Math.sin(a) * 0.33, 0.085], [0, Math.cos(a) * top, Math.sin(a) * top, 0.062]];
  }), 0.03, 6);
  return (x, y, z) => crest(x * 1.5, y, z);   // гребень уже, чем высокий
}

// ------------------------------------------------------------------ детали причёсок

// Сглаженный максимум: пересечение двух форм со скруглённым ребром
const smax = (a, b, k) => -melt(-a, -b, k);

// Линия роста волос из частей (как hairline): front - polar над серединой
// лба, back - на затылке. burn - бакенбард перед ухом, nape - мысик за ухом:
// [angle, насколько ниже, ширина]; sharp - острые, как у короткой стрижки.
// tilt(angle) - добавка для несимметричных линий (angle со знаком: + - левая
// сторона фигурки, - правая)
function lineOf({ front = 0.92, back = 2.1, burn = null, nape = null, sharp = false, tilt = null } = {}) {
  const bump = sharp
    ? (a, [at, depth, width]) => depth * Math.max(0, 1 - Math.abs(a - at) / width) ** 1.6
    : (a, [at, depth, width]) => depth * Math.exp(-(((a - at) / width) ** 2));
  return (angle) => {
    const signed = angle > Math.PI ? angle - Math.PI * 2 : angle;
    const a = Math.abs(signed), t = (1 - Math.cos(a)) / 2;
    let polar = front + (back - front) * t * t;
    if (burn) polar += bump(a, burn);
    if (nape) polar += bump(a, nape);
    if (tilt) polar += tilt(signed);
    return polar;
  };
}

// Шапочка волос толщиной thick до линии роста волос line. В отличие от
// sleek, край не уходит под кожу, а заканчивается скруглённым бортиком
function capOf(thick, line, k = 0.025) {
  const [a, b, c] = SKULL;
  return (x, y, z) => {
    const qx = x / a, qy = y / b, qz = z / c;
    const shell = (Math.sqrt(qx * qx + qy * qy + qz * qz) - 1) * R - thick;
    if (shell > 0.12) return shell;
    const r = Math.sqrt(x * x + y * y + z * z) || 1e-6;
    return carve(shell, (line(Math.atan2(x, z)) - Math.acos(Math.max(-1, Math.min(1, y / r)))) * r, k);
  };
}

// Вырез для лица: впереди (z > front) всё ниже линии top(x) и не дальше half
// от середины по x. round - насколько скруглены углы
function faceCut({ top = () => 0.22, half = 0.32, front = 0.06, round = 0.07 } = {}) {
  return (x, y, z) => smax(smax(y - top(x), Math.abs(x) - half, round), front - z, round);
}
// Линия волос аркой: над серединой лба - top, к вискам опускается на drop
const arch = (top, drop = 0.1, half = 0.32) => (x) => top - drop * (x / half) ** 2;

// Объём волос: капля drop [центр, радиусы], без выреза для лица face и всего,
// что ниже длины length(angle) - высоты нижнего края в направлении angle.
// hollow - пустота под волосами, где шея
function volumeOf(drop, { face = null, length = null, hollow = null, k = 0.04 } = {}) {
  const shape = blob(...drop);
  return (x, y, z) => {
    let d = shape(x, y, z);
    if (d > 0.12) return d;
    if (face) d = carve(d, face(x, y, z), k);
    if (length) d = carve(d, y - length(Math.atan2(x, z)), k);
    if (hollow) d = carve(d, hollow(x, y, z), k);
    return d;
  };
}

// Длина волос по кругу: near - у левого уха фигурки (+x, его видно на
// картинках), back - на затылке, far - у правого уха. Между ними - плавно
function lengthAround(near, back, far = near) {
  return (angle) => {
    const t = Math.min(1, Math.abs(angle) / Math.PI);
    const side = angle >= 0 ? near : far;
    return side + (back - side) * ramp(0.45, 1, t);
  };
}

// Много шариков [x, y, z, радиус], слитых в одно облако, - кудряшки. Чтобы
// не перебирать все шарики для каждой точки, они разложены по ячейкам сетки:
// точке нужны только шарики своей ячейки (дальше reach - не важно, насколько)
function balls(list, k, reach = 0.1) {
  const size = 0.06;
  const data = Float64Array.from(list.flat());
  const lo = [0, 1, 2].map((i) => Math.min(...list.map((b) => b[i] - b[3])) - reach);
  const hi = [0, 1, 2].map((i) => Math.max(...list.map((b) => b[i] + b[3])) + reach);
  const n = lo.map((v, i) => Math.max(1, Math.ceil((hi[i] - v) / size)));
  const cells = new Array(n[0] * n[1] * n[2]);
  list.forEach((ball, id) => {
    const from = [0, 1, 2].map((i) => Math.max(0, Math.floor((ball[i] - ball[3] - reach - lo[i]) / size)));
    const to = [0, 1, 2].map((i) => Math.min(n[i] - 1, Math.floor((ball[i] + ball[3] + reach - lo[i]) / size)));
    for (let c = from[2]; c <= to[2]; c++) {
      for (let b = from[1]; b <= to[1]; b++) {
        for (let a = from[0]; a <= to[0]; a++) {
          const cell = a + n[0] * (b + n[1] * c);
          (cells[cell] || (cells[cell] = [])).push(id * 4);
        }
      }
    }
  });
  return (x, y, z) => {
    const a = Math.floor((x - lo[0]) / size), b = Math.floor((y - lo[1]) / size), c = Math.floor((z - lo[2]) / size);
    if (a < 0 || b < 0 || c < 0 || a >= n[0] || b >= n[1] || c >= n[2]) return reach;
    const ids = cells[a + n[0] * (b + n[1] * c)];
    if (!ids) return reach;
    let d = 1e9;
    for (const o of ids) {
      const dx = x - data[o], dy = y - data[o + 1], dz = z - data[o + 2];
      const one = Math.sqrt(dx * dx + dy * dy + dz * dz) - data[o + 3];
      d = d > 1e8 ? one : melt(d, one, k);
    }
    return d;
  };
}

// Точки на поверхности формы base: по count направлениям из центра center,
// равномерно по сфере, ищется, где форма кончается снаружи (луч идёт
// снаружи внутрь). keep(точка) - нужна ли она
function dotsOn(base, center, count, keep = () => true) {
  const dots = [];
  const golden = Math.PI * (3 - Math.sqrt(5));
  const at = (dir, t) => base(center[0] + dir[0] * t, center[1] + dir[1] * t, center[2] + dir[2] * t);
  for (let i = 0; i < count; i++) {
    const y = 1 - (2 * (i + 0.5)) / count, r = Math.sqrt(1 - y * y), turn = i * golden;
    const dir = [Math.cos(turn) * r, y, Math.sin(turn) * r];
    let t = 1.2;
    while (t > 0 && at(dir, t) > 0) t -= 0.02;
    if (t <= 0) continue;
    let inside = t, outside = t + 0.02;
    for (let j = 0; j < 10; j++) {
      const mid = (inside + outside) / 2;
      if (at(dir, mid) < 0) inside = mid; else outside = mid;
    }
    const p = dir.map((v, m) => center[m] + v * inside);
    if (keep(p)) dots.push(p);
  }
  return dots;
}

// Насколько точка выше кожи головы
function overSkin([x, y, z]) {
  return (Math.hypot(x / SKULL[0], y / SKULL[1], z / SKULL[2]) - 1) * R;
}

// Кудрявая форма: на поверхность base садятся шарики радиусом r (count
// направлений из центра center, keep - где они нужны), сама base чуть
// уменьшена - между шариками остаются ложбинки. Под кожей шариков нет -
// иначе они проступали бы на лбу
function curlyOver(base, center, count, r, keep = () => true, k = 0.025) {
  const dots = dotsOn(base, center, count, (p) => overSkin(p) > 0.03 && keep(p));
  const cloud = balls(dots.map((p) => [...p, r]), k);
  return (x, y, z) => melt(base(x, y, z) + r * 0.45, cloud(x, y, z), k);
}

// Тонкая прядь от точки к точке по коже: [polar, angle, высота над кожей,
// толщина] на каждую точку
const lockOn = (points) => points.map(([polar, angle, lift, r]) => [...onSkull(toward(polar, angle), lift), r]);

// Бороздка (пробор) по коже: точки [polar, angle], на высоте lift
function grooveOn(points, lift, thick = 0.016) {
  return strands([points.map(([polar, angle]) => [...onSkull(toward(polar, angle), lift), thick])], 0.01);
}

// Выбритые виски: тонкий ёжик на коже там, где region(angle, polar) < 0
function stubbleShape(region) {
  const [a, b, c] = SKULL;
  return (x, y, z) => {
    const qx = x / a, qy = y / b, qz = z / c;
    const height = (Math.sqrt(qx * qx + qy * qy + qz * qz) - 1) * R - 0.014;
    if (height > 0.1) return height;
    const r = Math.sqrt(x * x + y * y + z * z) || 1e-6;
    return smax(height, region(Math.atan2(x, z), Math.acos(Math.max(-1, Math.min(1, y / r)))) * r, 0.02);
  };
}

// Ёжик - цвета волос, сквозь него просвечивает кожа
function stubbleColor(colors) {
  return new THREE.Color(colors.hair).lerp(new THREE.Color(colors.skin), 0.6);
}

// Шишка на макушке: тугой шарик и торчащий из него хохолок. at - polar и
// angle, size - радиус шарика. Отдаёт поле формы
function knotShape(at, size, tuft = true) {
  const n = toward(...at);
  const center = onSkull(n, size * 1.35);
  const ball = blob(...center, size, size, size);
  const groove = strands([spiralOnBall(center, size * 1.03, n, [2.2, 0.3], 1.6, 0.016, { count: 20 })], 0.01, 2);
  // Хохолок загибается назад, к затылку
  const u = [0, n[2], -n[1]];
  const tip = (s, lift, r) => [...center.map((v, i) => v + n[i] * (size + lift) + u[i] * s), r];
  const sprout = tuft ? strands([[tip(0, -0.04, 0.035), tip(0.02, 0.05, 0.032), tip(0.075, 0.095, 0.024), tip(0.13, 0.07, 0.013)]], 0.02) : null;
  return (x, y, z) => {
    const b = ball(x, y, z);
    if (b > 0.2) return b;
    let d = carve(b, groove(x, y, z, 0.016 - b), 0.016);
    if (sprout) d = melt(d, sprout(x, y, z, d + 0.02), 0.02);
    return d;
  };
}

// ---------- гладкие причёски: пучок, грибок, волна, коса, боб, пробор, вихры

// Пучок с прядкой: волосы гладко зачёсаны к высокому пучку на затылке, у
// шеи выбилась короткая прядка. Под шапкой пучок ниже, под короной - сзади
const TOPBUN = { high: [0.7, Math.PI], low: [1.92, Math.PI], back: [1.32, Math.PI] };
const TOPBUN_SIZE = { high: 0.15, low: 0.13, back: 0.14 };

// Грибок: круглая шапка волос закрывает уши, снизу волосы подвёрнуты внутрь.
// Чёлка наискосок: над правым глазом ниже, над левым - выше
function mushroomShape(covered) {
  return volumeOf(covered ? [0, 0.02, -0.02, 0.48, 0.44, 0.48] : [0, 0.05, -0.02, 0.485, 0.46, 0.49], {
    face: faceCut({ top: (x) => 0.12 + 0.2 * x - 0.35 * x * x, half: 0.31, round: 0.1 }),
    length: () => -0.22,
    hollow: blob(0, -0.42, -0.02, 0.36, 0.46, 0.36),
    k: 0.06,
  });
}

// Волна с пучком: пробор справа, там же маленький пучок; волосы волной
// наискосок через лоб падают за левое ухо до подбородка. Справа ухо открыто
function sweepShape(covered) {
  const hair = volumeOf([0.02, 0.04, -0.02, 0.48, 0.46, 0.48], {
    face: faceCut({ top: (x) => 0.19 - 0.25 * x, half: 0.31, round: 0.06 }),
    length: lengthAround(-0.27, -0.18, 0.06),
    hollow: blob(0.02, -0.4, -0.02, 0.36, 0.44, 0.36),
    k: 0.05,
  });
  const knot = covered ? null : knotShape([0.6, -0.95], 0.08, false);
  // Волна: валик волос от пробора через лоб к левому виску и вниз
  const roll = covered ? null : strands([lockOn([[0.6, -0.8, 0.06, 0.075], [0.42, -0.2, 0.1, 0.09], [0.62, 0.45, 0.1, 0.095],
    [0.98, 0.85, 0.085, 0.085], [1.4, 1.0, 0.06, 0.06]])], 0.04);
  if (!knot) return hair;
  return (x, y, z) => {
    let d = hair(x, y, z);
    d = melt(d, roll(x, y, z, d + 0.04), 0.04);
    return melt(d, knot(x, y, z), 0.025);
  };
}

// Чёлка и косичка: ровная густая чёлка, волосы убраны назад - уши открыты,
// перед ушами по пряди; сзади от макушки к шее - коса из четырёх шариков
function bubbleBraidShape(covered) {
  const cap = capOf(0.05, lineOf({ front: 0.95, burn: [1.2, 0.3, 0.14] }));
  const fringe = covered ? null : strands([-0.66, -0.33, 0, 0.33, 0.66].map((a) => lockOn([
    [0.32, a * 0.4, -0.03, 0.075], [0.78, a * 0.88, 0.0, 0.075], [1.22, a, 0.0, 0.07],
  ])), 0.022);
  const sides = strands([-1, 1].map((s) => lockOn([[1.0, s * 1.12, -0.005, 0.045], [1.38, s * 1.18, 0.018, 0.04], [1.78, s * 1.15, 0.022, 0.013]])), 0.02);
  const braid = balls([[1.0, 0.1], [1.27, 0.105], [1.53, 0.1], [1.78, 0.088]].map(([p, r]) => [...onSkull(toward(p, Math.PI - 0.3), r * 1.1), r]), 0.02);
  return (x, y, z) => {
    let d = cap(x, y, z);
    if (fringe) d = melt(d, carve(fringe(x, y, z, d + 0.022), y - 0.13, 0.012), 0.022);
    d = melt(d, sides(x, y, z, d + 0.02), 0.02);
    return melt(d, braid(x, y, z), 0.02);
  };
}

// Боб с чёлкой: до плеч, кончики отогнуты наружу; густая чёлка до бровей, у
// правой щеки - длинная прядь
function flipBobShape(covered) {
  const cap = hairDome();
  const ring = [];
  for (let i = 0; i < 11; i++) {
    const a = 1.12 + (i / 10) * (Math.PI * 2 - 2.24);
    ring.push([
      [...around(a, 0.2, 0.2), 0.1], [...around(a, 0.36, 0), 0.105], [...around(a, 0.39, -0.21), 0.1],
      [...around(a, 0.41, -0.34), 0.08], [...around(a, 0.5, -0.38 - 0.012 * (i % 2)), 0.045],
    ]);
  }
  const locks = strands(ring, 0.04);
  const fringe = covered ? null : strands([
    ...[[-0.55, 0.13], [-0.2, 0.12], [0.15, 0.125], [0.5, 0.135]].map(([a, y]) => [
      [0.04, 0.3, 0.1, 0.09], [...around(a * 0.62 + 0.03, 0.183, 0.31), 0.082], [...around(a, Math.sqrt(0.385 ** 2 - y * y), y), 0.06],
    ]),
    lockOn([[0.55, -0.6, -0.02, 0.07], [1.05, -0.9, 0.02, 0.06], [1.5, -0.98, 0.03, 0.045], [1.85, -0.92, 0.03, 0.015]]),
  ], 0.03);
  const face = slab(0, -0.4, 0.55, 0.3, 0.66, 0.45, 0.13);
  const hollow = blob(0, -0.42, -0.02, 0.35, 0.46, 0.35);
  return (x, y, z) => {
    let d = carve(cap(x, y, z), face(x, y, z), 0.04);
    d = melt(d, locks(x, y, z, d + 0.052), 0.04);
    d = carve(d, hollow(x, y, z), 0.04);
    return fringe ? melt(d, fringe(x, y, z, d + 0.039), 0.03) : d;
  };
}

// Пробор с прядью: короткие гладкие волосы, пробор справа, волосы зачёсаны
// налево и назад; у левого виска падает длинная изогнутая прядь
function sideLockShape(covered) {
  const cap = capOf(0.065, lineOf({ front: 0.86, back: 2.0, burn: [1.22, 0.32, 0.13], nape: [2.0, 0.12, 0.3], sharp: true }));
  // Зачёсанные от пробора волосы поднимаются над левой половиной головы
  const swept = blob(0.07, 0.22, 0.02, 0.34, 0.22, 0.37);
  const part = grooveOn([[0.86, -0.5], [0.6, -0.62], [0.32, -0.85]], 0.065);
  const lock = covered ? null : strands([lockOn([[0.74, 0.3, 0.035, 0.055], [1.04, 0.5, 0.05, 0.05], [1.34, 0.62, 0.045, 0.034], [1.62, 0.6, 0.035, 0.012]])], 0.025);
  return (x, y, z) => {
    let d = cap(x, y, z);
    if (d < 0.15) d = melt(d, smax(swept(x, y, z), d - 0.05, 0.04), 0.05);
    if (d < 0.1) d = carve(d, part(x, y, z, 0.03), 0.014);
    return lock ? melt(d, lock(x, y, z, d + 0.025), 0.025) : d;
  };
}

// Волнистые вихры: короткая стрижка, на макушке - волны, спереди волна
// поднята надо лбом. Бакенбарды острые
function wavesShape(covered) {
  const cap = capOf(0.045, lineOf({ front: 0.88, back: 2.0, burn: [1.22, 0.36, 0.13], nape: [2.0, 0.14, 0.3], sharp: true }));
  const ridges = covered ? [] : [-0.5, -0.17, 0.17, 0.5].map((a0, i) => {
    const points = [];
    for (let j = 0; j <= 8; j++) {
      const polar = 0.82 - j * 0.11, angle = a0 + 0.14 * Math.sin(j * 1.5 + i * 1.3);
      points.push([...onSkull(toward(Math.abs(polar), polar < 0 ? angle + Math.PI : angle), 0.035 + (j === 0 ? 0.035 : 0)), 0.075]);
    }
    return points;
  });
  const waves = strands(ridges, 0.03, 2);
  return (x, y, z) => {
    const d = cap(x, y, z);
    return ridges.length ? melt(d, waves(x, y, z, d + 0.03), 0.03) : d;
  };
}

// ---------- кудри, волны, выбритые виски и шишки

// Афро-пучок: волосы гладко зачёсаны к пышному кудрявому пучку на затылке
const AFROPUFF = { high: [0.8, Math.PI], low: [1.85, Math.PI], back: [1.3, Math.PI] };
const AFROPUFF_SIZE = { high: 0.24, low: 0.17, back: 0.21 };

function afroPuffShape(where) {
  const n = toward(...AFROPUFF[where]);
  const size = AFROPUFF_SIZE[where];
  const center = onSkull(n, size * 0.62);
  const puff = curlyOver(blob(...center, size, size * 0.95, size), center, Math.round(size * 260), size * 0.3);
  const hair = combed(allAround(14), n);
  const cap = sleek(0.035, combedLine);
  return (x, y, z) => {
    let d = cap(x, y, z);
    d = melt(d, hair(x, y, z, d + 0.03), 0.03);
    return melt(d, puff(x, y, z), 0.03);
  };
}

// Кудряшки до плеч: мелкие тугие завитки, пробор посередине
function coilsShape(covered) {
  const face = faceCut({ top: arch(0.23, 0.1, 0.29), half: 0.29, round: 0.12 });
  const base = volumeOf([0, -0.07, -0.03, 0.47, 0.51, 0.48], { face, length: lengthAround(-0.42, -0.46), hollow: blob(0, -0.52, -0.02, 0.34, 0.6, 0.3) });
  const curls = curlyOver(base, [0, -0.03, -0.03], covered ? 380 : 520, 0.048, (p) => face(...p) > 0.03 && p[1] > -0.45);
  const part = covered ? null : grooveOn([[0.82, 0.0], [0.5, 0.0], [0.2, 0.0]], 0.1, 0.03);
  return part ? (x, y, z) => carve(curls(x, y, z), part(x, y, z, 0.05), 0.02) : curls;
}

// Под короной, тиарой и бантом пышная причёска примята сверху - чтобы они
// сидели на ней, а не тонули
const pressed = (shape, top = 0.53) => (x, y, z) => smax(shape(x, y, z), y - top, 0.06);

// Кудри набок: пышная копна до подбородка, кудрявая чёлка, слева - пышнее
function maneShape(where) {
  const face = faceCut({ top: arch(0.23, 0.1, 0.31), half: 0.31, round: 0.1 });
  const base = volumeOf([0.07, 0.01, -0.03, 0.52, 0.47, 0.52], {
    face, length: lengthAround(-0.29, -0.22, -0.16), hollow: blob(0, -0.42, -0.02, 0.36, 0.46, 0.36),
  });
  const curls = curlyOver(base, [0.05, 0.02, -0.02], where === 'covered' ? 120 : 130, 0.092, (p) => face(...p) > -0.03 && p[1] > -0.3);
  return where === 'crowned' ? pressed(curls) : curls;
}

// Кудри с ободком: кудри до шеи, кудрявая чёлка, поверх - красный ободок. Под
// ободком кудри примяты
const HEADBAND = [[1.42, Math.PI / 2], [0.9, Math.PI / 2], [0.4, 0.6], [0.32, 0], [0.4, -0.6], [0.9, -Math.PI / 2], [1.42, -Math.PI / 2]];
const headbandPath = () => HEADBAND.map(([polar, angle]) => onSkull(toward(polar, angle), 0.155));
// Под шапкой ободка не видно, а корона, тиара и бант надеваются вместо него
function headbandShape(where) {
  const face = faceCut({ top: arch(0.22, 0.1, 0.31), half: 0.31, round: 0.1 });
  const base = volumeOf([0, 0.06, -0.04, 0.5, 0.48, 0.51], { face, length: lengthAround(-0.05, -0.16), hollow: blob(0, -0.42, -0.02, 0.36, 0.46, 0.36) });
  const curls = curlyOver(base, [0, 0.06, -0.03], 130, 0.085, (p) => face(...p) > -0.03 && p[1] > -0.2);
  if (where === 'covered') return curls;
  if (where === 'crowned') return pressed(curls);
  const band = strands([headbandPath().map((p) => [...p, 0.05])], 0.01, 6);
  return (x, y, z) => carve(curls(x, y, z), band(x, y, z, 0.1), 0.02);
}

// Афро: большая круглая копна. Под шапкой - поменьше, под короной - примята сверху
function afroShape(where) {
  const drop = where === 'covered' ? [0, 0.0, -0.05, 0.52, 0.45, 0.52] : [0, 0.1, -0.06, 0.6, 0.58, 0.6];
  const face = faceCut({ top: arch(0.24, 0.1, 0.33), half: 0.33, round: 0.1 });
  const base = volumeOf(drop, { face, length: () => -0.22, hollow: blob(0, -0.44, -0.02, 0.36, 0.46, 0.36) });
  const curly = curlyOver(base, [0, drop[1], drop[2]], where === 'covered' ? 130 : 150, where === 'covered' ? 0.09 : 0.11,
    (p) => face(...p) > -0.03 && p[1] > -0.25);
  return where === 'crowned' ? pressed(curly) : curly;
}

// Длинные волосы прядями по кругу: от пробора вниз, length(angle) - докуда.
// wave - как сильно пряди вьются, flip - насколько кончики отогнуты наружу
function longLocks({ count = 13, first = 1.05, length = () => -0.45, wave = 0, flip = 0, tip = 0.03, widen = 0.07, thick = 0.1 } = {}) {
  const list = [];
  for (let i = 0; i < count; i++) {
    const a = first + (i / (count - 1)) * (Math.PI * 2 - first * 2);
    const end = length(a > Math.PI ? a - Math.PI * 2 : a) - 0.03 * (i % 2);
    const points = [[...around(a, 0.2, 0.22), 0.1], [...around(a, 0.36, 0.02), 0.105]];
    for (let j = 1; j <= 6; j++) {
      const s = j / 6, y = 0.02 + (end - 0.02) * s;
      // Волна - и вбок, и от головы: тогда она видна и на краю причёски
      const turn = a + wave * Math.sin(s * 8 + i * 1.7);
      const radius = 0.375 + widen * s + flip * s ** 3 + wave * 0.35 * Math.sin(s * 9 + i * 0.4) * s;
      points.push([...around(turn, radius, y), thick + (tip - thick) * s ** 2.2]);
    }
    list.push(points);
  }
  return strands(list, 0.04);
}

// Волнистые: до плеч, пряди вьются, кончики острые. С чёлкой (bangs) - на лоб
// падают волнистые пряди
function wavyShape(covered, bangs = false) {
  const cap = hairDome();
  const locks = longLocks({ count: 15, length: lengthAround(-0.44, -0.52), wave: 0.11, widen: 0.12, thick: 0.115 });
  const fringe = covered || !bangs ? null : strands([-0.56, -0.19, 0.19, 0.56].map((a, i) => {
    const points = [];
    for (let j = 0; j <= 4; j++) {
      const s = j / 4;
      points.push([...onSkull(toward(0.32 + s * 1.0, a * (0.35 + 0.65 * s) + 0.1 * Math.sin(s * 6 + i * 2)), 0.01 + 0.02 * s), 0.085 - 0.06 * s ** 1.5]);
    }
    return points;
  }), 0.03);
  const face = slab(0, -0.4, 0.55, 0.3, 0.645, 0.45, 0.13);
  const hollow = blob(0, -0.5, 0, 0.33, 0.62, 0.24);
  const part = grooveOn([[0.95, -0.4], [0.6, -0.45], [0.3, -0.5]], 0.06);
  return (x, y, z) => {
    let d = carve(cap(x, y, z), face(x, y, z), 0.04);
    d = melt(d, locks(x, y, z, d + 0.052), 0.04);
    d = carve(d, hollow(x, y, z), 0.04);
    if (!fringe && d < 0.1) d = carve(d, part(x, y, z, 0.03), 0.014);
    return fringe ? melt(d, fringe(x, y, z, d + 0.03), 0.03) : d;
  };
}

// Хвост набок: пробор справа, волосы зачёсаны назад и собраны низко за левым
// ухом; волнистый хвост спадает на плечо
const SIDETAIL_TIE = [1.72, Math.PI - 0.75];
function sideTailShape() {
  const tie = onSkull(toward(...SIDETAIL_TIE), 0.03);
  const path = [tie, [0.33, -0.27, -0.33], [0.4, -0.45, -0.28], [0.43, -0.62, -0.2], [0.4, -0.76, -0.12]];
  const middle = new THREE.CatmullRomCurve3(path.map((p) => new THREE.Vector3(...p)));
  const tail = [0, 1, 2].map((j) => {
    const points = [];
    for (let i = 0; i <= 12; i++) {
      const s = i / 12, p = middle.getPoint(s);
      const radius = 0.085 + 0.06 * Math.sin(Math.min(1, s * 1.6) * Math.PI / 2) - 0.12 * s ** 3;
      const wave = 0.05 * Math.sin(s * 9 + j * 2.1);
      points.push([p.x + wave + (j - 1) * 0.035 * s, p.y, p.z + (j - 1) * 0.045 * s, Math.max(0.018, radius * 0.7)]);
    }
    return points;
  });
  const locks = strands(tail, 0.03, 2);
  const hair = combed(allAround(13), toward(...SIDETAIL_TIE));
  const part = grooveOn([[0.92, -0.45], [0.6, -0.55], [0.32, -0.75]], 0.055);
  const cap = sleek(0.035, combedLine);
  return (x, y, z) => {
    let d = cap(x, y, z);
    d = melt(d, hair(x, y, z, d + 0.03), 0.03);
    if (d < 0.1) d = carve(d, part(x, y, z, 0.03), 0.014);
    return melt(d, locks(x, y, z, d + 0.03), 0.03);
  };
}

// Выбритый висок: слева висок выбрит, длинные волосы с макушки зачёсаны
// направо и падают до подбородка острыми прядями
// Выбрито округлое место вокруг левого уха
const UNDERCUT_SIDE = (angle, polar) => (Math.hypot((angle - 1.7) / 0.95, (polar - 1.48) / 0.6) - 1) * 0.55;
function undercutShape(covered) {
  const base = lineOf({ front: 0.86 });
  // Слева (у выбритого виска) волосы кончаются высоко, над виском
  const cap = capOf(0.08, (a) => {
    const near = ramp(0.35, 0.62, a) * ramp(3.05, 2.72, a);
    return base(a) + (0.98 - base(a)) * near;
  });
  // Справа длинные пряди с макушки падают до подбородка, закрывая ухо
  const locks = covered ? null : strands([-0.4, -0.78, -1.16, -1.54, -1.92].map((a, i) => lockOn([
    [0.5, a * 0.6, 0.0, 0.085], [1.05, a, 0.045, 0.085], [1.62, a - 0.08, 0.045, 0.062],
    [2.08 + (i % 2) * 0.1, a - 0.1, 0.035, 0.014],
  ])), 0.03);
  return (x, y, z) => {
    const d = cap(x, y, z);
    return locks ? melt(d, locks(x, y, z, d + 0.03), 0.03) : d;
  };
}

// Полупучок: прямые волосы до подбородка с острыми кончиками, ушки открыты,
// на макушке - маленькая шишка с хохолком (под короной - на затылке, под
// шапкой её нет)
function halfUpShape(where) {
  const covered = where === 'covered';
  const cap = hairDome();
  const ring = [];
  for (const a of [1.15, 1.95, 2.3, 2.65, 3.0, 3.28, 3.63, 3.98, 4.33, 5.13]) {
    const end = -0.27 - 0.04 * (ring.length % 2);
    ring.push([[...around(a, 0.2, 0.2), 0.1], [...around(a, 0.37, 0.0), 0.1], [...around(a, 0.4, end * 0.6), 0.09], [...around(a, 0.41, end), 0.02]]);
  }
  const locks = strands(ring, 0.035);
  const knot = covered ? null : knotShape(where === 'crowned' ? [1.2, Math.PI] : [0.45, Math.PI], 0.09);
  const face = slab(0, -0.4, 0.55, 0.3, 0.64, 0.45, 0.13);
  const ears = slab(0, -0.12, -0.02, 0.6, 0.11, 0.12, 0.08);
  const hollow = blob(0, -0.42, -0.02, 0.35, 0.46, 0.35);
  const part = grooveOn([[0.95, 0.02], [0.55, 0.0], [0.3, 0.0]], 0.055);
  return (x, y, z) => {
    let d = carve(carve(cap(x, y, z), face(x, y, z), 0.04), ears(x, y, z), 0.04);
    d = melt(d, locks(x, y, z, d + 0.045), 0.035);
    d = carve(d, hollow(x, y, z), 0.04);
    if (d < 0.1) d = carve(d, part(x, y, z, 0.03), 0.014);
    return knot ? melt(d, knot(x, y, z), 0.02) : d;
  };
}

// Прямые: длинные прямые волосы с пробором посередине, на спине кончики
// чуть отогнуты
function straightShape() {
  const cap = hairDome();
  const locks = longLocks({ length: lengthAround(-0.5, -0.58), flip: 0.06, tip: 0.05, widen: 0.03 });
  const face = slab(0, -0.4, 0.55, 0.3, 0.64, 0.45, 0.13);
  const hollow = blob(0, -0.5, 0, 0.33, 0.62, 0.24);
  const part = grooveOn([[0.92, 0.0], [0.55, 0.0], [0.25, 0.0]], 0.055);
  return (x, y, z) => {
    let d = carve(cap(x, y, z), face(x, y, z), 0.04);
    d = melt(d, locks(x, y, z, d + 0.052), 0.04);
    d = carve(d, hollow(x, y, z), 0.04);
    return d < 0.1 ? carve(d, part(x, y, z, 0.03), 0.014) : d;
  };
}

// Косой пробор: короткие гладкие волосы, пробор справа, бакенбарды и мысик за
// ухом острые
function sideCutShape() {
  const cap = capOf(0.07, lineOf({ front: 0.84, back: 2.02, burn: [1.22, 0.4, 0.12], nape: [2.0, 0.16, 0.25], sharp: true }));
  const swept = blob(0.06, 0.2, 0.0, 0.36, 0.24, 0.4);
  const part = grooveOn([[0.84, -0.48], [0.58, -0.62], [0.3, -0.9]], 0.075);
  return (x, y, z) => {
    let d = cap(x, y, z);
    if (d < 0.15) d = melt(d, smax(swept(x, y, z), d - 0.045, 0.04), 0.05);
    return d < 0.1 ? carve(d, part(x, y, z, 0.03), 0.014) : d;
  };
}

// Кудрявый андеркат: виски и затылок выбриты, сверху - шапка кудрей, кудри
// чуть свисают на лоб
const CURLTOP_SHAVED = (angle, polar) => smax(0.95 - polar + 0.25 * ramp(1.2, 0, Math.abs(angle)), 0.75 - Math.abs(angle), 0.1);
function curlTopShape(covered) {
  const top = blob(0, 0.2, -0.03, 0.4, 0.27, 0.43);
  const keep = (p) => p[1] > (covered ? 0.05 : 0.12) && !(p[2] > 0.2 && p[1] < 0.18);
  return curlyOver(top, [0, 0.1, -0.03], covered ? 70 : 110, 0.075, keep);
}

// Чёлка на глаз: каре до подбородка с острыми кончиками; длинная чёлка с
// пробора справа падает наискосок на левый глаз
function emoShape(covered) {
  const cap = hairDome();
  const ring = [];
  for (let i = 0; i < 11; i++) {
    const a = 1.1 + (i / 10) * (Math.PI * 2 - 2.2), end = -0.24 - 0.04 * (i % 2);
    ring.push([[...around(a, 0.2, 0.2), 0.1], [...around(a, 0.37, 0.0), 0.1], [...around(a, 0.4, end * 0.6), 0.09], [...around(a, 0.4, end), 0.02]]);
  }
  const locks = strands(ring, 0.035);
  const fringe = covered ? null : strands([[-0.4, 0.06], [-0.05, 0.3], [0.3, 0.52]].map(([a, b], i) => lockOn([
    [0.35, -0.7, -0.03, 0.08], [0.8, a, 0.0, 0.075], [1.25 + i * 0.12, b, 0.02, 0.05], [1.5 + i * 0.12, b + 0.06, 0.03, 0.014],
  ])), 0.03);
  const face = slab(0, -0.4, 0.55, 0.3, 0.645, 0.45, 0.13);
  const hollow = blob(0, -0.42, -0.02, 0.35, 0.46, 0.35);
  return (x, y, z) => {
    let d = carve(cap(x, y, z), face(x, y, z), 0.04);
    d = melt(d, locks(x, y, z, d + 0.045), 0.035);
    d = carve(d, hollow(x, y, z), 0.04);
    return fringe ? melt(d, fringe(x, y, z, d + 0.03), 0.03) : d;
  };
}

// Взъерошенные: короткая стрижка, надо лбом торчат острые вихры
const TUFTS = [[0.55, -0.5, 0.95, -0.62, 0.52, 0.12], [0.45, -0.15, 0.82, -0.2, 0.55, 0.125], [0.45, 0.2, 0.84, 0.28, 0.54, 0.125],
  [0.58, 0.55, 0.95, 0.75, 0.52, 0.115], [0.3, 0.95, 0.5, 1.25, 0.55, 0.11], [0.3, -0.95, 0.5, -1.25, 0.55, 0.11]];
function tuftsShape(covered) {
  const cap = capOf(0.055, lineOf({ front: 0.88, back: 2.0, burn: [1.22, 0.38, 0.12], nape: [2.0, 0.16, 0.25], sharp: true }));
  // Вихры короче и толще шипов «торчком», кончик не такой острый
  const tufts = covered ? null : strands(TUFTS.map((s) => spikeOf(s).map(([x, y, z, r], i) => [x, y, z, i === 2 ? 0.03 : r * (i ? 1.15 : 1)])), 0.03);
  return (x, y, z) => {
    const d = cap(x, y, z);
    return tufts ? melt(d, tufts(x, y, z, d + 0.03), 0.03) : d;
  };
}

// Шишка: короткие волосы гладко зачёсаны назад, к маленькой шишке с хохолком
// на макушке. Бакенбарды острые
const TOPKNOT = { high: [0.55, Math.PI], back: [1.2, Math.PI] };
function topKnotShape(where) {
  const n = toward(...TOPKNOT[where === 'back' ? 'back' : 'high']);
  const line = lineOf({ front: 0.9, back: 2.0, burn: [1.22, 0.36, 0.12], nape: [2.0, 0.14, 0.25], sharp: true });
  const cap = capOf(0.04, line);
  const hair = combed(allAround(12), n, { thick: 0.055, top: 0.055, line });
  const knot = where === 'covered' ? null : knotShape(TOPKNOT[where === 'back' ? 'back' : 'high'], 0.095);
  return (x, y, z) => {
    let d = cap(x, y, z);
    d = melt(d, hair(x, y, z, d + 0.03), 0.03);
    return knot ? melt(d, knot(x, y, z), 0.02) : d;
  };
}

// ------------------------------------------------------------------ все причёски

// Как строится каждая причёска. fit: covered - под шапкой (без чёлки и
// всего, что торчит вверх), crowned - под украшением на макушке (CROWNING):
// без торчащих вверх прядей, пучки - на затылке; crowded - на макушке рожки
// или ушки; colors - цвета фигурки (ёжик выбритых висков - с кожей)
const HAIRSTYLES = {
  'bald': () => {},
  'short': (head, color, { covered }) =>
    sculptHair(head, `crop|${covered}`, color, () => cropShape(covered), [-0.5, -0.24, -0.52, 0.5, 0.5, 0.5]),
  'long': (head, color, { covered }) =>
    sculptHair(head, `long|${covered}`, color, () => longShape(covered), [-0.58, -0.68, -0.58, 0.58, 0.52, 0.54]),
  'bob': (head, color, { covered }) =>
    sculptHair(head, `bob|${covered}`, color, () => bobShape(covered), [-0.58, -0.44, -0.58, 0.58, 0.52, 0.54]),
  'mohawk': (head, color, { covered, crowned }) => {
    if (covered || crowned) return hairCap(head, color, 0.36 * Math.PI);
    sculptHair(head, 'mohawk', color, mohawkShape, [-0.12, 0, -0.58, 0.12, 0.68, 0.6], underSkin, 0.018);
  },
  'spiky': (head, color, { covered, crowned, crowded }) => {
    const low = crowned || crowded;
    sculptHair(head, `spiky|${covered}|${low}`, color, () => spikyShape(covered, low), [-0.6, -0.38, -0.76, 0.6, 0.76, 0.46]);
  },
  'bun': (head, color, { covered, crowned }) => {
    const where = covered ? 'low' : crowned ? 'back' : 'high';
    sculptHair(head, `bun|${where}`, color, () => bunShape(where), [-0.48, -0.34, -0.66, 0.48, 0.64, 0.36]);
    bunBand(head, where, shade(color, 0.7));
  },
  'ponytail': (head, color, { covered }) => {
    sculptHair(head, `ponytail|${covered}`, color, () => ponytailShape(covered), [-0.5, -0.68, -0.9, 0.46, 0.5, 0.44]);
    // Резинка - там, где начинается хвост
    const { at, along } = ponytailTie(covered);
    const tie = torus(head, 0.07, 0.035, mat('#e5484d'), ...at);
    tie.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), new THREE.Vector3(...along));
  },
  // гладкие: пучок, грибок, волна, коса, боб, пробор, вихры
  'topbun': (head, color, { covered, crowned }) => {
    const where = covered ? 'low' : crowned ? 'back' : 'high';
    sculptHair(head, `topbun|${where}`, color, () => bunShape(where, { spot: TOPBUN, sizes: TOPBUN_SIZE, wisps: false, nape: true }),
      [-0.48, -0.42, -0.66, 0.48, 0.64, 0.36]);
  },
  'mushroom': (head, color, { covered }) =>
    sculptHair(head, `mushroom|${covered}`, color, () => mushroomShape(covered), [-0.56, -0.3, -0.56, 0.56, 0.56, 0.56]),
  'sweep': (head, color, { covered }) =>
    sculptHair(head, `sweep|${covered}`, color, () => sweepShape(covered), [-0.56, -0.32, -0.56, 0.56, 0.54, 0.56]),
  'bubblebraid': (head, color, { covered }) =>
    sculptHair(head, `bubblebraid|${covered}`, color, () => bubbleBraidShape(covered), [-0.48, -0.32, -0.6, 0.48, 0.48, 0.52]),
  'flipbob': (head, color, { covered }) =>
    sculptHair(head, `flipbob|${covered}`, color, () => flipBobShape(covered), [-0.62, -0.5, -0.62, 0.62, 0.52, 0.54]),
  'sidelock': (head, color, { covered }) =>
    sculptHair(head, `sidelock|${covered}`, color, () => sideLockShape(covered), [-0.5, -0.3, -0.52, 0.52, 0.5, 0.5]),
  'waves': (head, color, { covered }) =>
    sculptHair(head, `waves|${covered}`, color, () => wavesShape(covered), [-0.5, -0.3, -0.52, 0.5, 0.52, 0.52]),
  // кудри, волны, выбритые виски и шишки
  'afropuff': (head, color, { covered, crowned }) => {
    const where = covered ? 'low' : crowned ? 'back' : 'high';
    sculptHair(head, `afropuff|${where}`, color, () => afroPuffShape(where), [-0.5, -0.36, -0.86, 0.5, 0.8, 0.4], underSkin, 0.0225);
  },
  'coils': (head, color, { covered }) =>
    sculptHair(head, `coils|${covered}`, color, () => coilsShape(covered), [-0.58, -0.54, -0.6, 0.58, 0.56, 0.54], underSkin, 0.02),
  'mane': (head, color, fit) => {
    const where = variantOf(fit);
    sculptHair(head, `mane|${where}`, color, () => maneShape(where), [-0.68, -0.4, -0.68, 0.7, 0.68, 0.62], underSkin, 0.0225);
  },
  'headband': (head, color, fit) => {
    const where = variantOf(fit);
    sculptHair(head, `headband|${where}`, color, () => headbandShape(where), [-0.64, -0.3, -0.66, 0.64, 0.66, 0.6], underSkin, 0.0225);
    if (where === 'plain') strand(head, 'headband', headbandPath(), 0.04, 0.04, mat('#e5484d', { rough: 0.6 }), { segments: 30, radial: 10 });
  },
  'afro': (head, color, fit) => {
    const where = variantOf(fit);
    sculptHair(head, `afro|${where}`, color, () => afroShape(where), [-0.78, -0.36, -0.8, 0.78, 0.84, 0.66], underSkin, 0.025);
  },
  'wavy': (head, color, { covered }) =>
    sculptHair(head, `wavy|${covered}`, color, () => wavyShape(covered), [-0.6, -0.7, -0.62, 0.6, 0.52, 0.56]),
  'sidetail': (head, color) =>
    sculptHair(head, 'sidetail', color, sideTailShape, [-0.48, -0.86, -0.52, 0.58, 0.5, 0.46]),
  'wavybangs': (head, color, { covered }) =>
    sculptHair(head, `wavybangs|${covered}`, color, () => wavyShape(covered, true), [-0.6, -0.7, -0.62, 0.6, 0.52, 0.56]),
  'undercut': (head, color, { covered, colors }) => {
    sculptHair(head, `undercut|${covered}`, color, () => undercutShape(covered), [-0.56, -0.34, -0.56, 0.56, 0.56, 0.56]);
    sculptHair(head, 'undercut-side', stubbleColor(colors), () => stubbleShape(UNDERCUT_SIDE), [0, -0.3, -0.48, 0.48, 0.42, 0.42], underSkin, 0.02);
  },
  'halfup': (head, color, fit) => {
    const where = variantOf(fit);
    sculptHair(head, `halfup|${where}`, color, () => halfUpShape(where), [-0.56, -0.4, -0.62, 0.56, 0.68, 0.54]);
  },
  'straight': (head, color) =>
    sculptHair(head, 'straight', color, straightShape, [-0.58, -0.74, -0.62, 0.58, 0.52, 0.56]),
  'sidecut': (head, color) =>
    sculptHair(head, 'sidecut', color, sideCutShape, [-0.5, -0.3, -0.52, 0.5, 0.5, 0.5]),
  'curltop': (head, color, { covered, colors }) => {
    sculptHair(head, `curltop|${covered}`, color, () => curlTopShape(covered), [-0.56, -0.12, -0.56, 0.56, 0.62, 0.56], underSkin, 0.0225);
    sculptHair(head, 'curltop-sides', stubbleColor(colors), () => stubbleShape(CURLTOP_SHAVED), [-0.48, -0.3, -0.48, 0.48, 0.42, 0.42], underSkin, 0.02);
  },
  'emo': (head, color, { covered }) =>
    sculptHair(head, `emo|${covered}`, color, () => emoShape(covered), [-0.58, -0.42, -0.58, 0.58, 0.52, 0.56]),
  'tufts': (head, color, { covered }) =>
    sculptHair(head, `tufts|${covered}`, color, () => tuftsShape(covered), [-0.52, -0.3, -0.54, 0.52, 0.66, 0.6]),
  'topknot': (head, color, { covered, crowned }) => {
    const where = covered ? 'covered' : crowned ? 'back' : 'high';
    sculptHair(head, `topknot|${where}`, color, () => topKnotShape(where), [-0.5, -0.3, -0.62, 0.5, 0.7, 0.5]);
  },
};

// Вариант причёски: под шапкой, под украшением на макушке или как есть
function variantOf({ covered, crowned }) {
  return covered ? 'covered' : crowned ? 'crowned' : 'plain';
}

function buildHair(head, style, color, fit) {
  (HAIRSTYLES[style] || HAIRSTYLES.short)(head, color, fit);
}

// hairStyle - причёска под убором. Лысина: то, что лежит поверх причёски
// (бант, тиара), садится ниже; на пышной причёске украшения на макушке -
// выше, наушники - шире, а цветок - поверх прядей (HAIR_FIT).
// extra - украшение (head_extra): с рожками бант съезжает назад, за них.
// topEars - на макушке ушки (TOP_EARS): бант тоже съезжает за них, а дужка
// наушников наклоняется вперёд - перед ними. rule - как под убором прижаты
// волосы (у красной банданы - по причёске, bandFit: по нему лежит лента)
function buildHeadwear(head, item, colors, hairStyle = 'short', extra = null, topEars = false, rule = null) {
  const fit = HAIR_FIT[hairStyle] || {};
  const lift = hairStyle === 'bald' ? -0.045 : (fit.lift && fit.lift[item.style]) || 0;
  const wide = fit.wide || 1;
  const color = item.color || '#e5484d';
  const accent = item.accent || shade(color, 0.7);
  const m = mat(color);
  switch (item.style) {
    case 'beanie': {
      const d = dome(head, R * 1.13, 0.52 * Math.PI, m, 0.02);
      d.scale.set(1, 0.95, 1);
      const band = torus(head, R * 1.1, 0.06, mat(shade(color, 0.85)), 0, 0.03, 0);
      band.rotation.x = Math.PI / 2;
      sphere(head, 0.11, mat('#f4f1ea', { rough: 0.95 }), 0, R * 1.1 + 0.07, 0, 10);
      break;
    }
    case 'cowboy': {
      cylinder(head, 0.64, 0.64, 0.035, m, 0, 0.2, 0, 36);
      cylinder(head, 0.27, 0.32, 0.3, m, 0, 0.36, 0, 28);
      cylinder(head, 0.325, 0.325, 0.06, mat(shade(color, 0.5)), 0, 0.25, 0, 28);
      break;
    }
    case 'tophat': {
      cylinder(head, 0.44, 0.44, 0.035, m, 0, 0.26, 0, 36);
      cylinder(head, 0.27, 0.27, 0.46, m, 0, 0.5, 0, 32);
      cylinder(head, 0.275, 0.275, 0.07, mat(accent), 0, 0.32, 0, 32);
      break;
    }
    case 'crown': {
      const gold = mat(color, { metal: 0.55, rough: 0.3 });
      const y = R * 0.9 + lift;
      cylinder(head, 0.31, 0.29, 0.14, gold, 0, y, 0, 10);
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * Math.PI * 2;
        cone(head, 0.07, 0.2, gold, Math.sin(a) * 0.29, y + 0.16, Math.cos(a) * 0.29, 6);
        sphere(head, 0.045, mat(i % 2 ? '#4f7fe0' : accent, { rough: 0.25 }), Math.sin(a) * 0.31, y, Math.cos(a) * 0.31, 6);
      }
      break;
    }
    case 'headphones': {
      const band = torus(head, R * 1.12 * wide, 0.035, m, 0, 0.02, 0, Math.PI);
      band.rotation.x = topEars ? EARS_BAND_TILT : 0;
      for (const s of [-1, 1]) {
        const cup = cylinder(head, 0.13, 0.13, 0.09, m, s * R * 1.08 * wide, -0.02, 0, 20);
        cup.rotation.z = Math.PI / 2;
        const pad = cylinder(head, 0.1, 0.1, 0.02, mat(accent, { emissive: new THREE.Color(accent).getHex(), glow: 0.35 }), s * R * (1.08 * wide + 0.06), -0.02, 0, 20);
        pad.rotation.z = Math.PI / 2;
      }
      break;
    }
    case 'flower': {
      // Цветок за ухом: лепестки вокруг жёлтой серединки, смотрит вперёд-вбок
      const flower = new THREE.Group();
      flower.position.set(...(fit.flower || [0.3, 0.26, 0.2]));
      flower.lookAt(new THREE.Vector3(0.9, 0.5, 1.2).add(flower.position));
      head.add(flower);
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        const petal = sphere(flower, 0.075, m, Math.cos(a) * 0.09, Math.sin(a) * 0.09, 0, 8);
        petal.scale.set(1, 1, 0.45);
      }
      sphere(flower, 0.055, mat('#ffd23f'), 0, 0, 0.03, 8);
      break;
    }
    case 'beret': {
      // Мягкий плоский блин, сдвинутый набок, ободок и хвостик сверху
      const beret = new THREE.Group();
      beret.position.set(0.04, R * 0.62, -0.03);
      beret.rotation.set(-0.12, 0, -0.24);
      head.add(beret);
      const top = sphere(beret, 0.5, mat(color, { rough: 0.97 }), 0, 0.05, 0, 20);
      top.scale.set(0.94, 0.3, 0.92);
      const band = torus(beret, R * 0.88, 0.035, mat(accent, { rough: 0.95 }), 0, -0.04, 0);
      band.rotation.x = Math.PI / 2;
      cylinder(beret, 0.012, 0.02, 0.07, mat(accent), 0, 0.22, 0, 8);
      break;
    }
    case 'witch': {
      // Широкие поля, высокий конус с заломом на конце, лента с пряжкой
      cylinder(head, 0.66, 0.66, 0.03, m, 0, 0.24, 0, 40);
      strand(head, `witch|${color}`, [[0, 0.25, 0], [0, 0.46, -0.01], [0.02, 0.68, -0.06], [0.1, 0.84, -0.16], [0.23, 0.9, -0.21]],
        0.3, 0.012, m, { segments: 26, radial: 24, ease: 1.25 });
      cylinder(head, 0.302, 0.315, 0.075, mat(accent, { rough: 0.6 }), 0, 0.29, 0, 32);
      const gold = mat('#e8c25a', { metal: 0.6, rough: 0.3 });
      box(head, 0.09, 0.07, 0.02, gold, 0, 0.29, 0.31, 0.01);
      box(head, 0.05, 0.035, 0.022, mat(accent), 0, 0.29, 0.312, 0.008);
      // Звёздочки по полям
      for (const [a, k] of [[0.9, 0.5], [-1.3, 0.56], [2.5, 0.48]]) {
        sphere(head, 0.022, glow('#ffd86b', 0.8), Math.sin(a) * k, 0.26, Math.cos(a) * k, 6);
      }
      break;
    }
    case 'tiara': {
      // Тонкий обруч поверх волос, спереди - зубцы и камень
      const metal = mat(color, { metal: 0.7, rough: 0.28 });
      const tiara = new THREE.Group();
      tiara.position.set(0, R * 0.7 + lift, 0.03);
      tiara.rotation.x = -0.32;
      head.add(tiara);
      const ring = torus(tiara, 0.31, 0.022, metal, 0, 0, 0);
      ring.rotation.x = Math.PI / 2;
      for (let i = -3; i <= 3; i++) {
        const a = i * 0.3;
        const height = 0.09 + (3 - Math.abs(i)) * 0.05;
        cone(tiara, i ? 0.028 : 0.036, height, metal, Math.sin(a) * 0.31, height / 2, Math.cos(a) * 0.31, 6);
        if (i % 2 === 0) sphere(tiara, 0.021, glow(accent, 0.6), Math.sin(a) * 0.31, height + 0.012, Math.cos(a) * 0.31, 8);
      }
      sphere(tiara, 0.048, glow(accent, 0.7), 0, 0.06, 0.325, 12);
      break;
    }
    case 'bow': {
      // Большой бант на макушке: две петли, узелок и хвостики
      const bow = new THREE.Group();
      if ((extra && extra.style === 'horns') || topEars) {
        bow.position.set(0, R * 0.98 + lift, -0.25);
        bow.rotation.x = -0.95;
      } else {
        bow.position.set(0, R * 1.1 + lift, -0.1);
        bow.rotation.x = -0.45;
      }
      head.add(bow);
      const cloth = mat(color, { rough: 0.35, metal: 0.05 });
      for (const s of [-1, 1]) {
        const loop = sphere(bow, 0.5, cloth, s * 0.17, 0.03, 0, 16);
        loop.scale.set(0.36, 0.25, 0.11);
        loop.rotation.z = s * 0.3;
        const fold = sphere(bow, 0.5, mat(shade(color, 0.55)), s * 0.1, 0.025, 0.035, 10);
        fold.scale.set(0.11, 0.14, 0.06);
        const tail = box(bow, 0.07, 0.2, 0.018, cloth, s * 0.065, -0.12, -0.01, 0.007);
        tail.rotation.z = s * 0.35;
      }
      sphere(bow, 0.06, mat(accent, { rough: 0.5 }), 0, 0.015, 0.03, 12);
      break;
    }
    case 'panda_hood':
      pandaHood(head, item);
      break;
    case 'bandana':
      bandana(head, item, rule && rule.band ? rule : bandFit(null));
      break;
    case 'kerchief':
      kerchief(head, item);
      break;
    case 'cat_hat':
      catHat(head, item);
      break;
    case 'bomb':
      bombHat(head, item);
      break;
  }
}

// Шляпка-бомба (награда за «Вечно мимо»: в угадайке под пустой коробкой -
// бомба): чёрный блестящий купол на макушке с ободком, сверху - металлическое
// горлышко и фитиль, на его конце горит искра
function bombHat(head, item) {
  const { y, radius, squash } = BOMB;
  const color = item.color || '#2b2a33';
  const shell = mat(color, { rough: 0.3, metal: 0.25 });
  const d = dome(head, radius, 0.5 * Math.PI, shell, y);
  d.scale.set(1, squash, 1);
  const band = torus(head, radius - 0.008, 0.02, mat(shade(color, 0.72), { rough: 0.45, metal: 0.3 }), 0, y + 0.014, 0);
  band.rotation.x = Math.PI / 2;
  // Блик на куполе
  const shine = sphere(head, 0.07, mat('#ffffff', { rough: 0.25, emissive: 0xffffff, glow: 0.25 }), -0.15, y + radius * squash * 0.8, 0.2, 10);
  shine.scale.set(1.25, 0.42, 0.75);
  shine.rotation.set(-0.5, 0, 0.55);
  // Горлышко с ободком
  const metal = mat(item.trim || '#9aa0ad', { metal: 0.6, rough: 0.3 });
  const top = y + radius * squash;
  cylinder(head, 0.075, 0.088, 0.075, metal, 0, top + 0.012, 0, 20);
  const lip = torus(head, 0.078, 0.013, metal, 0, top + 0.05, 0);
  lip.rotation.x = Math.PI / 2;
  // Фитиль загибается вбок, на конце - искра: огонёк и лучики
  const end = [0.15, top + 0.21, 0.07];
  strand(head, 'bomb-fuse', [[0, top + 0.03, 0], [0.01, top + 0.12, -0.01], [0.07, top + 0.2, 0.02], end],
    0.017, 0.012, mat('#c9b38a', { rough: 0.95 }), { segments: 16, radial: 8 });
  const spark = item.accent || '#ffb12e';
  sphere(head, 0.042, glow('#fff3c2', 2.4), end[0], end[1], end[2], 10);
  sphere(head, 0.064, mat(spark, { emissive: new THREE.Color(spark).getHex(), glow: 1.5, rough: 0.5 }), end[0], end[1], end[2], 10)
    .scale.setScalar(0.9);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + 0.2;
    const long = i % 2 === 0;
    const ray = cone(head, 0.016, long ? 0.1 : 0.07, glow(spark, 1.8), end[0] + Math.cos(a) * 0.075, end[1] + Math.sin(a) * 0.075, end[2], 6);
    ray.rotation.z = a - Math.PI / 2;
  }
}

// ------------------------------------------------------------------ банданы и шляпка с ушками

// Ткань банданы: по цвету - белые «огурцы» (пейсли) с каплей внутри,
// между ними - цветочки и точки. repeat - сколько раз рисунок ложится по u и v
function bandanaCloth(color, accent, repeat) {
  return fabric(`bandana|${color}|${accent}`, 128, 128, (ctx, w, h) => {
    ctx.fillStyle = color;
    ctx.fillRect(0, 0, w, h);
    const paisley = (x, y, s, turn) => {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(turn);
      ctx.scale(s, s);
      const drop = (k) => {
        ctx.beginPath();
        ctx.moveTo(0, 10 * k);
        ctx.bezierCurveTo(-11 * k, 10 * k, -13 * k, -2 * k, -7 * k, -8 * k);
        ctx.bezierCurveTo(-3 * k, -12 * k, 4 * k, -14 * k, 9 * k, -21 * k);
        ctx.bezierCurveTo(10 * k, -12 * k, 12 * k, -5 * k, 10 * k, 2 * k);
        ctx.bezierCurveTo(9 * k, 7 * k, 5 * k, 10 * k, 0, 10 * k);
        ctx.closePath();
      };
      ctx.fillStyle = accent;
      drop(1);
      ctx.fill();
      ctx.fillStyle = color;
      drop(0.62);
      ctx.fill();
      ctx.fillStyle = accent;
      ctx.beginPath(); ctx.arc(0, 1, 2.6, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    };
    const flower = (x, y, r) => {
      ctx.fillStyle = accent;
      for (let i = 0; i < 4; i++) {
        const a = (i / 4) * Math.PI * 2 + 0.4;
        ctx.beginPath(); ctx.arc(x + Math.cos(a) * r, y + Math.sin(a) * r, r * 0.75, 0, Math.PI * 2); ctx.fill();
      }
      ctx.fillStyle = color;
      ctx.beginPath(); ctx.arc(x, y, r * 0.5, 0, Math.PI * 2); ctx.fill();
    };
    for (const [x, y, s, turn] of [[34, 36, 1.15, 0.5], [98, 100, 1.15, 0.5 + Math.PI], [98, 30, 0.8, 2.2], [32, 98, 0.8, -1]]) {
      for (const ox of [-w, 0, w]) for (const oy of [-h, 0, h]) paisley(x + ox, y + oy, s, turn);
    }
    for (const [x, y] of [[66, 66], [4, 66], [66, 4], [128, 64]]) flower(x, y, 3.4);
    ctx.fillStyle = accent;
    for (const [x, y] of [[60, 20], [20, 64], [108, 64], [64, 112], [14, 12], [116, 118]]) {
      ctx.beginPath(); ctx.arc(x, y, 1.8, 0, Math.PI * 2); ctx.fill();
    }
  }, { repeat, rough: 0.9 });
}

// Конец банданы, торчащий из узла: лепесток, у узла уже, к кончику острый
const BANDANA_END = { length: 0.17, wide: 0.06, flat: 0.32 };
const bandanaEndWidth = (u) => (u < 0.4 ? 0.6 + 0.4 * Math.sin((u / 0.4) * Math.PI / 2) : ((1 - u) / 0.6) ** 0.8);

// Конец растёт из (x, y, z) вдоль своей +y, повёрнутой на rotation; curl -
// насколько он изгибается к своей +z (с минусом - к -z)
function bandanaEnd(g, material, x, y, z, rotation, { length = BANDANA_END.length, curl = -0.12 } = {}) {
  const { wide, flat } = BANDANA_END;
  const end = new THREE.Group();
  end.position.set(x, y, z);
  end.rotation.set(...rotation);
  g.add(end);
  place(end, earBlade(`bandana-end|${length}|${curl}`, 0, length, (u) => wide * bandanaEndWidth(u), flat,
    (yy) => [0, (curl * yy * yy) / length]), material);
  return end;
}

// Красная бандана сложена лентой и повязана вокруг головы: узел спереди на
// макушке, два конца торчат вверх в стороны. Лента идёт по наклонной
// плоскости: спереди - на макушке, по бокам - над ушами и за ними, сзади -
// под затылком. half - половина ширины ленты, thick - толщина, steps - на
// сколько кусков делится лента, когда её подгоняют под причёску (bandFit)
const BAND = { half: 0.056, thick: 0.028, steps: 48 };
// Где лента: [polar спереди, у узла; polar сзади, на затылке] (polar - угол
// от макушки). С ушками на макушке (TOP_EARS) лента чуть впереди - перед
// ними, с рожками - позади, за ними (как бант)
const BAND_WAYS = { plain: [0.55, 1.8], ears: [0.68, 1.8], horns: [0.3, 1.85] };

// Плоскость ленты (normal · p = offset в координатах головы) через её
// середину спереди и сзади; up - в плоскости, вверх и вперёд, к узлу
const bandPlanes = new Map();
function bandPlane(way) {
  const key = way.join('|');
  if (!bandPlanes.has(key)) {
    const [, b, c] = SKULL;
    const [front, back] = way;
    const fy = b * Math.cos(front), fz = c * Math.sin(front);
    const dy = fy - b * Math.cos(back), dz = fz + c * Math.sin(back);
    const n = Math.hypot(dy, dz);
    const normal = [0, -dz / n, dy / n];
    bandPlanes.set(key, { normal, offset: normal[1] * fy + normal[2] * fz, up: [0, normal[2], -normal[1]] });
  }
  return bandPlanes.get(key);
}

// Точка кожи головы под лентой (way - BAND_WAYS). t - угол вдоль ленты:
// π/2 - узел спереди на макушке, 0 и π - бока (левый, +x, и правый), 3π/2 -
// затылок; k - поперёк ленты, -1 и 1 - её края
function bandSkull(way, t, k = 0) {
  const { normal, offset, up } = bandPlane(way);
  const d = offset + k * BAND.half;
  const c = normal.map((v) => v * d);
  const dir = [Math.cos(t), Math.sin(t) * up[1], Math.sin(t) * up[2]];
  const [a, b, e] = SKULL;
  const qa = (dir[0] / a) ** 2 + (dir[1] / b) ** 2 + (dir[2] / e) ** 2;
  const qb = 2 * ((c[0] * dir[0]) / a ** 2 + (c[1] * dir[1]) / b ** 2 + (c[2] * dir[2]) / e ** 2);
  const qc = (c[0] / a) ** 2 + (c[1] / b) ** 2 + (c[2] / e) ** 2 - 1;
  const s = (-qb + Math.sqrt(Math.max(0, qb * qb - 4 * qa * qc))) / (2 * qa);
  return [c[0] + s * dir[0], c[1] + s * dir[1], c[2] + s * dir[2]];
}

// Значение по ленте: values - через равные шаги по t, между ними - по прямой
function bandAt(values, t) {
  const n = values.length;
  const f = ((((t / (Math.PI * 2)) % 1) + 1) % 1) * n;
  const i = Math.floor(f) % n;
  return values[i] + (values[(i + 1) % n] - values[i]) * (f - Math.floor(f));
}

// Где точка p (координаты головы) относительно ленты: t - угол вдоль неё,
// k - поперёк (|k| ≤ 1 - под лентой), skull - расстояние до кожи по лучу
// из центра головы, len - до самой точки
function bandCoords(way, p) {
  const { normal, offset, up } = bandPlane(way);
  const len = Math.hypot(p.x, p.y, p.z) || 1e-6;
  const ux = p.x / len, uy = p.y / len, uz = p.z / len;
  const skull = 1 / Math.hypot(ux / SKULL[0], uy / SKULL[1], uz / SKULL[2]);
  const sy = uy * skull, sz = uz * skull;
  const k = (normal[1] * sy + normal[2] * sz - offset) / BAND.half;
  const t = Math.atan2(sy * up[1] + sz * up[2], ux * skull);
  return { t, k, skull, len };
}

// За краем ленты волосы поднимаются до своей высоты не сразу, а плавно:
// прижаты слабее и слабее, пока |k| растёт от 1 до 1 + BAND_EDGE
const BAND_EDGE = 0.7;

// Докуда волосы в точке p могут подниматься под лентой (limit - расстояние
// от центра головы) и насколько сильно их туда прижимает (weight). core -
// точка прямо под лентой там, где лента лежит на волосах, - выше limit её
// быть не должно (это проверяют тесты)
function bandLimit(rule, p) {
  const { t, k, skull, len } = bandCoords(rule.way, p);
  const over = bandAt(rule.over, t);
  return {
    core: Math.abs(k) <= 1 && over >= 0.999,
    limit: skull + bandAt(rule.lift, t),
    weight: over * smoothStep(1 + BAND_EDGE, 1, Math.abs(k)),
    len,
  };
}

function tuckUnderBand(p, rule) {
  const { limit, weight, len } = bandLimit(rule, p);
  if (weight <= 0 || len <= limit) return false;
  p.multiplyScalar((len - weight * (len - limit)) / len);
  return true;
}

// Как лента ложится на причёску hair (группа волос в координатах головы).
// Вдоль ленты в steps местах лучи снаружи к центру головы ищут, какой толщины
// там волосы. Где волосы не толще, чем на макушке у узла, лента лежит на них
// (over = 1): поверх их сглаженной высоты, в пышную причёску чуть утопая, а
// что выше - прижато (tuckUnderBand). Где волосы густые и длинные (сзади, за
// ушами у длинных причёсок, под хвостом), лента уходит под них (over = 0) и
// лежит на коже. way - где лента (BAND_WAYS). Отдаёт правило { band, way,
// lift, over }: lift - высота низа ленты над кожей, over - насколько она
// поверх волос. Запоминается по формам причёски (они общие - cached)
const bandFits = new Map();
const bandRay = new THREE.Raycaster();
function bandFit(hair, way = BAND_WAYS.plain) {
  const meshes = [];
  if (hair) hair.traverse((object) => { if (object.isMesh) meshes.push(object); });
  const id = `${way}|${meshes.map((mesh) => mesh.geometry.uuid).join(',')}`;
  if (bandFits.has(id)) return bandFits.get(id);
  const n = BAND.steps;
  const height = new Array(n).fill(0);
  if (meshes.length) {
    hair.updateWorldMatrix(true, true);
    const toWorld = hair.matrixWorld, toHair = toWorld.clone().invert();
    for (let i = 0; i < n; i++) {
      for (const k of [-0.85, 0, 0.85]) {
        const skull = new THREE.Vector3(...bandSkull(way, (i / n) * Math.PI * 2, k));
        const out = skull.clone().normalize();
        bandRay.set(skull.clone().addScaledVector(out, 1.2).applyMatrix4(toWorld), out.clone().negate().transformDirection(toWorld));
        const hit = bandRay.intersectObjects(meshes, false)[0];
        if (hit) height[i] = Math.max(height[i], hit.point.applyMatrix4(toHair).length() - skull.length());
      }
    }
  }
  const around = (values, reach) => values.map((_, i) => {
    let sum = 0;
    for (let j = -reach; j <= reach; j++) sum += values[(i + j + n) % n];
    return sum / (reach * 2 + 1);
  });
  // Высота волос на макушке у узла - по ней видно, где волосы гуще
  const top = Math.max(...height.filter((_, i) => Math.sin((i / n) * Math.PI * 2) > 0.6));
  const over = around(height.map((h) => (h <= top + 0.04 ? 1 : 0)), 3).map((v) => smoothStep(0.15, 0.85, v));
  const ride = around(height, 2).map((h) => (h > 0.09 ? 0.09 + (h - 0.09) * 0.6 : h));
  const round = (v) => Math.round(v * 10000) / 10000;
  const rule = {
    band: true,
    way,
    lift: ride.map((h, i) => round(0.004 + Math.max(0, h - 0.004) * over[i])),
    over: over.map(round),
  };
  bandFits.set(id, rule);
  return rule;
}

// Лента красной банданы по правилу rule (bandFit) и узел с концами. Правило
// остаётся у убора (userData.band) - по нему тесты проверяют волосы
function bandana(head, item, rule) {
  head.userData.band = rule;
  const color = item.color || '#c7283a', accent = item.accent || '#f6efe4';
  const cloth = bandanaCloth(color, accent, [18, 2]);
  // Лента - замкнутое кольцо; в сечении - линза: сверху выпуклая, снизу
  // плоская, края скруглены. Где лента ушла под волосы, она тоньше
  place(head, surface(`bandana|${rule.way}|${rule.lift}|${rule.over}`, 144, 12, (u, v) => {
    const t = u * Math.PI * 2;
    const outside = v <= 0.5;
    const k = outside ? -1 + 4 * v : 3 - 4 * v;
    const thick = BAND.thick * (0.4 + 0.6 * bandAt(rule.over, t));
    const bulge = Math.max(0, 1 - Math.abs(k) ** 2.4) ** (1 / 2.4);
    const h = bandAt(rule.lift, t) + (outside ? thick * bulge : -0.002 * bulge);
    const s = bandSkull(rule.way, t, k);
    const len = Math.hypot(...s);
    return s.map((c) => c * (1 + h / len));
  }, true), cloth);
  // Узел - спереди на макушке, поверх ленты
  const front = bandSkull(rule.way, Math.PI / 2, 0);
  const up = new THREE.Vector3(...front).normalize();
  const knot = new THREE.Group();
  knot.position.copy(up).multiplyScalar(Math.hypot(...front) + bandAt(rule.lift, Math.PI / 2) + BAND.thick * 0.9);
  const along = new THREE.Vector3(1, 0, 0);
  const facing = new THREE.Vector3().crossVectors(along, up).normalize();
  knot.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(new THREE.Vector3().crossVectors(up, facing), up, facing));
  head.add(knot);
  const plain = mat(color, { rough: 0.88 });
  const lump = sphere(knot, 0.5, plain, 0, 0, 0, 14);
  lump.scale.set(0.115, 0.075, 0.095);
  for (const s of [-1, 1]) bandanaEnd(knot, plain, s * 0.03, 0.006, -0.004, [-0.3, 0, -s * 0.95]);
  // Перехват ткани посередине узла - чуть темнее
  const pinch = sphere(knot, 0.5, mat(shade(color, 0.82), { rough: 0.9 }), 0, 0.012, 0.004, 10);
  pinch.scale.set(0.05, 0.072, 0.09);
}

// Синяя бандана - платок: покрывает голову от линии волос на лбу до
// затылка, по бокам открывает уши; сзади завязан узлом, концы смотрят
// вниз в стороны. Платок - эллипсоид KERCHIEF.outer вокруг головы,
// kerchiefEdge - его край (полярный угол от макушки для азимута theta: 0 -
// лоб, ±π/2 - над ушами, π - затылок). Волосы под ним (выше края, с запасом)
// прижаты внутрь KERCHIEF.inner, а ниже края видны как есть
const KERCHIEF = { center: [0, 0.012, -0.012], outer: [0.458, 0.437, 0.448], inner: [0.444, 0.423, 0.434] };

function kerchiefEdge(theta) {
  const side = Math.abs(theta);
  return 0.95 + 0.3 * smoothStep(0.25, 1.45, side) + 0.55 * smoothStep(1.65, 2.7, side);
}

function kerchiefPoint(theta, polar, lift = 0) {
  const [cx, cy, cz] = KERCHIEF.center, [rx, ry, rz] = KERCHIEF.outer;
  return [cx + (rx + lift) * Math.sin(polar) * Math.sin(theta), cy + (ry + lift) * Math.cos(polar),
    cz + (rz + lift) * Math.sin(polar) * Math.cos(theta)];
}

function tuckUnderKerchief(p) {
  const [cx, cy, cz] = KERCHIEF.center, [rx, ry, rz] = KERCHIEF.inner;
  const x = (p.x - cx) / rx, y = (p.y - cy) / ry, z = (p.z - cz) / rz;
  const d = Math.hypot(x, y, z);
  if (d <= 1) return false;
  if (Math.acos(Math.max(-1, Math.min(1, y / d))) > kerchiefEdge(Math.atan2(x, z)) + 0.06) return false;
  p.set(cx + (x / d) * rx, cy + (y / d) * ry, cz + (z / d) * rz);
  return true;
}

function kerchief(head, item) {
  const color = item.color || '#1d2f5e', accent = item.accent || '#f2eee6';
  // Платок - тонкая замкнутая оболочка: снаружи по KERCHIEF.outer, изнутри
  // на 0.01 ниже. Рисунок ложится, как на платок, накинутый на голову: от
  // макушки во все стороны без растяжек
  const geometry = cached('kerchief', () => {
    const shell = surface('kerchief-shell', 72, 32, (u, v) => {
      const theta = Math.PI * (1 - 2 * u);
      const outside = v <= 0.5;
      return kerchiefPoint(theta, (outside ? v * 2 : (1 - v) * 2) * kerchiefEdge(theta), outside ? 0 : -0.01);
    }, true).clone();
    const position = shell.getAttribute('position'), uv = shell.getAttribute('uv');
    const [cx, cy, cz] = KERCHIEF.center, [rx, ry, rz] = KERCHIEF.outer;
    for (let i = 0; i < position.count; i++) {
      const x = (position.getX(i) - cx) / rx, y = (position.getY(i) - cy) / ry, z = (position.getZ(i) - cz) / rz;
      const polar = Math.acos(Math.max(-1, Math.min(1, y / Math.hypot(x, y, z)))), theta = Math.atan2(x, z);
      uv.setXY(i, 0.5 + (polar * Math.sin(theta)) / Math.PI, 0.5 + (polar * Math.cos(theta)) / Math.PI);
    }
    return shell;
  });
  place(head, geometry, bandanaCloth(color, accent, [4, 4]));
  // Подогнутый край
  const rim = [];
  for (let i = 0; i < 96; i++) {
    const theta = Math.PI * (1 - (2 * i) / 96);
    rim.push(kerchiefPoint(theta, kerchiefEdge(theta), -0.004));
  }
  const plain = mat(color, { rough: 0.88 });
  place(head, cached('kerchief-rim', () => tubeAlong(rim, () => 0.013, { closed: true, segments: 192, radial: 10 })), plain);
  // Узел на затылке: смотрит назад, концы - вниз и в стороны
  const polar = kerchiefEdge(Math.PI) - 0.2;
  const knot = new THREE.Group();
  knot.position.set(...kerchiefPoint(Math.PI, polar, 0.022));
  knot.rotation.set(Math.PI / 2 - polar, Math.PI, 0);
  head.add(knot);
  const lump = sphere(knot, 0.5, plain, 0, 0, 0, 14);
  lump.scale.set(0.11, 0.08, 0.075);
  for (const s of [-1, 1]) bandanaEnd(knot, plain, s * 0.03, -0.01, 0.0, [-0.25, 0, Math.PI + s * 0.62], { length: 0.17, curl: 0.1 });
}

// Шляпка с ушками: круглая тулья, широкие мягкие поля, к краю опущенные
// (CAT_HAT); на тулье - кошачьи ушки того же цвета, внутри темнее (accent)
function catHat(head, item) {
  const { y, crown, height, wide, thick, rim, droopFrom, droop } = CAT_HAT;
  const color = item.color || '#ad4363';
  const felt = mat(color, { rough: 0.8 });
  const fall = (r) => brimDrop([droopFrom, wide, droop], r);
  // Поля: кольцо с валиком по краю. Профиль обходит его так, чтобы лицевая
  // сторона была снаружи: низ - от оси наружу, валик - снизу через край
  // наверх, верх - обратно к оси
  place(head, cached('cat-hat-brim', () => {
    const pts = [];
    const r0 = crown - 0.05, rc = wide - rim, r1 = rc - rim * 0.35;
    const yc = y - fall(rc);
    for (let i = 0; i <= 16; i++) {
      const r = r0 + (r1 - r0) * (i / 16);
      pts.push(new THREE.Vector2(r, y - thick / 2 - fall(r)));
    }
    for (let i = 0; i <= 14; i++) {
      const a = -0.6 * Math.PI + (i / 14) * 1.2 * Math.PI;
      pts.push(new THREE.Vector2(rc + Math.cos(a) * rim, yc + Math.sin(a) * rim));
    }
    for (let i = 16; i >= 0; i--) {
      const r = r0 + (r1 - r0) * (i / 16);
      pts.push(new THREE.Vector2(r, y + thick / 2 - fall(r)));
    }
    pts.push(pts[0].clone());
    return new THREE.LatheGeometry(pts, 72);
  }), felt);
  // Тулья: купол, снизу закрыт
  place(head, cached('cat-hat-crown', () => {
    const pts = [new THREE.Vector2(0.001, y), new THREE.Vector2(crown, y)];
    for (let i = 1; i <= 16; i++) {
      const a = (i / 16) * (Math.PI / 2);
      pts.push(new THREE.Vector2(Math.max(0.001, crown * Math.cos(a) ** (2 / 2.2)), y + height * Math.sin(a) ** (2 / 2.2)));
    }
    return new THREE.LatheGeometry(pts, 48);
  }), felt);
  // Ушки на тулье - как кошачьи ушки, только из той же ткани, внутри темнее
  const inner = mat(item.accent || shade(color, 0.8), { rough: 0.85 });
  for (const s of [-1, 1]) {
    const ear = new THREE.Group();
    ear.position.set(s * 0.185, y + height * 0.74, 0.03);
    ear.rotation.set(-0.08, s * 0.22, s * -0.36);
    head.add(ear);
    const outer = cone(ear, 0.14, 0.28, felt, 0, 0.1, 0, 18);
    outer.scale.z = 0.5;
    const shadow = cone(ear, 0.088, 0.19, inner, 0, 0.078, 0.036, 18);
    shadow.scale.z = 0.3;
  }
}

// ------------------------------------------------------------------ крылья и хвост

// Крылья растут из спины между лопатками, разведены в стороны и чуть
// назад. Каждое крыло строится вправо (+x) - левое просто отражено.
// Крылья - в userData.wings: ими можно взмахивать
function buildWings(g, item) {
  const wings = [];
  for (const s of [-1, 1]) {
    const wing = new THREE.Group();
    wing.position.set(s * 0.09, 1.1, -0.17);
    wing.rotation.set(0.1, s * 0.36, s * 0.36);
    g.add(wing);
    const shape = new THREE.Group();
    const k = item.style === 'bat' ? 1.3 : 1;
    shape.scale.set(s * k, k, k);
    wing.add(shape);
    if (item.style === 'bat') batWing(shape, item);
    else angelWing(shape, item);
    wing.userData.side = s;
    wing.userData.rest = wing.rotation.y;
    wings.push(wing);
  }
  g.userData.wings = wings;
}

// Крыло ангела: верхний край - пушистая дуга, вниз веером свисают острые
// перья - чем дальше от спины, тем длиннее и сильнее развёрнуты наружу.
// Сверху их прикрывает слой мелких пёрышек
function angelWing(w, item) {
  const white = mat(item.color, { rough: 0.92 });
  const soft = mat(item.accent || shade(item.color, 0.88), { rough: 0.95 });
  const edge = (u) => [0.03 + u * 0.76, 0.06 + Math.sin(u * Math.PI * 0.82) * 0.25 - u * u * 0.06];
  const count = 10;
  for (let i = count - 1; i >= 0; i--) {
    const u = i / (count - 1);
    const [x, y] = edge(0.06 + u * 0.92);
    const length = 0.2 + u * 0.32;
    const fan = 0.04 + u * 0.62;    // насколько перо смотрит наружу
    const dx = Math.sin(fan) * length, dy = -Math.cos(fan) * length;
    const feather = flatStrand(w, `feather|${i}`, [[x, y, 0], [x + dx * 0.45 + 0.01, y + dy * 0.5, 0], [x + dx, y + dy, 0]],
      0.075, 0.008, i % 2 ? soft : white, [1, 1, 0.32], { segments: 10, radial: 10, ease: 0.7 });
    feather.position.z = -0.012 * i;
  }
  const covert = sphere(w, 0.5, white, 0.4, 0.17, 0.02, 16);
  covert.scale.set(0.82, 0.3, 0.08);
  covert.rotation.z = 0.12;
  for (let i = 0; i < 8; i++) {
    const u = i / 7;
    const [x, y] = edge(u * 0.88);
    const fluff = sphere(w, 0.5, white, x, y - 0.03, 0.03, 12);
    fluff.scale.set(0.16 - u * 0.05, 0.13 - u * 0.03, 0.08);
  }
}

// Крыло летучей мыши: тонкие кости - от плеча к сгибу и от сгиба
// пальцы, между ними перепонка с фестонами по нижнему краю. Перепонка
// темнеет к костям и светлеет к краю (color - цвет края, accent - костей)
function batWing(w, item) {
  const bone = mat(item.accent || '#2b2142', { rough: 0.5 });
  const wrist = [0.29, 0.2];
  const tips = [[0.66, 0.12], [0.58, -0.17], [0.38, -0.3], [0.15, -0.25]];
  limb(w, [0, 0], wrist, 0.026, bone);
  for (const tip of tips) limb(w, wrist, tip, 0.015, bone);
  const claw = cone(w, 0.025, 0.07, bone, wrist[0] - 0.01, wrist[1] + 0.05, 0, 8);
  claw.rotation.z = 0.5;
  sphere(w, 0.03, bone, ...wrist, 0, 8);
  const geometry = cached(`bat-wing|${item.color}|${item.accent}`, () => {
    const shape = new THREE.Shape();
    shape.moveTo(0, 0.03);
    shape.lineTo(...wrist);
    shape.lineTo(...tips[0]);
    for (let i = 1; i < tips.length; i++) {
      const [ax, ay] = tips[i - 1], [bx, by] = tips[i];
      // Фестон: край между пальцами провисает к сгибу крыла
      const mx = (ax + bx) / 2, my = (ay + by) / 2;
      shape.quadraticCurveTo(mx + (wrist[0] - mx) * 0.38, my + (wrist[1] - my) * 0.38, bx, by);
    }
    shape.quadraticCurveTo(0.1, -0.12, 0.01, -0.08);
    shape.closePath();
    const made = new THREE.ShapeGeometry(shape, 14);
    const dark = new THREE.Color(item.accent || '#2b2142').lerp(new THREE.Color(item.color), 0.35);
    const light = new THREE.Color(item.color);
    const position = made.getAttribute('position');
    const colors = [];
    for (let i = 0; i < position.count; i++) {
      const x = position.getX(i), y = position.getY(i);
      const t = Math.min(1, Math.max(0, (0.22 - y) / 0.5 + x * 0.25));
      const c = dark.clone().lerp(light, t * t * (3 - 2 * t));
      colors.push(c.r, c.g, c.b);
    }
    made.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    return made;
  });
  place(w, geometry, vertexMat(0.62, true));
}

// Кошачий хвост: от поясницы изгибается вбок и кончиком вверх. flip - в
// другую сторону. Хвост - в userData.tail, он вращается вокруг основания
function buildTail(g, item) {
  const s = item.flip ? -1 : 1;
  const tail = new THREE.Group();
  tail.position.set(0, 0.74, -0.15);
  g.add(tail);
  const points = [[0, 0, 0], [s * 0.1, -0.12, -0.13], [s * 0.3, -0.17, -0.2], [s * 0.5, -0.06, -0.16], [s * 0.6, 0.15, -0.07], [s * 0.58, 0.33, 0.0]];
  const fur = mat(item.color, { rough: 0.92 });
  strand(tail, `tail|${s}`, points, 0.062, 0.054, fur, { segments: 32 });
  sphere(tail, 0.054, fur, ...points[points.length - 1], 12);
  tail.userData.side = s;
  g.userData.tail = tail;
}

// ------------------------------------------------------------------ обувь: инструменты
//
// Обувь лепится, как гладкие причёски (sculpt): форму задаёт поле. У каждой
// ноги своя группа: начало координат - на полу под серединой стопы, y -
// вверх, z - к носку; левая нога - зеркальная копия правой.
// Основа - колодка (lastField): контур стопы на полу, поднятый до высоты,
// которая меняется от пятки к носку, со скруглённым верхом. Подошва - не
// плита под ботинком, а слой ровно по контуру колодки, шире неё только на
// кант (soleField). Носок, ремешок, отворот - та же форма, раздутая на
// толщину детали и обрезанная по своему месту (layer): шов выходит чётким.
// Нога входит в отверстие чуть шире неё (legHole). Носки и голенища
// обходят то, что надето на ногу (legFit): голую ногу - впритык, штанину,
// заправленную в сапог, - с запасом

// Стопы - под ногами, на ±FOOT_X
const FOOT_X = 0.115;
// Голая нога в координатах стопы (bareLegs): середина, полуширина,
// полуглубина, скругление. Низ ноги - на высоте 0.12
const LEG = { x: -0.0025, z: 0, hx: 0.0725, hz: 0.081, r: 0.05 };

// Плавная кривая через точки [[t, значение], ...] (t по возрастанию): без
// горбов между точками. За крайними точками - как в них
function smoothCurve(points) {
  const t = points.map((p) => p[0]), v = points.map((p) => p[1]), n = points.length;
  const h = [], s = [];
  for (let i = 0; i < n - 1; i++) {
    h.push(t[i + 1] - t[i]);
    s.push((v[i + 1] - v[i]) / h[i]);
  }
  const m = [s[0]];
  for (let i = 1; i < n - 1; i++) {
    const a = 2 * h[i] + h[i - 1], b = h[i] + 2 * h[i - 1];
    m.push(s[i - 1] * s[i] <= 0 ? 0 : (a + b) / (a / s[i - 1] + b / s[i]));
  }
  m.push(s[n - 2]);
  return (x) => {
    if (x <= t[0]) return v[0];
    if (x >= t[n - 1]) return v[n - 1];
    let i = 0;
    while (x > t[i + 1]) i++;
    const u = (x - t[i]) / h[i], u2 = u * u, u3 = u2 * u;
    return (2 * u3 - 3 * u2 + 1) * v[i] + (u3 - 2 * u2 + u) * h[i] * m[i] + (3 * u2 - 2 * u3) * v[i + 1] + (u3 - u2) * h[i] * m[i + 1];
  };
}

// Контур стопы на полу: от круга пятки [z, радиус] к кругу носка, по
// касательным. Расстояние до контура, внутри - с минусом
function footprint(x, z, [z0, r0], [z1, r1]) {
  const px = Math.abs(x), pz = z - z0, h = z1 - z0;
  const b = (r0 - r1) / h, a = Math.sqrt(1 - b * b);
  const k = a * pz - b * px;
  if (k < 0) return Math.hypot(px, pz) - r0;
  if (k > a * h) return Math.hypot(px, pz - h) - r1;
  return a * px + b * pz - r0;
}

// Скруглённый прямоугольник (сечение ноги, голенища): расстояние до края
function roundRect(x, z, hx, hz, r) {
  const qx = Math.abs(x) - hx + r, qz = Math.abs(z) - hz + r;
  return Math.min(Math.max(qx, qz), 0) + Math.hypot(Math.max(qx, 0), Math.max(qz, 0)) - r;
}

// Брусок по сечению: d2 - расстояние в плане, от y0 до y1, рёбра скруглены
function extrude(d2, y, y0, y1, round) {
  const qx = d2 + round, qy = Math.abs(y - (y0 + y1) / 2) - (y1 - y0) / 2 + round;
  return Math.min(Math.max(qx, qy), 0) + Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) - round;
}

// Насколько подошва поднята над полом в точке z: spring - носок чуть над
// полом, heel - каблук (пятка выше носка; подъём - от arch[0] к arch[1])
const liftOf = ({ spring = 0, heel = 0, arch = [0.05, -0.06] } = {}) =>
  (z) => spring * smoothStep(0.06, 0.2, z) ** 2 + heel * smoothStep(arch[0], arch[1], z);

// Колодка - обувь без подошвы: контур стопы (heel, toe), поднятый до высоты
// top - кривой по z [[z, высота], ...]. Поперёк верх выпуклый (crown -
// насколько ниже по краям), рёбра скруглены (round). Снизу кончается на
// base - уходит в подошву. lift - подъём носка и каблук
function lastField({ heel = [-0.03, 0.089], toe = [0.1, 0.091], top, crown = 0.02, round = 0.045, base = 0.012, lift = null }) {
  const height = smoothCurve(top);
  return (x, y, z) => {
    const yy = lift ? y - lift(z) : y;
    const slope = (height(z + 0.004) - height(z - 0.004)) / 0.008;
    const across = (2 * crown * x) / 0.0081;
    const roof = (yy - height(z) + (crown * x * x) / 0.0081) / Math.sqrt(1 + slope * slope + across * across);
    return smax(smax(footprint(x, z, heel, toe), roof, round), base - yy, 0.008);
  };
}

// Подошва по контуру колодки last: толщина thick (число или функция от z),
// rim - насколько шире колодки. Рёбра скруглены
function soleField(last, { thick = 0.03, rim = 0.005, round = 0.008, lift = null } = {}) {
  const at = typeof thick === 'function' ? thick : () => thick;
  return (x, y, z) => {
    const up = lift ? lift(z) : 0, t = at(z);
    return extrude(last(x, up + t + 0.006, z) - rim, y, up, up + t, round);
  };
}

// Каблук: под пяткой, от пола до подошвы; спереди кончается на front
function heelField(last, { thick = 0.03, rim = 0.005, lift, front = -0.045, round = 0.005 }) {
  return (x, y, z) => {
    const up = lift(z);
    return extrude(Math.max(last(x, up + thick + 0.006, z) - rim, z - front), y, 0, up + thick / 2, round);
  };
}

// Отверстие для ноги: нога leg с зазором gap, от высоты from вверх
const legHole = (leg = LEG, gap = 0.006, from = 0.09) =>
  (x, y, z) => Math.max(roundRect(x - leg.x, z - leg.z, leg.hx + gap, leg.hz + gap, leg.r + gap), from - y);

// Стенки отверстия hole ниже высоты below: их закрывает нога (или штанина) -
// изнутри голенища видно только край
const deepIn = (hole, below) => (x, y, z) => y < below && hole(x, y, z) < 0.004;

// Голенище: трубка вокруг ноги leg толщиной wall до высоты top (там
// скруглено). flare - насколько оно шире у верха, чем у стопы
const shaftField = (leg, { top, wall = 0.016, flare = 0, round = 0.02, base = 0.012 }) => (x, y, z) => {
  const grow = wall + (flare * Math.max(0, y)) / top;
  const d2 = roundRect(x - leg.x, z - leg.z, leg.hx + grow, leg.hz + grow, leg.r + grow);
  return smax(smax(d2, y - top, round), base - y, 0.008);
};

// Деталь поверх формы: form, раздутая на thick, там, где region < 0.
// Внутри формы её не видно - там её сетка и не строится (base, см. hiddenIn)
const layer = (form, thick, region, k = 0.003) => {
  const field = (x, y, z) => smax(form(x, y, z) - thick, region(x, y, z), k);
  field.base = form;
  return field;
};

// Какие точки сетки детали спрятаны внутри формы, на которой она лежит
const hiddenIn = (field) => (field.base ? (x, y, z) => field.base(x, y, z) < -0.002 : null);

// Голая стопа: пятка, подъём к лодыжке, пальцы (toes). Над пяткой - лодыжка
// чуть уже ноги: нога садится на неё без щели. base - на чём стоит
// (стелька), lift - подъём пятки на каблуке
function footField({ toes = true, base = 0, lift = null, ankle = LEG } = {}) {
  const up = (z) => base + (lift ? lift(z) : 0);
  const sole = lastField({
    heel: [-0.03, 0.082], toe: toes ? [0.072, 0.078] : [0.088, 0.082], crown: 0.02, round: 0.04, base: -0.001, lift: up,
    top: [[-0.12, 0.1], [-0.04, 0.105], [0.04, 0.085], [0.1, 0.055], [0.2, 0.04]],
  });
  const shin = (x, y, z) => smax(smax(roundRect(x - ankle.x, z - ankle.z, ankle.hx - 0.003, ankle.hz - 0.003, ankle.r), up(z) + 0.03 - y, 0.03), y - 0.24, 0.01);
  const fingers = !toes ? [] : [[-0.046, 0.152, 0.027], [-0.014, 0.156, 0.02], [0.012, 0.15, 0.018], [0.034, 0.139, 0.016], [0.053, 0.125, 0.0145]]
    .map(([x, z, r]) => [r, blob(x, 0, z, r, r * 0.8, r * 1.25)]);
  return (x, y, z) => {
    const yy = y - up(z);
    let d = melt(sole(x, y, z), shin(x, y, z), 0.045);
    for (const [r, toe] of fingers) d = melt(d, toe(x, yy - r * 0.8, z), 0.0045);
    return smax(d, base - y, 0.004);
  };
}

// Материал с цветом из вершин формы: обувь, раскрашенная по месту
function paintMat(rough = 0.7, metal = 0.02, side = THREE.FrontSide) {
  const key = `paint|${rough}|${metal}|${side}`;
  if (!materials.has(key)) materials.set(key, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: rough, metalness: metal, side }));
  return materials.get(key);
}

// Цвет каждой вершины: paint(x, y, z, nx, ny, nz) → THREE.Color
function paintVertices(geometry, paint) {
  const position = geometry.getAttribute('position'), normal = geometry.getAttribute('normal');
  const colors = new Float32Array(position.count * 3);
  for (let i = 0; i < position.count; i++) {
    const c = paint(position.getX(i), position.getY(i), position.getZ(i), normal.getX(i), normal.getY(i), normal.getZ(i));
    colors[i * 3] = c.r;
    colors[i * 3 + 1] = c.g;
    colors[i * 3 + 2] = c.b;
  }
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  return geometry;
}

// Ворс: у каждой точки свой оттенок, чуть светлее или темнее (0..1)
const grain = (x, y, z) => {
  const s = Math.sin(x * 1271.3 + y * 3117.7 + z * 2241.9) * 43758.5453;
  return s - Math.floor(s);
};

// Снаружи - один цвет, внутри у ноги (у отверстия hole) - другой. fluff -
// насколько разнится ворс
function liningPaint(hole, outside, inside, fluff = 0) {
  const a = new THREE.Color(outside), b = new THREE.Color(inside), c = new THREE.Color();
  return (x, y, z) => {
    c.copy(a).lerp(b, smoothStep(0.012, 0.002, hole(x, y, z)));
    if (fluff) c.multiplyScalar(1 + (grain(x, y, z) - 0.5) * fluff);
    return c;
  };
}

// Где лепить обувь: стопа и голенище до высоты top вокруг ноги leg
function footBounds(top = 0.2, leg = LEG, { front = 0.27, wall = 0.03 } = {}) {
  const x = Math.max(0.13, Math.abs(leg.x) + leg.hx + wall + 0.025);
  return [-x, -0.0131, Math.min(-0.17, leg.z - leg.hz - wall - 0.025), x, top + 0.0237, front];
}

// Сетка обуви: лепится один раз и запоминается по ключу. hidden(x, y, z) -
// точка спрятана (внутри голенища под ногой): там граней не нужно
function footMesh(foot, key, field, material, { bounds = footBounds(), cell = 0.0065, paint = null, hidden = null } = {}) {
  const geometry = cached(`foot|${key}`, () => {
    const made = sculpt(field, bounds, cell, hidden || hiddenIn(field));
    return paint ? paintVertices(made, paint) : made;
  });
  return place(foot, geometry, material);
}

// Подошва (и каблук): помечена userData.sole - тесты проверяют, что она не
// шире самой обуви больше чем на кант (без «платформы»)
function soleMesh(foot, key, field, material, options) {
  const mesh = footMesh(foot, key, field, material, options);
  mesh.userData.sole = true;
  return mesh;
}

// Точка поверхности формы: от from по направлению dir до входа внутрь,
// точнее - делением пополам. Не нашлось - null
function probe(field, from, dir, far = 0.5, step = 0.0025) {
  const at = (t) => [from[0] + dir[0] * t, from[1] + dir[1] * t, from[2] + dir[2] * t];
  for (let t = step; t <= far; t += step) {
    if (field(...at(t)) >= 0) continue;
    let a = t - step, b = t;
    for (let i = 0; i < 18; i++) {
      const mid = (a + b) / 2;
      if (field(...at(mid)) < 0) b = mid;
      else a = mid;
    }
    return at(b);
  }
  return null;
}

// Наружу от поверхности: куда поле растёт быстрее всего
function normalAt(field, [x, y, z], e = 0.0015) {
  const n = [field(x + e, y, z) - field(x - e, y, z), field(x, y + e, z) - field(x, y - e, z), field(x, y, z + e) - field(x, y, z - e)];
  const length = Math.hypot(...n) || 1;
  return n.map((v) => v / length);
}

// Точка над поверхностью формы на высоте lift (probe и нормаль)
function onSurface(field, from, dir, lift = 0) {
  const p = probe(field, from, dir);
  if (!p) return null;
  const n = normalAt(field, p);
  return p.map((v, i) => v + n[i] * lift);
}

// Контур формы на высоте height(z): точки по кругу над поверхностью на
// lift - лучи снаружи к точке (0, center) на полу. Кант, строчка, полоска
function ringAt(field, height, { count = 64, lift = 0, center = 0.035, angles = null } = {}) {
  const out = [];
  for (const a of angles || [...Array(count).keys()].map((i) => (i / count) * Math.PI * 2)) {
    const dir = [-Math.sin(a), 0, -Math.cos(a)];
    const from = (y) => [Math.sin(a) * 0.35, y, center + Math.cos(a) * 0.35];
    let p = probe(field, from(height(center)), dir, 0.45, 0.003);
    if (p) p = probe(field, from(height(p[2])), dir, 0.45, 0.003);
    if (!p) continue;
    const n = normalAt(field, p);
    out.push(p.map((v, i) => v + n[i] * lift));
  }
  return out;
}

// Шнурки поперёк подъёма: на каждой z из zs - перемычка по верху формы
function laceBars(field, zs, half, lift = 0.004) {
  return zs.map((z) => [-1, -0.5, 0, 0.5, 1].map((t) => onSurface(field, [t * half, 0.6, z], [0, -1, 0], lift)).filter(Boolean));
}

// Люверсы шнуровки спереди: по паре (x = ±spread) на каждой высоте из ys
function eyelets(field, ys, spread, lift = 0.003) {
  return ys.map((y) => [-1, 1].map((s) => onSurface(field, [s * spread, y, 0.45], [0, 0, -1], lift)));
}

// Шнуровка крест-накрест по люверсам rows: от каждого к соседнему ряду
// выше, внизу - поперечная перемычка. Концы чуть над кожей (lift), чтобы
// шнурок не уходил внутрь выпуклого носка
function crossLaces(foot, key, field, rows, radius, material) {
  const out = (p, k = 1) => {
    const n = normalAt(field, p);
    return p.map((v, i) => v + n[i] * radius * k);
  };
  const pairs = [[rows[0][0], rows[0][1]]];
  for (let i = 0; i + 1 < rows.length; i++) pairs.push([rows[i][0], rows[i + 1][1]], [rows[i][1], rows[i + 1][0]]);
  for (const [a, b] of pairs) {
    if (a && b) stick(foot, out(a), out(b), radius, material, 6);
  }
}

// Части низа в координатах тела: each(box, mesh, matrix) для каждой.
// Гладкие штаны (userData.legs) - одна форма на обе ноги: за неё - коробка
// её точек на правой ноге между высотами y0 и y1 (если там есть точки)
function eachLegPart(lower, y0, y1, each) {
  const body = lower.parent;
  body.updateMatrixWorld(true);
  const back = body.matrixWorld.clone().invert();
  const one = new THREE.Box3(), matrix = new THREE.Matrix4(), point = new THREE.Vector3();
  lower.traverse((mesh) => {
    if (!mesh.isMesh) return;
    matrix.multiplyMatrices(back, mesh.matrixWorld);
    if (mesh.userData.legs) {
      const position = mesh.geometry.getAttribute('position');
      one.makeEmpty();
      for (let i = 0; i < position.count; i++) {
        point.fromBufferAttribute(position, i).applyMatrix4(matrix);
        if (point.x > 0.01 && point.y >= y0 && point.y <= y1) one.expandByPoint(point);
      }
      if (!one.isEmpty()) each(one);
      return;
    }
    if (!mesh.geometry.boundingBox) mesh.geometry.computeBoundingBox();
    one.copy(mesh.geometry.boundingBox).applyMatrix4(matrix);
    // Юбка - вокруг обеих ног: её не считаем
    if (one.min.x >= 0.005) each(one);
  });
}

// Что надето на ногу между высотами from и to (в координатах стопы): что
// обходят носки и голенища. Коробка вокруг частей низа на правой ноге;
// нет ничего - голая нога
function legFit(lower, from, to) {
  if (!lower || !lower.parent) return LEG;
  const all = new THREE.Box3();
  eachLegPart(lower, from + SOLE, to + SOLE, (one) => {
    if (one.max.y >= from + SOLE && one.min.y <= to + SOLE) all.union(one);
  });
  if (all.isEmpty()) return LEG;
  const q = (v) => Math.round(v / 0.0025) * 0.0025;
  const hx = q((all.max.x - all.min.x) / 2), hz = q((all.max.z - all.min.z) / 2);
  return { x: q((all.max.x + all.min.x) / 2 - FOOT_X), z: q((all.max.z + all.min.z) / 2), hx, hz, r: Math.min(0.05, hx, hz) };
}

// Где мерить ногу под носок: у самой стопы (в координатах стопы) - там
// только нога, чулок или гольф, а не штанина над ними
const ANKLE = [0.11, 0.17];

const legKey = (leg) => [leg.x, leg.z, leg.hx, leg.hz, leg.r].map((v) => v.toFixed(4)).join('/');

// Край шорт на правой ноге (высота в координатах тела) или null: самая
// нижняя часть низа, которая начинается выше щиколотки (голые ноги,
// чулки, гольфы начинаются у самой стопы)
function hemOf(lower) {
  if (!lower || !lower.parent) return null;
  let hem = null;
  eachLegPart(lower, -1, 9, (one) => {
    if (one.min.y >= 0.33) hem = hem === null ? one.min.y : Math.min(hem, one.min.y);
  });
  return hem;
}

// Голенище высокой обуви style: до какой высоты (в координатах стопы) и что
// обходит. Заправленные штаны (их низ - в голенище) - с запасом; иначе
// голенище облегает ногу и кончается под краем шорт
function shaftOf(style, { bottom, fit, hem }) {
  const top = SHAFT[style] - SOLE;
  if (tucked(bottom)) return { top, leg: fit(top - 0.045, top) };
  const edge = hem();
  return { top: edge === null ? top : Math.min(top, Math.round((edge - SOLE - 0.006) * 400) / 400), leg: fit(0.12, 0.3) };
}

// Рубчик носков и гольф: продольные полоски, по ним - петельки. Рисунок
// повторяется (repeat) - для трубки вокруг ноги
function ribCloth(color, repeat) {
  return fabric(`rib|${color}`, 64, 64, (ctx, w, h) => {
    ctx.fillStyle = color;
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = hex(color, 0.86);
    for (let x = 0; x < w; x += 8) ctx.fillRect(x, 0, 3, h);
    ctx.strokeStyle = hex(color, 1.08);
    ctx.lineWidth = 1.4;
    for (let x = 4; x < w; x += 8) {
      for (let y = 0; y < h; y += 6) {
        ctx.beginPath(); ctx.moveTo(x - 2, y); ctx.lineTo(x, y + 3); ctx.lineTo(x + 2, y); ctx.stroke();
      }
    }
  }, { repeat, rough: 0.97, side: THREE.FrontSide });
}

// Носок или гольф: трубка в рубчик вокруг ноги leg от from до to (в
// координатах стопы); cuff - отворот сверху, его высота
function sock(foot, leg, from, to, color, { cuff = 0, gap = 0.006 } = {}) {
  const tube = (key, y0, y1, grow, repeat) => {
    const a = leg.hx + gap + grow, b = leg.hz + gap + grow;
    const geometry = shell(`sock|${key}|${a.toFixed(4)}|${b.toFixed(4)}|${y0}|${y1}`,
      (u, v) => [u * Math.PI * 2, mix(y1, y0, v), a, b], { nu: 48, nv: 4, n: 3 });
    place(foot, geometry, ribCloth(color, repeat)).position.set(leg.x, 0, leg.z);
    return [a, b];
  };
  const [a, b] = tube('body', from, to - cuff, 0, [7, Math.max(1, (to - from) * 12)]);
  if (cuff) tube('cuff', to - cuff, to, 0.004, [7, 1]);
  // Край - валик, чтобы не видно было, что трубка тонкая
  const rim = [...Array(48).keys()].map((i) => {
    const [x, z] = girth((i / 48) * Math.PI * 2, a + (cuff ? 0.004 : 0), b + (cuff ? 0.004 : 0), 3);
    return [x + leg.x, to, z + leg.z];
  });
  piping(foot, `sock-rim|${legKey(leg)}|${to}|${cuff}`, rim, 0.0045, mat(hex(color, 0.97), { rough: 0.95 }), true);
}

// ------------------------------------------------------------------ обувь: фасоны
//
// Каждый фасон строит одну ногу: g - группа стопы (координаты - от пола под
// серединой стопы), item - вещь, skin - цвет кожи; fit(from, to) - что
// надето на ногу на этих высотах (legFit), hem() - край шорт (hemOf),
// bottom - что надето ниже пояса

// Цвет резины кед и кроссовок
const RUBBER = '#f6f3ec';

const SHOES = {
  // Кеды: парусиновый верх, белая резиновая подошва с цветной полоской,
  // резиновый носок, белые шнурки, у пятки - цветная нашивка
  sneakers(g, item) {
    const kit = cached('kit|sneakers', () => {
      const lift = liftOf({ spring: 0.012 });
      const last = lastField({ top: [[-0.13, 0.146], [-0.05, 0.15], [0.05, 0.165], [0.1, 0.148], [0.14, 0.108], [0.2, 0.082]], crown: 0.02, round: 0.05, lift });
      const hole = legHole();
      const upper = (x, y, z) => carve(last(x, y, z), hole(x, y, z), 0.012);
      const sole = soleField(last, { thick: 0.034, rim: 0.0055, lift });
      return {
        hole, upper, sole,
        cap: layer(upper, 0.0035, (x, y, z) => 0.122 + 0.45 * (y - lift(z) - 0.034) - z),
        stripe: ringAt(sole, (z) => 0.02 + lift(z), { lift: 0.001 }),
        laces: laceBars(upper, [0.096, 0.111, 0.126], 0.04),
        tab: onSurface(upper, [0, 0.07, -0.4], [0, 0, 1], 0.002),
      };
    });
    const accent = item.trim || item.accent || '#e5484d';
    footMesh(g, `sneakers|${item.color}`, kit.upper, paintMat(0.9), { paint: liningPaint(kit.hole, item.color, hex(item.color, 0.66)) });
    soleMesh(g, 'sneakers-sole', kit.sole, mat(RUBBER, { rough: 0.75 }));
    footMesh(g, 'sneakers-cap', kit.cap, mat(RUBBER, { rough: 0.6 }));
    piping(g, 'sneakers-stripe', kit.stripe, 0.0042, mat(accent, { rough: 0.6 }), true);
    kit.laces.forEach((bar, i) => piping(g, `sneakers-lace|${i}`, bar, 0.0058, mat('#faf8f2', { rough: 0.85 })));
    if (kit.tab) box(g, 0.036, 0.034, 0.01, mat(accent, { rough: 0.6 }), kit.tab[0], kit.tab[1], kit.tab[2], 0.004);
  },

  // Пионерские ботинки: кожаные дерби на шнурках - задник и бока нашиты
  // поверх союзки, тонкая подошва с каблучком. Над ними - белые гольфы до
  // колен (цвет гольф - accent); под длинными штанами их не видно
  pioneer(g, item, skin, { bottom, fit }) {
    const kit = cached('kit|pioneer', () => {
      const lift = liftOf({ spring: 0.01, heel: 0.012 });
      const last = lastField({ heel: [-0.03, 0.088], toe: [0.1, 0.086], top: [[-0.13, 0.138], [-0.05, 0.142], [0.05, 0.158], [0.1, 0.142], [0.145, 0.1], [0.2, 0.076]], crown: 0.022, round: 0.05, lift });
      const hole = legHole(LEG, 0.0075);
      const upper = (x, y, z) => carve(last(x, y, z), hole(x, y, z), 0.01);
      const quarters = layer(upper, 0.0028, (x, y, z) => z - (0.128 - 0.55 * Math.max(0, 0.15 - (y - lift(z)))));
      return {
        hole, upper, quarters,
        sole: soleField(last, { thick: 0.02, rim: 0.0055, lift }),
        heel: heelField(last, { thick: 0.02, rim: 0.0055, lift }),
        laces: laceBars(quarters, [0.099, 0.112, 0.125], 0.03, 0.002),
      };
    });
    const leather = item.color || '#3a2a22';
    footMesh(g, `pioneer|${leather}`, kit.upper, paintMat(0.36, 0.06), { paint: liningPaint(kit.hole, leather, hex(leather, 0.55)) });
    footMesh(g, `pioneer-quarters|${leather}`, kit.quarters, mat(hex(leather, 0.9), { rough: 0.36, metal: 0.06 }));
    const sole = mat(hex(leather, 0.45), { rough: 0.7 });
    soleMesh(g, 'pioneer-sole', kit.sole, sole);
    soleMesh(g, 'pioneer-heel', kit.heel, sole);
    kit.laces.forEach((bar, i) => piping(g, `pioneer-lace|${i}`, bar, 0.0042, mat('#271b15', { rough: 0.6 })));
    if (!longPants(bottom)) sock(g, fit(...ANKLE), 0.07, 0.325, item.accent || '#f6f6f2', { cuff: 0.04, gap: 0.0045 });
  },

  // Ботинки: кожаные, на шнуровке крест-накрест по люверсам, с мягким
  // валиком по краю, петелькой сзади и толстой подошвой с каблуком, по
  // ранту - строчка
  boots(g, item, skin, opts) {
    const { top, leg } = shaftOf('boots', opts);
    const key = `${legKey(leg)}|${top}`;
    const kit = cached(`kit|boots|${key}`, () => {
      const lift = liftOf({ spring: 0.008, heel: 0.016 });
      const last = lastField({ heel: [-0.03, 0.09], toe: [0.1, 0.093], top: [[-0.13, 0.17], [0.05, 0.172], [0.1, 0.152], [0.145, 0.108], [0.2, 0.086]], crown: 0.024, round: 0.05, lift });
      const shaft = shaftField(leg, { top, wall: 0.016, round: 0.028 });
      const hole = legHole(leg, 0.006);
      const body = (x, y, z) => carve(melt(last(x, y, z), shaft(x, y, z), 0.05), hole(x, y, z), 0.01);
      const sole = soleField(last, { thick: 0.026, rim: 0.0065, lift });
      return {
        hole, body, sole,
        heel: heelField(last, { thick: 0.026, rim: 0.0065, lift }),
        collar: layer(body, 0.005, (x, y, z) => top - 0.03 - y, 0.006),
        welt: ringAt(sole, (z) => 0.024 + lift(z), { lift: 0.0006 }),
        rows: eyelets(body, [0.125, 0.16, 0.195, 0.23], 0.027),
        loop: onSurface(body, [0, top - 0.02, -0.45], [0, 0, 1]),
      };
    });
    const leather = item.color || '#6e4a33';
    footMesh(g, `boots|${key}|${leather}`, kit.body, paintMat(0.5, 0.04),
      { paint: liningPaint(kit.hole, leather, hex(leather, 0.5)), bounds: footBounds(top, leg), hidden: deepIn(kit.hole, top - 0.05) });
    footMesh(g, `boots-collar|${key}`, kit.collar, mat(hex(leather, 0.82), { rough: 0.7 }), { bounds: footBounds(top, leg) });
    const sole = mat(hex(leather, 0.42), { rough: 0.75 });
    soleMesh(g, 'boots-sole', kit.sole, sole);
    soleMesh(g, 'boots-heel', kit.heel, sole);
    piping(g, 'boots-welt', kit.welt, 0.0026, mat(hex(leather, 1.45), { rough: 0.8 }), true);
    bootLaces(g, `boots|${key}`, kit.body, kit.rows, '#d6b07a');
    if (kit.loop) pullLoop(g, kit.loop, mat(hex(leather, 0.82), { rough: 0.7 }));
  },

  // Высокие сапоги до колена: узкие, на небольшом каблуке, по верху -
  // кант, с внутренней стороны - молния
  knee_boots(g, item, skin, opts) {
    const { top, leg } = shaftOf('knee_boots', opts);
    const key = `${legKey(leg)}|${top}`;
    const kit = cached(`kit|knee|${key}`, () => {
      const lift = liftOf({ spring: 0.006, heel: 0.03, arch: [0.06, -0.05] });
      const last = lastField({ heel: [-0.03, 0.086], toe: [0.1, 0.084], top: [[-0.13, 0.17], [0.04, 0.17], [0.1, 0.142], [0.15, 0.102], [0.2, 0.08]], crown: 0.024, round: 0.048, lift });
      const shaft = shaftField(leg, { top, wall: 0.011, flare: 0.016, round: 0.018 });
      const hole = legHole(leg, 0.006);
      const body = (x, y, z) => carve(melt(last(x, y, z), shaft(x, y, z), 0.06), hole(x, y, z), 0.008);
      return {
        hole, body,
        sole: soleField(last, { thick: 0.018, rim: 0.004, lift }),
        heel: heelField(last, { thick: 0.018, rim: 0.004, lift, front: -0.05 }),
        band: layer(body, 0.0035, (x, y, z) => top - 0.035 - y, 0.004),
        zip: [...Array(12).keys()].map((i) => onSurface(body, [-0.45, mix(0.1, top - 0.05, i / 11), leg.z], [1, 0, 0], 0.001)).filter(Boolean),
      };
    });
    const leather = item.color || '#6b4430';
    const bounds = footBounds(top, leg);
    footMesh(g, `knee|${key}|${leather}`, kit.body, paintMat(0.42, 0.06), { paint: liningPaint(kit.hole, leather, hex(leather, 0.5)), bounds, hidden: deepIn(kit.hole, top - 0.05) });
    footMesh(g, `knee-band|${key}`, kit.band, mat(hex(leather, 0.78), { rough: 0.42, metal: 0.06 }), { bounds });
    const dark = mat(hex(leather, 0.45), { rough: 0.7 });
    soleMesh(g, 'knee-sole', kit.sole, dark);
    soleMesh(g, 'knee-heel', kit.heel, dark);
    if (kit.zip.length > 1) {
      const metal = mat('#b9b6ae', { metal: 0.6, rough: 0.3 });
      piping(g, `knee-zip|${key}`, kit.zip, 0.0032, metal);
      const end = kit.zip[kit.zip.length - 1];
      box(g, 0.006, 0.026, 0.012, metal, end[0] - 0.003, end[1] - 0.012, end[2], 0.002);
    }
  },

  // Берцы: высокие, чёрные, на толстой рифлёной подошве, с носком-накладкой,
  // мягким валиком по краю и шнуровкой крест-накрест через металлические
  // люверсы
  combat(g, item, skin, opts) {
    const { top, leg } = shaftOf('combat', opts);
    const key = `${legKey(leg)}|${top}`;
    const kit = cached(`kit|combat|${key}`, () => {
      const lift = liftOf({ spring: 0.012, heel: 0.008 });
      const last = lastField({ heel: [-0.03, 0.092], toe: [0.1, 0.096], top: [[-0.13, 0.18], [0.04, 0.182], [0.1, 0.162], [0.148, 0.116], [0.2, 0.092]], crown: 0.026, round: 0.052, lift });
      const shaft = shaftField(leg, { top, wall: 0.017, round: 0.028 });
      const hole = legHole(leg, 0.006);
      const body = (x, y, z) => carve(melt(last(x, y, z), shaft(x, y, z), 0.05), hole(x, y, z), 0.01);
      const sole = soleField(last, { thick: 0.04, rim: 0.0075, lift, round: 0.01 });
      return {
        hole, body, sole,
        cap: layer(body, 0.0032, (x, y, z) => 0.128 + 0.35 * (y - lift(z) - 0.04) - z),
        collar: layer(body, 0.006, (x, y, z) => top - 0.032 - y, 0.006),
        grooves: [0.013, 0.026].map((h) => ringAt(sole, (z) => h + lift(z), { lift: -0.0012 })),
        rows: eyelets(body, [0.13, 0.168, 0.206, 0.244, 0.282, 0.32], 0.029),
      };
    });
    const leather = item.color || '#25232a';
    const bounds = footBounds(top, leg);
    footMesh(g, `combat|${key}|${leather}`, kit.body, paintMat(0.52, 0.04), { paint: liningPaint(kit.hole, leather, hex(leather, 0.6)), bounds, hidden: deepIn(kit.hole, top - 0.05) });
    footMesh(g, `combat-collar|${key}`, kit.collar, mat(hex(leather, 1.08), { rough: 0.85 }), { bounds });
    footMesh(g, `combat-cap|${key}`, kit.cap, mat(hex(leather, 0.9), { rough: 0.4, metal: 0.05 }), { bounds });
    soleMesh(g, 'combat-sole', kit.sole, mat(hex(leather, 0.62), { rough: 0.9 }));
    kit.grooves.forEach((ring, i) => piping(g, `combat-groove|${i}`, ring, 0.0028, mat(hex(leather, 0.35), { rough: 0.9 }), true));
    bootLaces(g, `combat|${key}`, kit.body, kit.rows, item.accent || '#d9d5cc');
  },

  // Туфли на шпильке: лакированные лодочки - носок закрыт, бока низкие,
  // сзади задник; над вырезом - подъём стопы. Пятка поднята на каблук,
  // вокруг щиколотки - тонкий ремешок с пряжкой
  heels(g, item, skin) {
    const kit = cached('kit|heels', () => {
      const lift = liftOf({ heel: 0.072, arch: [0.07, -0.05] });
      const bare = footField({ toes: false, lift });
      // Высота края туфли над подошвой: у пятки - задник, по бокам низко,
      // носок закрыт целиком
      const edge = smoothCurve([[-0.14, 0.078], [-0.07, 0.07], [-0.01, 0.034], [0.05, 0.036], [0.085, 0.07], [0.12, 0.12]]);
      const shoe = layer(bare, 0.0055, (x, y, z) => y - lift(z) - edge(z), 0.005);
      return {
        lift, bare, shoe,
        strap: ankleStrap(bare, 0.005, 0.011),
        sole: soleField(bare, { thick: 0.011, rim: 0.0045, lift, round: 0.005 }),
        seat: lift(-0.085),
        buckle: onSurface(bare, [0.45, ANKLE_Y, -0.01], [-1, 0, 0], 0.006),
      };
    });
    const gloss = mat(item.color || '#1f1d22', { rough: 0.16, metal: 0.12 });
    footMesh(g, 'heels-skin', kit.bare, mat(skin, { rough: 0.6 }), { cell: 0.005 });
    footMesh(g, 'heels-shoe', kit.shoe, gloss);
    footMesh(g, 'heels-strap', kit.strap, gloss, { cell: 0.005 });
    if (kit.buckle) box(g, 0.006, 0.02, 0.018, mat('#d7b04a', { metal: 0.6, rough: 0.3 }), ...kit.buckle, 0.003);
    soleMesh(g, 'heels-sole', kit.sole, mat(hex(item.color || '#1f1d22', 0.7), { rough: 0.5 }));
    // Шпилька: от пятки к полу тоньше, внизу - набойка
    const height = kit.seat + 0.004;
    cylinder(g, 0.019, 0.0085, height, gloss, 0, height / 2, -0.088, 14);
    cylinder(g, 0.0095, 0.0095, 0.008, mat('#121115', { rough: 0.6 }), 0, 0.004, -0.088, 12);
  },

  // Лоферы: блестящие, с мокасинным швом на носке, перемычкой с прорезью
  // («пенни») и низким каблуком; в них - белые носки (accent)
  loafers(g, item, skin, { bottom, fit }) {
    const kit = cached('kit|loafers', () => {
      const lift = liftOf({ spring: 0.006, heel: 0.014 });
      const last = lastField({ heel: [-0.03, 0.087], toe: [0.1, 0.083], top: [[-0.13, 0.108], [-0.05, 0.104], [0.03, 0.11], [0.1, 0.112], [0.15, 0.086], [0.2, 0.068]], crown: 0.026, round: 0.045, lift });
      const hole = legHole(LEG, 0.009, 0.06);
      const upper = (x, y, z) => carve(last(x, y, z), hole(x, y, z), 0.01);
      const strap = layer(upper, 0.006, (x, y, z) => Math.max(Math.abs(z - 0.1) - 0.0145, 0.066 - (y - lift(z))), 0.003);
      const apron = [...Array(15).keys()].map((i) => {
        const a = (i / 14) * Math.PI;
        return onSurface(upper, [0.05 * Math.cos(a), 0.6, 0.121 + 0.052 * Math.sin(a)], [0, -1, 0], 0.0015);
      }).filter(Boolean);
      return {
        hole, upper, strap, apron,
        sole: soleField(last, { thick: 0.018, rim: 0.005, lift }),
        heel: heelField(last, { thick: 0.018, rim: 0.005, lift }),
        slot: onSurface(strap, [0, 0.6, 0.1], [0, -1, 0]),
      };
    });
    const leather = item.color || '#3b2a22';
    const shine = { rough: 0.3, metal: 0.08 };
    footMesh(g, `loafers|${leather}`, kit.upper, paintMat(shine.rough, shine.metal), { paint: liningPaint(kit.hole, leather, hex(leather, 0.55)) });
    footMesh(g, `loafers-strap|${leather}`, kit.strap, mat(hex(leather, 0.88), shine));
    piping(g, 'loafers-apron', kit.apron, 0.0038, mat(hex(leather, 0.82), shine));
    const sole = mat(hex(leather, 0.5), { rough: 0.7 });
    soleMesh(g, 'loafers-sole', kit.sole, sole);
    soleMesh(g, 'loafers-heel', kit.heel, sole);
    if (kit.slot) {
      const slot = box(g, 0.034, 0.006, 0.01, mat(hex(leather, 0.35), { rough: 0.6 }), kit.slot[0], kit.slot[1], kit.slot[2], 0.003);
      slot.rotation.x = -0.25;
    }
    // Носки заполняют вырез туфли: под длинными штанами - по обычной ноге
    sock(g, longPants(bottom) ? LEG : fit(...ANKLE), 0.05, 0.19, item.accent || '#f4f1ea', { cuff: 0.026, gap: 0.0045 });
  },

  // Угги: замшевые, мягкие, чуть мнутся гармошкой, с широким круглым
  // носом; сверху - отворот светлого меха, мех и внутри. Сзади и на носке
  // - швы, подошва - тонкая светлая
  uggs(g, item, skin, opts) {
    const { top, leg } = shaftOf('uggs', opts);
    const key = `${legKey(leg)}|${top}`;
    const kit = cached(`kit|uggs|${key}`, () => {
      const lift = liftOf({ spring: 0.008 });
      const last = lastField({ heel: [-0.03, 0.095], toe: [0.098, 0.1], top: [[-0.13, 0.17], [0.05, 0.172], [0.1, 0.16], [0.15, 0.122], [0.2, 0.098]], crown: 0.03, round: 0.062, lift });
      const tube = shaftField(leg, { top, wall: 0.022, flare: 0.012, round: 0.03 });
      const shaft = (x, y, z) => tube(x, y, z) - 0.0035 * Math.sin(y * 72) * smoothStep(0.12, 0.26, y);
      const hole = legHole(leg, 0.006);
      const body = (x, y, z) => carve(melt(last(x, y, z), shaft(x, y, z), 0.06), hole(x, y, z), 0.014);
      const fur = (x, y, z) => smax(body(x, y, z) - 0.009 - 0.0035 * ripple(x, y, z, 150), top - 0.03 - y, 0.008);
      return {
        hole, body, fur,
        sole: soleField(last, { thick: 0.016, rim: 0.004, lift }),
        back: [...Array(9).keys()].map((i) => onSurface(body, [0, mix(0.03, top - 0.04, i / 8), -0.45], [0, 0, 1], 0.001)).filter(Boolean),
        front: [...Array(7).keys()].map((i) => onSurface(body, [0, 0.6, mix(0.2, 0.125, i / 6)], [0, -1, 0], 0.001)).filter(Boolean),
      };
    });
    const suede = item.color || '#c39869', fleece = item.accent || '#f1e6d2';
    const bounds = footBounds(top, leg, { wall: 0.05 });
    footMesh(g, `uggs|${key}|${suede}|${fleece}`, kit.body, paintMat(1), { paint: liningPaint(kit.hole, suede, fleece, 0.08), bounds, hidden: deepIn(kit.hole, top - 0.05) });
    footMesh(g, `uggs-fur|${key}|${fleece}`, kit.fur, paintMat(1), { paint: liningPaint(() => 1, fleece, fleece, 0.14), bounds });
    soleMesh(g, 'uggs-sole', kit.sole, mat('#e6d6bc', { rough: 0.85 }));
    const seam = mat(hex(suede, 0.8), { rough: 1 });
    if (kit.back.length > 1) piping(g, `uggs-back|${key}`, kit.back, 0.0035, seam);
    if (kit.front.length > 1) piping(g, 'uggs-front', kit.front, 0.0035, seam);
  },

  // Сандалии: стопа с пальцами на светлой стельке, широкий ремешок через
  // стопу, ремешок вокруг щиколотки с золотой пряжкой и Т-перемычка между ними
  sandals(g, item, skin) {
    const kit = cached('kit|sandals', () => {
      const bed = 0.022;
      const bare = footField({ toes: true, base: bed });
      const above = (y) => bed + 0.002 - y;
      return {
        bare,
        sole: (x, y, z) => extrude(footprint(x, z, [-0.03, 0.088], [0.096, 0.09]), y, 0, bed, 0.006),
        toe: layer(bare, 0.0065, (x, y, z) => Math.max(Math.abs(z - 0.099) - 0.015, above(y), y - 0.12), 0.003),
        ankle: ankleStrap(bare, 0.0065),
        bar: layer(bare, 0.006, (x, y, z) => Math.max(Math.abs(x) - 0.013, Math.abs(z - 0.097) - 0.017, 0.07 - y, y - 0.15), 0.003),
        buckle: onSurface(bare, [0.45, ANKLE_Y, -0.01], [-1, 0, 0], 0.008),
      };
    });
    const leather = item.color || '#a8683a';
    footMesh(g, 'sandals-skin', kit.bare, mat(skin, { rough: 0.6 }), { cell: 0.0045 });
    const bed = new THREE.Color(hex(leather, 1.28)), edge = new THREE.Color(hex(leather, 0.72));
    soleMesh(g, `sandals-sole|${leather}`, kit.sole, paintMat(0.85), { paint: (x, y, z, nx, ny) => (ny > 0.55 ? bed : edge) });
    const strap = mat(leather, { rough: 0.55 });
    footMesh(g, 'sandals-toe', kit.toe, strap, { cell: 0.0055 });
    footMesh(g, 'sandals-ankle', kit.ankle, strap, { cell: 0.0055 });
    footMesh(g, 'sandals-bar', kit.bar, strap, { cell: 0.0055 });
    if (kit.buckle) {
      const gold = mat('#d7b04a', { metal: 0.6, rough: 0.3 });
      const frame = box(g, 0.008, 0.026, 0.022, gold, ...kit.buckle, 0.004);
      frame.rotation.y = 0.15;
      box(g, 0.009, 0.012, 0.012, mat(hex(leather, 0.8), { rough: 0.55 }), ...kit.buckle, 0.003);
    }
  },

  // Тапочки-зайцы: пухлые плюшевые, с длинными ушками, глазками, носиком и
  // помпоном-хвостиком на пятке
  slippers(g, item) {
    const kit = plushKit('bunny');
    const color = item.color || '#ff9ec4';
    plushBody(g, 'bunny', kit, color, hex(color, 0.82));
    for (const s of [-1, 1]) {
      const ear = flatStrand(g, `bunny-ear|${s}`, [[s * 0.036, 0.15, 0.09], [s * 0.05, 0.215, 0.07], [s * 0.06, 0.27, 0.035]],
        0.026, 0.02, mat(color, { rough: 0.95 }), [1, 1, 0.5], { segments: 14, radial: 12 });
      ear.rotation.z = -s * 0.08;
      flatStrand(g, `bunny-ear-in|${s}`, [[s * 0.036, 0.168, 0.094], [s * 0.05, 0.215, 0.08], [s * 0.059, 0.258, 0.05]],
        0.014, 0.01, mat(hex(color, 1.25), { rough: 0.95 }), [1, 1, 0.35], { segments: 12, radial: 10 }).rotation.z = -s * 0.08;
    }
    plushFace(g, kit, { eyes: 0.044, eyeY: 0.122, nose: color === '#ff9ec4' ? '#e0567f' : hex(color, 0.6) });
    if (kit.tail) sphere(g, 0.028, mat('#fbf7f2', { rough: 1 }), kit.tail[0], kit.tail[1], kit.tail[2], 10);
  },

  // Тапочки-котики: белые плюшевые, с ушками, мордочкой и усами; над ними
  // - носки цвета accent (под длинными штанами их не видно)
  cat_slippers(g, item, skin, { bottom, fit }) {
    const kit = plushKit('cat', (base) => {
      const ears = [-1, 1].map((s) => strands([[[s * 0.048, 0.142, 0.1, 0.03], [s * 0.058, 0.2, 0.095, 0.006]]], 0.01, 6));
      return (x, y, z) => {
        let d = base(x, y, z);
        for (const ear of ears) d = melt(d, ear(x, y, (z - 0.097) * 2.2 + 0.097), 0.014);
        return d;
      };
    });
    const color = item.color || '#f7f3ee';
    plushBody(g, 'cat', kit, color, hex(color, 0.86));
    const pink = mat('#ffaec0', { rough: 0.9 });
    for (const s of [-1, 1]) {
      const inner = sphere(g, 0.5, pink, s * 0.054, 0.168, 0.104, 10);
      inner.scale.set(0.026, 0.05, 0.012);
      inner.rotation.z = -s * 0.15;
    }
    plushFace(g, kit, { eyes: 0.046, eyeY: 0.122, nose: '#ff8fa8', whiskers: true });
    if (!longPants(bottom)) sock(g, fit(...ANKLE), 0.07, 0.215, item.accent || '#f08a55', { gap: 0.0045 });
  },

  // Тапочки-тюленьчики: пухлые белые тюленьи мордочки - глазки-бусинки,
  // розовые щёчки, носик и усатые подушечки, над глазками бугорки. Над
  // ними - коралловые носки в рубчик (accent)
  seal_slippers(g, item, skin, { bottom, fit }) {
    const kit = plushKit('seal', (base) => {
      const pads = [-1, 1].map((s) => blob(s * 0.02, 0.086, 0.186, 0.022, 0.019, 0.018));
      const brows = [-1, 1].map((s) => blob(s * 0.031, 0.151, 0.13, 0.015, 0.012, 0.015));
      return (x, y, z) => {
        let d = base(x, y, z);
        for (const pad of pads) d = melt(d, pad(x, y, z), 0.012);
        for (const brow of brows) d = melt(d, brow(x, y, z), 0.012);
        return d;
      };
    });
    const color = item.color || '#f4f3f0';
    plushBody(g, 'seal', kit, color, hex(color, 0.84), 0.06);
    plushFace(g, kit, { eyes: 0.048, eyeY: 0.126, eyeSize: 0.0165, nose: '#3a3438', noseY: 0.104, noseSize: [0.02, 0.012, 0.014], mouth: true });
    const blush = kit.cheeks;
    if (blush) footMesh(g, 'seal-blush', blush, mat('#f7a3a6', { rough: 0.9 }));
    if (!longPants(bottom)) sock(g, fit(...ANKLE), 0.07, 0.215, item.accent || '#f08a6e', { gap: 0.0045 });
  },

  // Лапки пижамы «малая панда»: белые пушистые тапки с пальчиками и
  // тёмной подошвой
  panda_paws(g, item) {
    const kit = plushKit('panda', (base) => {
      const toes = [-0.052, -0.018, 0.018, 0.052].map((x) => blob(x, 0.104 - Math.abs(x) * 0.3, 0.17 - Math.abs(x) * 0.42, 0.03, 0.028, 0.03));
      return (x, y, z) => toes.reduce((d, toe) => melt(d, toe(x, y, z), 0.009), base(x, y, z));
    });
    plushBody(g, 'panda', kit, item.color || '#f4ede2', hex(item.color || '#f4ede2', 0.85), 0.07, item.accent || '#4a2b1c');
  },

  // Ведьминские башмаки: до щиколотки, с длинным носом, загнутым кверху,
  // ремешком через подъём с золотой пряжкой и фиолетовым отворотом зубцами
  witch_boots(g, item, skin, opts) {
    const { top, leg } = shaftOf('witch_boots', opts);
    const key = `${legKey(leg)}|${top}`;
    const kit = cached(`kit|witch|${key}`, () => {
      const lift = liftOf({ heel: 0.016 });
      const last = lastField({ heel: [-0.03, 0.088], toe: [0.08, 0.08], top: [[-0.13, 0.16], [0.04, 0.16], [0.09, 0.13], [0.15, 0.085], [0.2, 0.07]], crown: 0.022, round: 0.045, lift });
      const curl = strands([[[0, 0.068, 0.1, 0.064], [0, 0.058, 0.19, 0.041], [0, 0.074, 0.262, 0.024], [0, 0.115, 0.296, 0.013], [0, 0.152, 0.284, 0.007]]], 0.01, 6);
      const shaft = shaftField(leg, { top, wall: 0.015, round: 0.02 });
      const hole = legHole(leg, 0.006);
      const body = (x, y, z) => carve(melt(melt(last(x, y, z), shaft(x, y, z), 0.05), curl(x, y, z), 0.035), hole(x, y, z), 0.01);
      const around = (x, z) => Math.atan2(x - leg.x, z - leg.z) / (Math.PI * 2) + 0.5;
      return {
        hole, body,
        sole: soleField(last, { thick: 0.02, rim: 0.005, lift }),
        heel: heelField(last, { thick: 0.02, rim: 0.005, lift }),
        cuff: layer(body, 0.011, (x, y, z) => top - 0.062 + 0.028 * teeth(around(x, z), 7) - y, 0.004),
        strap: layer(body, 0.004, (x, y, z) => Math.max(Math.abs(z - 0.116 + 0.35 * (y - 0.12)) - 0.012, 0.09 - y), 0.003),
        buckle: onSurface(body, [0, 0.6, 0.124], [0, -1, 0], 0.006),
      };
    });
    const black = item.color || '#25222d';
    const bounds = footBounds(top, leg, { front: 0.33 });
    footMesh(g, `witch|${key}|${black}`, kit.body, paintMat(0.45, 0.05), { paint: liningPaint(kit.hole, black, item.accent || '#7b45c9'), bounds, hidden: deepIn(kit.hole, top - 0.05) });
    footMesh(g, `witch-cuff|${key}`, kit.cuff, mat(item.accent || '#7b45c9', { rough: 0.6 }), { bounds });
    footMesh(g, `witch-strap|${key}`, kit.strap, mat(hex(black, 0.7), { rough: 0.35, metal: 0.05 }), { bounds });
    const sole = mat(hex(black, 0.6), { rough: 0.8 });
    soleMesh(g, 'witch-sole', kit.sole, sole);
    soleMesh(g, 'witch-heel', kit.heel, sole);
    if (kit.buckle) {
      const buckle = box(g, 0.05, 0.008, 0.042, mat(item.trim || '#e8c25a', { metal: 0.6, rough: 0.3 }), ...kit.buckle, 0.006);
      buckle.rotation.x = 0.55;
      const inner = box(g, 0.026, 0.009, 0.02, mat(hex(black, 1.25), { rough: 0.5 }), ...kit.buckle, 0.004);
      inner.rotation.x = 0.55;
    }
  },

  // Королевские сапоги: высокие, блестящие, с широким отворотом в золотой
  // кайме, золотой накладкой на носке и гербом на отвороте
  royal_boots(g, item, skin, opts) {
    const { top, leg } = shaftOf('royal_boots', opts);
    const cuffFrom = top - 0.085;
    const key = `${legKey(leg)}|${top}`;
    const kit = cached(`kit|royal|${key}`, () => {
      const lift = liftOf({ spring: 0.006, heel: 0.024, arch: [0.06, -0.05] });
      const last = lastField({ heel: [-0.03, 0.087], toe: [0.1, 0.086], top: [[-0.13, 0.17], [0.04, 0.17], [0.1, 0.142], [0.15, 0.104], [0.2, 0.082]], crown: 0.024, round: 0.048, lift });
      const shaft = shaftField(leg, { top: cuffFrom + 0.02, wall: 0.014, round: 0.02 });
      const hole = legHole(leg, 0.006);
      const body = (x, y, z) => carve(melt(last(x, y, z), shaft(x, y, z), 0.06), hole(x, y, z), 0.008);
      const tube = shaftField(leg, { top, wall: 0.03, flare: 0.006, round: 0.012 });
      const cuff = (x, y, z) => carve(smax(tube(x, y, z), cuffFrom - y, 0.008), hole(x, y, z), 0.008);
      const rim = (y, grow) => [...Array(56).keys()].map((i) => {
        const [x, z] = girth((i / 56) * Math.PI * 2, leg.hx + grow, leg.hz + grow, 3);
        return [x + leg.x, y, z + leg.z];
      });
      return {
        hole, body, cuff,
        sole: soleField(last, { thick: 0.018, rim: 0.0045, lift }),
        heel: heelField(last, { thick: 0.018, rim: 0.0045, lift, front: -0.05 }),
        cap: layer(body, 0.003, (x, y, z) => 0.138 + 0.4 * (y - lift(z) - 0.018) - z),
        rims: [rim(cuffFrom + 0.006, 0.033), rim(top - 0.008, 0.033 + 0.006)],
        crest: onSurface(cuff, [0, cuffFrom + 0.042, 0.45], [0, 0, -1], 0.004),
      };
    });
    const leather = item.color || '#1f1b22';
    const gold = mat(item.accent || '#e6bd52', { metal: 0.6, rough: 0.3 });
    const bounds = footBounds(top, leg, { wall: 0.05 });
    footMesh(g, `royal|${key}|${leather}`, kit.body, paintMat(0.28, 0.08), { paint: liningPaint(kit.hole, leather, hex(leather, 0.6)), bounds, hidden: deepIn(kit.hole, cuffFrom - 0.02) });
    footMesh(g, `royal-cuff|${key}|${leather}`, kit.cuff, paintMat(0.28, 0.08), { paint: liningPaint(kit.hole, hex(leather, 1.06), '#6d1b2a'), bounds, hidden: deepIn(kit.hole, top - 0.05) });
    // Золотой носок - мельче сеткой: край накладки на виду
    footMesh(g, `royal-cap|${key}`, kit.cap, gold, { bounds: [-0.13, -0.0131, 0.09, 0.13, 0.16, 0.235], cell: 0.0038 });
    const dark = mat(hex(leather, 0.6), { rough: 0.7 });
    soleMesh(g, 'royal-sole', kit.sole, dark);
    soleMesh(g, 'royal-heel', kit.heel, dark);
    kit.rims.forEach((ring, i) => piping(g, `royal-rim|${key}|${i}`, ring, 0.0055, gold, true));
    if (kit.crest) {
      const crest = box(g, 0.042, 0.042, 0.01, gold, ...kit.crest, 0.008);
      crest.rotation.z = Math.PI / 4;
      sphere(g, 0.009, mat('#d1263c', { rough: 0.2, metal: 0.1 }), kit.crest[0], kit.crest[1], kit.crest[2] + 0.006, 8);
    }
  },

  // Кроссовки 90-х к олимпийке: белые, на толстой подошве (к пятке выше) с
  // фиолетовой полосой, фиолетовые задник и валик по краю, косая бирюзовая
  // полоса по бокам, коралловый язычок
  retro_sneakers(g, item) {
    const kit = cached('kit|retro', () => {
      const lift = liftOf({ spring: 0.014 });
      const last = lastField({ heel: [-0.03, 0.09], toe: [0.1, 0.092], top: [[-0.13, 0.156], [-0.05, 0.16], [0.05, 0.172], [0.1, 0.155], [0.145, 0.116], [0.2, 0.09]], crown: 0.022, round: 0.052, base: 0.02, lift });
      const hole = legHole();
      const upper = (x, y, z) => carve(last(x, y, z), hole(x, y, z), 0.012);
      const thick = (z) => 0.044 + 0.014 * smoothStep(0.02, -0.1, z);
      const sole = soleField(last, { thick, rim: 0.0075, lift, round: 0.012 });
      return {
        hole, upper, sole,
        heelCap: layer(upper, 0.0032, (x, y, z) => z + 0.062 + 0.3 * (y - lift(z) - 0.05)),
        collar: layer(upper, 0.0055, (x, y, z) => 0.135 - (y - lift(z)), 0.006),
        stripe: layer(upper, 0.0026, (x, y, z) => Math.max(Math.abs(z - 0.035 + 0.75 * (y - lift(z) - 0.06)) - 0.012, 0.045 - Math.abs(x), (y - lift(z)) - 0.125)),
        tongue: layer(upper, 0.006, (x, y, z) => Math.max(Math.abs(x) - 0.03, 0.088 - z, z - 0.122, 0.12 - (y - lift(z))), 0.005),
        line: ringAt(sole, (z) => thick(z) * 0.55 + lift(z), { lift: 0.0006 }),
        laces: laceBars(upper, [0.1, 0.114, 0.128], 0.035),
      };
    });
    const purple = item.accent || '#5b2fb0';
    footMesh(g, `retro|${item.color}`, kit.upper, paintMat(0.55), { paint: liningPaint(kit.hole, item.color || '#f6f3ee', hex(purple, 0.7)) });
    soleMesh(g, 'retro-sole', kit.sole, mat('#fbfaf6', { rough: 0.7 }));
    footMesh(g, `retro-heel|${purple}`, kit.heelCap, mat(purple, { rough: 0.5 }));
    footMesh(g, `retro-collar|${purple}`, kit.collar, mat(hex(purple, 1.15), { rough: 0.85 }));
    footMesh(g, `retro-stripe|${item.trim}`, kit.stripe, mat(item.trim || '#1fb5b0', { rough: 0.5 }));
    footMesh(g, 'retro-tongue', kit.tongue, mat('#ff6f5e', { rough: 0.6 }));
    piping(g, 'retro-line', kit.line, 0.0045, mat(purple, { rough: 0.5 }), true);
    kit.laces.forEach((bar, i) => piping(g, `retro-lace|${i}`, bar, 0.0055, mat('#fbfaf6', { rough: 0.8 })));
  },

  // Кроссовки походные (награда «Страннику»): треккинговые, на толстой
  // подошве - светлая середина с оранжевой полоской и тёмный протектор с
  // рифлением, - резиновые носок и задник, накладка по низу, мягкий валик
  // по краю, оранжевые шнурки и петелька сзади
  hiking(g, item) {
    const kit = cached('kit|hiking', () => {
      const lift = liftOf({ spring: 0.016 });
      const last = lastField({ heel: [-0.03, 0.092], toe: [0.1, 0.094], top: [[-0.13, 0.168], [-0.05, 0.17], [0.05, 0.178], [0.1, 0.158], [0.145, 0.118], [0.2, 0.09]], crown: 0.024, round: 0.052, base: 0.02, lift });
      const hole = legHole();
      const upper = (x, y, z) => carve(last(x, y, z), hole(x, y, z), 0.012);
      const thick = 0.048;
      const sole = soleField(last, { thick, rim: 0.0075, lift, round: 0.01 });
      const up = (y, z) => y - lift(z);
      return {
        lift, hole, upper, sole, thick,
        toeCap: layer(upper, 0.0034, (x, y, z) => 0.124 + 0.46 * (up(y, z) - thick) - z),
        heelCap: layer(upper, 0.0034, (x, y, z) => z + 0.056 + 0.32 * (up(y, z) - thick)),
        mudguard: layer(upper, 0.0026, (x, y, z) => Math.max(up(y, z) - 0.074, z - 0.1, -0.042 - z)),
        collar: layer(upper, 0.0062, (x, y, z) => 0.146 - up(y, z), 0.006),
        tongue: layer(upper, 0.0062, (x, y, z) => Math.max(Math.abs(x) - 0.031, 0.085 - z, z - 0.126, 0.128 - up(y, z)), 0.005),
        grooves: [0.011, 0.021].map((h) => ringAt(sole, (z) => h + lift(z), { lift: -0.0012 })),
        stripe: ringAt(sole, (z) => thick * 0.68 + lift(z), { lift: 0.0006 }),
        laces: laceBars(upper, [0.094, 0.106, 0.118, 0.13], 0.036),
        loop: onSurface(upper, [0, 0.15, -0.4], [0, 0, 1]),
      };
    });
    const olive = item.color || '#7d8461', orange = item.accent || '#f07c2a', dark = item.trim || '#3d3f45';
    footMesh(g, `hiking|${olive}|${dark}`, kit.upper, paintMat(0.8), { paint: liningPaint(kit.hole, olive, hex(dark, 0.9)) });
    // Подошва: снизу тёмный протектор, выше - светлая середина
    const tread = new THREE.Color(hex(dark, 0.8)), midsole = new THREE.Color('#ece6da');
    soleMesh(g, `hiking-sole|${dark}`, kit.sole, paintMat(0.85), { paint: (x, y, z) => (y < kit.lift(z) + 0.019 ? tread : midsole) });
    footMesh(g, `hiking-toe|${dark}`, kit.toeCap, mat(dark, { rough: 0.65 }));
    footMesh(g, `hiking-heel|${dark}`, kit.heelCap, mat(dark, { rough: 0.65 }));
    footMesh(g, `hiking-mud|${dark}`, kit.mudguard, mat(hex(dark, 1.15), { rough: 0.75 }));
    footMesh(g, `hiking-collar|${dark}`, kit.collar, mat(hex(dark, 1.3), { rough: 0.9 }));
    footMesh(g, `hiking-tongue|${olive}`, kit.tongue, mat(hex(olive, 1.15), { rough: 0.9 }));
    kit.grooves.forEach((ring, i) => piping(g, `hiking-groove|${i}`, ring, 0.0026, mat(hex(dark, 0.45), { rough: 0.9 }), true));
    piping(g, 'hiking-stripe', kit.stripe, 0.0036, mat(orange, { rough: 0.55 }), true);
    kit.laces.forEach((bar, i) => piping(g, `hiking-lace|${i}`, bar, 0.0056, mat(orange, { rough: 0.8 })));
    if (kit.loop) pullLoop(g, kit.loop, mat(orange, { rough: 0.7 }));
  },

  // Ступня манекена: гладкая, без пальцев
  bare(g, item, skin) {
    footMesh(g, 'bare', footField({ toes: false }), mat(skin, { rough: 0.35 }), { cell: 0.0045 });
  },
};

// Ремешок вокруг щиколотки - там, где нога садится на стопу (низ ноги - на
// высоте 0.12, скруглён - шов чуть выше): ремешок закрывает этот шов
const ANKLE_Y = 0.143;
const ankleStrap = (field, thick, half = 0.016) => layer(field, thick, (x, y, z) => Math.abs(y - ANKLE_Y) - half, 0.003);

// Мелкая рябь (от -1 до 1): мех, складки
const ripple = (x, y, z, k) => Math.sin(x * k + 1.3) * Math.sin(y * k * 0.9 + 0.4) * Math.sin(z * k * 1.1 + 2.1);

// Шнуровка ботинка: люверсы (металлические колечки) и шнурок крест-накрест
function bootLaces(foot, key, field, rows, color) {
  const metal = mat('#a9aab0', { metal: 0.65, rough: 0.3 });
  for (const row of rows) for (const p of row) if (p) sphere(foot, 0.0065, metal, p[0], p[1], p[2], 6);
  crossLaces(foot, key, field, rows, 0.0042, mat(color, { rough: 0.75 }));
}

// Петелька сзади на краю голенища: at - точка на задней стороне
function pullLoop(foot, at, material) {
  const loop = torus(foot, 0.016, 0.0045, material, at[0], at[1] + 0.006, at[2] - 0.004, Math.PI);
  loop.rotation.y = Math.PI / 2;
}

// Плюшевые тапки: пухлая мягкая форма, нога входит сверху сзади, снизу -
// тонкая подошва. extra(base) - добавить к форме мордочку (уши, нос)
function plushKit(name, extra = null) {
  return cached(`kit|plush|${name}`, () => {
    const last = lastField({ heel: [-0.03, 0.094], toe: [0.095, 0.098], top: [[-0.13, 0.15], [-0.04, 0.16], [0.05, 0.168], [0.12, 0.148], [0.2, 0.112]], crown: 0.03, round: 0.07, base: 0.01 });
    const hole = legHole(LEG, 0.007, 0.09);
    const base = (x, y, z) => carve(last(x, y, z), hole(x, y, z), 0.024);
    const body = extra ? extra(base) : base;
    const cheeks = name === 'seal'
      ? layer(body, 0.0018, (x, y, z) => Math.hypot(Math.abs(x) - 0.068, y - 0.1, z - 0.158) - 0.024, 0.004) : null;
    return {
      last, hole, body, cheeks,
      sole: soleField(last, { thick: 0.016, rim: 0.003, round: 0.006 }),
      tail: onSurface(body, [0, 0.085, -0.45], [0, 0, 1], 0.006),
    };
  });
}

// Плюш тапки: ворс, к низу и у ноги чуть темнее. shadow - насколько
function plushBody(foot, name, kit, color, lining, shadow = 0.05, soleColor = null) {
  const a = new THREE.Color(color), b = new THREE.Color(lining), c = new THREE.Color();
  footMesh(foot, `plush|${name}|${color}`, kit.body, paintMat(1), {
    paint: (x, y, z) => {
      c.copy(a).lerp(b, smoothStep(0.012, 0.002, kit.hole(x, y, z)));
      return c.multiplyScalar((1 - shadow + shadow * smoothStep(0.0, 0.09, y)) * (1 + (grain(x, y, z) - 0.5) * 0.09));
    },
  });
  soleMesh(foot, `plush-sole|${name}`, kit.sole, mat(soleColor || hex(color, 0.78), { rough: 0.95 }));
}

// Мордочка плюшевой тапки: глазки-бусинки с бликом (eyes - насколько
// разнесены, eyeY - на какой высоте), носик на высоте noseY; mouth - ротик
// «ω» под носиком, whiskers - усы
function plushFace(foot, kit, { eyes = 0.045, eyeY = 0.122, eyeSize = 0.0155, nose = '#e0567f', noseY = 0.108, noseSize = [0.024, 0.014, 0.017], mouth = false, whiskers = false }) {
  const black = mat('#17151b', { rough: 0.18, metal: 0.2 });
  const shine = mat('#ffffff', { rough: 0.3 });
  for (const s of [-1, 1]) {
    const p = onSurface(kit.body, [s * eyes, eyeY, 0.45], [0, 0, -1], -eyeSize * 0.35);
    if (!p) continue;
    sphere(foot, eyeSize, black, ...p, 10);
    sphere(foot, eyeSize * 0.32, shine, p[0] + s * eyeSize * 0.3, p[1] + eyeSize * 0.4, p[2] + eyeSize * 0.75, 6);
  }
  const tip = onSurface(kit.body, [0, noseY, 0.45], [0, 0, -1], 0);
  if (!tip) return;
  const n = sphere(foot, 0.5, mat(nose, { rough: 0.4 }), tip[0], tip[1], tip[2], 10);
  n.scale.set(...noseSize);
  const key = tip.map((v) => v.toFixed(3)).join(',');
  if (mouth) {
    const ink = mat('#4a4046', { rough: 0.8 });
    const at = (x, y) => onSurface(kit.body, [x, y, 0.45], [0, 0, -1], 0.0016);
    const stem = [at(0, noseY - noseSize[1] * 0.4), at(0, noseY - 0.011)].filter(Boolean);
    piping(foot, `mouth-stem|${key}`, stem, 0.0019, ink);
    for (const s of [-1, 1]) {
      const arc = [0, 0.25, 0.5, 0.75, 1].map((t) => at(s * 0.028 * t, noseY - 0.011 - 0.009 * Math.sin(t * Math.PI))).filter(Boolean);
      piping(foot, `mouth|${s}|${key}`, arc, 0.0019, ink);
    }
  }
  if (whiskers) {
    const ink = mat('#5a5257', { rough: 0.8 });
    for (const s of [-1, 1]) {
      for (const k of [-1, 0, 1]) {
        const from = [s * 0.03, tip[1] - 0.008 + k * 0.007, tip[2] - 0.012];
        stick(foot, from, [s * 0.075, from[1] + k * 0.012, from[2] - 0.024], 0.0017, ink, 4);
      }
    }
  }
}

// ------------------------------------------------------------------ низ: гладкие штаны
//
// Новые штаны лепятся целиком, как обувь (sculpt): две штанины и бёдра
// сливаются в одну форму без швов (pantsField). Сечение штанины на каждой
// высоте - скруглённый прямоугольник: полуширина a(y), полуглубина b(y),
// середина cx(y). В высокую обувь штанины заправлены - обрезаны снизу на
// low. Форма помечена userData.legs: по её точкам обувь узнаёт, какой
// ширины штанины (legFit) и где край шорт (hemOf)

// Где лепятся штаны
const PANTS_BOX = [-0.27, 0.1137, -0.215, 0.27, 0.875, 0.215];

function pantsField({ a, b, cx = () => 0.11, r = 0.05, from = 0.25, low = 0, hips = [0.222, 0.15], waist = 0.85, k = 0.05, bulge = null }) {
  const hip = slab(0, 0.775, 0, hips[0], 0.075, hips[1], 0.065);
  const bottom = Math.max(from, low);
  return (x, y, z) => {
    const ay = a(y), by = b(y);
    let d = roundRect(Math.abs(x) - cx(y), z, ay, by, Math.min(r, ay, by));
    if (bulge) d -= bulge(x, y, z);
    return smax(smax(melt(d, hip(x, y, z), k), bottom - y, 0.006), y - waist, 0.01);
  };
}

// Сетка штанов: лепится один раз, раскраска paint (её ключ - tint) - на копии
function pantsMesh(g, key, field, material, { bounds = PANTS_BOX, cell = 0.0075, paint = null, tint = '' } = {}) {
  const shape = cached(`pants|${key}`, () => sculpt(field, bounds, cell, hiddenIn(field)));
  const geometry = paint ? cached(`pants-tint|${key}|${tint}`, () => paintVertices(shape.clone(), paint)) : shape;
  const mesh = place(g, geometry, material);
  mesh.userData.legs = true;
  return mesh;
}

// Точка на штанине side (1 - правая, -1 - левая) с серединой cx на высоте
// y: angle - угол вокруг неё (0 - спереди, π/2 - снаружи, π - сзади),
// lift - над тканью
function onLeg(field, cx, y, angle, side = 1, lift = 0) {
  const sx = Math.sin(angle) * side, sz = Math.cos(angle);
  return onSurface(field, [side * cx + sx * 0.45, y, sz * 0.45], [-sx, 0, -sz], lift);
}

// Точки на ткани спереди (dir = -1) или сзади (dir = 1): [x, y] → над тканью на lift
const frontPoints = (field, xy, lift = 0.0015, dir = -1) =>
  xy.map(([x, y]) => onSurface(field, [x, y, -dir * 0.45], [0, 0, dir], lift)).filter(Boolean);

// Блестящий трикотаж (лосины): блик лака поверх ткани и мягкий отлив по
// краям; glow - чуть светится сам (неоновые цвета)
function spandex(color, glowK = 0) {
  const key = `spandex|${new THREE.Color(color).getHexString()}|${glowK}`;
  if (!materials.has(key)) {
    materials.set(key, new THREE.MeshPhysicalMaterial({
      color, roughness: 0.4, metalness: 0.02, clearcoat: 0.75, clearcoatRoughness: 0.18,
      sheen: 0.5, sheenRoughness: 0.35, sheenColor: new THREE.Color(color).lerp(new THREE.Color(0xffffff), 0.45),
      emissive: new THREE.Color(color), emissiveIntensity: glowK,
    }));
  }
  return materials.get(key);
}

// Деним по точкам формы: вытерт посередине штанины спереди - на бёдрах и
// коленях - и «усами» у карманов, темнее у боковых швов; ворс. a, cx -
// сечение штанины (как у pantsField), fade - насколько вытерт
function denimPaint(color, a, cx, fade = 0.5) {
  const base = new THREE.Color(color), pale = new THREE.Color(hex(color, 1.5)), dark = new THREE.Color(hex(color, 0.68));
  const c = new THREE.Color();
  return (x, y, z) => {
    const across = Math.min(1, Math.abs(Math.abs(x) - cx(y)) / a(y));
    const front = smoothStep(-0.02, 0.08, z);
    const worn = (Math.exp(-(((y - 0.64) / 0.085) ** 2)) + 0.75 * Math.exp(-(((y - 0.48) / 0.035) ** 2))) * (1 - across * across) * front;
    const whisker = front * smoothStep(0.03, 0.15, Math.abs(x)) * (1 - smoothStep(0.15, 0.2, Math.abs(x)))
      * Math.max(0, Math.sin((y - 0.72 + 0.22 * Math.abs(x)) * 260)) ** 3 * smoothStep(0.62, 0.68, y) * smoothStep(0.79, 0.74, y);
    const seam = smoothStep(0.72, 1, across) * (1 - smoothStep(0.02, 0.07, Math.abs(z))) * smoothStep(0.76, 0.7, y);
    c.copy(base).lerp(pale, Math.min(1, (worn + whisker * 0.6) * fade)).lerp(dark, seam * 0.5);
    return c.multiplyScalar(1 + (grain(x, y, z) - 0.5) * 0.12);
  };
}

// Полоса вдоль точек path (лямка, ремешок): ширина width, толщина thick,
// лицом наружу - out(p) → [x, y, z]. Концы открыты - они уходят под пряжку
// или в пояс
function ribbon(key, path, width, thick, out, segments = 36) {
  return cached(`ribbon|${key}`, () => {
    const curve = new THREE.CatmullRomCurve3(path.map((p) => new THREE.Vector3(...p)));
    const rings = [];
    for (let i = 0; i <= segments; i++) {
      const p = curve.getPointAt(i / segments), t = curve.getTangentAt(i / segments);
      const n = new THREE.Vector3(...out(p.toArray())).normalize();
      const side = new THREE.Vector3().crossVectors(t, n).normalize();
      n.crossVectors(side, t).normalize();
      rings.push([p, n, side]);
    }
    const pos = [], nor = [], idx = [];
    const w = width / 2, h = thick / 2;
    // Грань: [наружу, левый край, правый край] - сдвиги по n и side
    const faces = [
      [[0, 1], [-w, h], [w, h]], [[0, -1], [w, -h], [-w, -h]],
      [[1, 0], [w, h], [w, -h]], [[-1, 0], [-w, -h], [-w, h]],
    ];
    for (const [[os, on], [ls, ln], [rs, rn]] of faces) {
      const start = pos.length / 3;
      for (const [p, n, side] of rings) {
        for (const [s, k] of [[ls, ln], [rs, rn]]) {
          pos.push(p.x + side.x * s + n.x * k, p.y + side.y * s + n.y * k, p.z + side.z * s + n.z * k);
          nor.push(side.x * os + n.x * on, side.y * os + n.y * on, side.z * os + n.z * on);
        }
      }
      for (let i = 0; i < segments; i++) {
        const a = start + i * 2;
        idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
      }
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setIndex(idx);
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geometry.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    return geometry;
  });
}

// Нитка строчки на джинсах
const THREAD = '#d9a24a';

Object.assign(BOTTOMS, {
  // Лосины: блестящий трикотаж в обтяжку до щиколоток, высокий пояс-резинка
  leggings(g, item, skin, low) {
    const key = `leggings|${low}`;
    const kit = cached(`kit|${key}`, () => {
      const a = smoothCurve([[0.25, 0.071], [0.31, 0.071], [0.38, 0.076], [0.47, 0.072], [0.6, 0.079], [0.75, 0.084], [0.85, 0.086]]);
      const b = smoothCurve([[0.25, 0.081], [0.31, 0.081], [0.38, 0.088], [0.47, 0.083], [0.6, 0.089], [0.75, 0.094], [0.85, 0.096]]);
      const body = pantsField({ a, b, r: 0.055, low, hips: [0.212, 0.146], k: 0.045 });
      return { body, band: layer(body, 0.0035, (x, y, z) => Math.abs(y - 0.822) - 0.024, 0.003) };
    });
    pantsMesh(g, key, kit.body, spandex(item.color, 0.1));
    pantsMesh(g, `${key}|band`, kit.band, spandex(hex(item.color, 0.86), 0.06));
  },

  // Джинсы клёш: высокая посадка, в обтяжку до колена, от колена - широкий
  // клёш почти до пола, носок обуви выглядывает. Вытерты на бёдрах и
  // коленях; горчичная строчка, пуговица, шлёвки, карманы. В высокую обувь
  // заправлены - тогда ниже колена прямые
  flares(g, item, skin, low) {
    const key = `flares|${low}`;
    const flare = !low;
    const kit = cached(`kit|${key}`, () => {
      const a = smoothCurve(flare ? [[0.165, 0.118], [0.24, 0.108], [0.33, 0.094], [0.45, 0.082], [0.52, 0.08], [0.62, 0.086], [0.75, 0.094], [0.85, 0.096]]
        : [[0.3, 0.088], [0.45, 0.084], [0.52, 0.082], [0.62, 0.086], [0.75, 0.094], [0.85, 0.096]]);
      const b = smoothCurve(flare ? [[0.165, 0.145], [0.24, 0.132], [0.33, 0.114], [0.45, 0.096], [0.52, 0.094], [0.62, 0.1], [0.75, 0.107], [0.85, 0.11]]
        : [[0.3, 0.102], [0.45, 0.098], [0.52, 0.096], [0.62, 0.1], [0.75, 0.107], [0.85, 0.11]]);
      const cx = smoothCurve(flare ? [[0.165, 0.122], [0.45, 0.112], [0.85, 0.11]] : [[0.3, 0.11], [0.85, 0.11]]);
      const body = pantsField({ a, b, cx, r: 0.06, from: flare ? 0.165 : 0.25, low, hips: [0.232, 0.155] });
      const band = layer(body, 0.0035, (x, y, z) => Math.abs(y - 0.822) - 0.024, 0.003);
      const hem = flare ? [-1, 1].map((s) => [...Array(40).keys()].map((i) => onLeg(body, cx(0.185), 0.185, (i / 40) * Math.PI * 2, s, 0.001)).filter(Boolean)) : [];
      return {
        a, cx, body, band, hem,
        fly: frontPoints(body, [[0.03, 0.8], [0.03, 0.755], [0.024, 0.727], [0.01, 0.712], [-0.004, 0.708]]),
        pockets: [-1, 1].map((s) => frontPoints(body, [[0.112, 0.802], [0.124, 0.78], [0.15, 0.758], [0.2, 0.745]].map(([x, y]) => [s * x, y]))),
        backs: [-1, 1].map((s) => frontPoints(body, [[0.05, 0.795], [0.15, 0.795], [0.148, 0.735], [0.1, 0.712], [0.052, 0.735], [0.05, 0.795]].map(([x, y]) => [s * x, y]), 0.0015, 1)),
        loops: [0.55, 1.6, 2.65].flatMap((t) => [-1, 1].map((s) => {
          const p = onSurface(band, [Math.sin(t) * s * 0.45, 0.822, Math.cos(t) * 0.45], [-Math.sin(t) * s, 0, -Math.cos(t)], 0.002);
          return p && [...p, Math.atan2(Math.sin(t) * s, Math.cos(t))];
        })).filter(Boolean),
        button: onSurface(band, [0, 0.822, 0.45], [0, 0, -1], 0.003),
      };
    });
    const denim = item.color || '#6d8db5';
    pantsMesh(g, key, kit.body, paintMat(0.92), { paint: denimPaint(denim, kit.a, kit.cx, 0.55), tint: denim });
    pantsMesh(g, `${key}|band`, kit.band, mat(hex(denim, 0.92), { rough: 0.92 }));
    const thread = mat(THREAD, { rough: 0.7 });
    piping(g, `flares-fly|${key}`, kit.fly, 0.0022, thread);
    kit.pockets.forEach((line, i) => piping(g, `flares-pocket|${key}|${i}`, line, 0.0028, mat(hex(denim, 0.6), { rough: 0.9 })));
    kit.backs.forEach((line, i) => piping(g, `flares-back|${key}|${i}`, line, 0.0022, thread));
    kit.hem.forEach((ring, i) => piping(g, `flares-hem|${i}`, ring, 0.0022, thread, true));
    for (const [x, y, z, turn] of kit.loops) box(g, 0.012, 0.05, 0.007, mat(hex(denim, 0.92), { rough: 0.92 }), x, y, z, 0.003).rotation.y = turn;
    if (kit.button) {
      const button = cylinder(g, 0.013, 0.013, 0.006, mat('#b9a27a', { metal: 0.7, rough: 0.3 }), ...kit.button, 14);
      button.rotation.x = Math.PI / 2;
    }
  },

  // Неоновые техно-джинсы к техно-куртке: тёмные, свободные в бёдрах и
  // сужаются к манжетам. Светятся боковые швы, вставки на коленях, молнии
  // карманов на бёдрах, пряжка ремня; на ремне - свисающая стропа
  neon_jeans(g, item, skin, low) {
    const key = `neonjeans|${low}`;
    const kit = cached(`kit|${key}`, () => {
      const a = smoothCurve([[0.25, 0.079], [0.31, 0.08], [0.36, 0.083], [0.5, 0.09], [0.65, 0.096], [0.85, 0.098]]);
      const b = smoothCurve([[0.25, 0.089], [0.31, 0.09], [0.36, 0.094], [0.5, 0.104], [0.65, 0.11], [0.85, 0.112]]);
      const cx = () => 0.11;
      const body = pantsField({ a, b, r: 0.055, low, hips: [0.228, 0.153] });
      const bottom = Math.max(0.25, low);
      // Карман и всё, что на штанине, - не ниже её края (в сапоге его не видно)
      const pocket = layer(body, 0.005, (x, y, z) => Math.max(Math.abs(y - 0.635) - 0.065, Math.abs(z) - 0.052, 0.135 - Math.abs(x), bottom + 0.004 - y), 0.004);
      const leg = (s, y0, y1, angle, count = 14) => [...Array(count).keys()].map((i) => onLeg(body, 0.11, mix(y0, y1, i / (count - 1)), angle, s, 0.0015)).filter(Boolean);
      return {
        a, cx, body, pocket,
        cuffs: low ? null : layer(body, 0.0045, (x, y, z) => y - 0.305, 0.003),
        band: layer(body, 0.004, (x, y, z) => Math.abs(y - 0.822) - 0.024, 0.003),
        seams: [-1, 1].map((s) => leg(s, 0.795, Math.max(0.315, bottom + 0.012), Math.PI / 2)),
        // Шов спереди прерывается вставкой на колене
        fronts: [-1, 1].flatMap((s) => (bottom > 0.44 ? [[0.7, Math.max(0.33, bottom + 0.012)]] : [[0.7, 0.547], [0.469, Math.max(0.33, bottom + 0.012)]])
          .map(([y0, y1]) => leg(s, y0, y1, 0.28, Math.max(4, Math.round((y0 - y1) / 0.025))))),
        knees: bottom > 0.44 ? [] : [-1, 1].flatMap((s) => [[0.468, 1], [0.548, -1]].map(([y0, k]) => [...Array(9).keys()].map((i) => {
          const t = (i / 8) * 2 - 1;
          return onLeg(body, 0.11, y0 + k * 0.022 * t * t, t * 1.05, s, 0.0015);
        }).filter(Boolean))),
        zips: [-1, 1].map((s) => [[0.684, 0.042], [0.635, 0.004], [0.586, -0.034]].map(([y, z]) => onSurface(pocket, [s * 0.45, y, z], [-s, 0, 0], 0.0015)).filter(Boolean)),
        strap: [[0.163, 0.8], [0.172, 0.75], [0.18, 0.69], [0.186, 0.63], [0.19, 0.58]].filter(([, y]) => y >= bottom + 0.06)
          .map(([x, y]) => onSurface(body, [x, y, 0.45], [0, 0, -1], 0.004)).filter(Boolean),
        buckle: onSurface(body, [0, 0.822, 0.45], [0, 0, -1], 0.008),
      };
    });
    const dark = item.color || '#1c1a25';
    const violet = glow(item.accent || '#c45cff', 1.6), pink = glow(item.trim || '#ff4fa3', 1.6);
    pantsMesh(g, key, kit.body, paintMat(0.8), { paint: denimPaint(dark, kit.a, kit.cx, 0.35), tint: dark });
    pantsMesh(g, `${key}|band`, kit.band, mat(hex(dark, 0.8), { rough: 0.6 }));
    pantsMesh(g, `${key}|pocket`, kit.pocket, mat(hex(dark, 1.12), { rough: 0.7 }));
    if (kit.cuffs) pantsMesh(g, `${key}|cuffs`, kit.cuffs, mat(hex(dark, 0.85), { rough: 0.95 }));
    kit.seams.forEach((line, i) => piping(g, `neonjeans-seam|${key}|${i}`, line, 0.0034, violet));
    kit.fronts.forEach((line, i) => piping(g, `neonjeans-front|${key}|${i}`, line, 0.0024, violet));
    kit.knees.forEach((line, i) => piping(g, `neonjeans-knee|${key}|${i}`, line, 0.003, pink));
    kit.zips.forEach((line, i) => piping(g, `neonjeans-zip|${key}|${i}`, line, 0.003, pink));
    if (kit.strap.length > 1) {
      const strap = place(g, ribbon(`neonjeans-strap|${key}`, kit.strap, 0.018, 0.005, (p) => [0, 0, 1]), mat('#141219', { rough: 0.6 }));
      strap.castShadow = false;
      const end = kit.strap[kit.strap.length - 1];
      box(g, 0.022, 0.026, 0.008, pink, end[0], end[1] - 0.012, end[2] + 0.002, 0.003);
    }
    if (kit.buckle) box(g, 0.05, 0.034, 0.012, violet, ...kit.buckle, 0.006);
  },

  // Шуршащие штаны 90-х к олимпийке: блестящий нейлон, широкие, на
  // резинке у щиколоток (над ней штанина собирается складками). На голенях
  // - тот же шеврон, что на олимпийке: бирюзовая, белая и коралловая
  // полосы остриём вниз; по бокам - белый кант
  shellsuit(g, item, skin, low) {
    const key = `shellsuit|${low}`;
    const kit = cached(`kit|${key}`, () => {
      const a = smoothCurve([[0.25, 0.074], [0.285, 0.075], [0.315, 0.09], [0.37, 0.1], [0.5, 0.104], [0.65, 0.106], [0.85, 0.106]]);
      const b = smoothCurve([[0.25, 0.084], [0.285, 0.085], [0.315, 0.102], [0.37, 0.114], [0.5, 0.12], [0.65, 0.122], [0.85, 0.12]]);
      const bunch = (x, y) => 0.0045 * Math.sin(y * 95) * smoothStep(0.45, 0.33, y) * smoothStep(0.3, 0.33, y);
      const body = pantsField({ a, b, cx: () => 0.115, r: 0.06, low, hips: [0.236, 0.158], bulge: low ? null : bunch });
      const zig = (x, z) => (2 / Math.PI) * Math.asin(Math.abs(Math.sin(Math.atan2(Math.abs(x) - 0.115, z))));
      const bottom = Math.max(0.25, low);
      // Полоса шеврона - не ниже края штанины (в сапоге её не видно)
      const band = (lo, hi) => layer(body, 0.0025, (x, y, z) => {
        const c = 0.47 + 0.07 * zig(x, z);
        return Math.max(c + lo - y, y - c - hi, bottom + 0.003 - y);
      }, 0.002);
      return {
        body,
        teal: band(0.009, 0.049), white: band(-0.005, 0.009), coral: band(-0.045, -0.005),
        cuffs: low ? null : layer(body, 0.004, (x, y, z) => y - 0.292, 0.003),
        band: layer(body, 0.004, (x, y, z) => Math.abs(y - 0.822) - 0.026, 0.003),
        piping: [-1, 1].map((s) => [...Array(14).keys()].map((i) => onLeg(body, 0.115, mix(0.795, Math.max(0.3, bottom + 0.012), i / 13), Math.PI / 2, s, 0.0015)).filter(Boolean)),
      };
    });
    const purple = item.color || '#5b2fb0';
    const nylon = { rough: 0.42, metal: 0.04 };
    pantsMesh(g, key, kit.body, mat(purple, nylon));
    // Полосы - мельче сеткой, чтобы края были ровными
    const shins = { bounds: [-0.27, 0.3637, -0.215, 0.27, 0.6437, 0.215], cell: 0.005 };
    pantsMesh(g, `${key}|teal`, kit.teal, mat(item.accent || '#1fb5b0', nylon), shins);
    pantsMesh(g, `${key}|white`, kit.white, mat('#f7f3ea', nylon), shins);
    pantsMesh(g, `${key}|coral`, kit.coral, mat(item.trim || '#ff6f5e', nylon), shins);
    const rib = new THREE.Color(hex(purple, 0.86)), c = new THREE.Color();
    const ribs = { paint: (x, y, z) => c.copy(rib).multiplyScalar(0.9 + 0.1 * Math.sin(Math.atan2(Math.abs(x) - 0.115, z) * 22 + Math.sign(x))), tint: purple };
    pantsMesh(g, `${key}|band`, kit.band, paintMat(0.9), ribs);
    if (kit.cuffs) pantsMesh(g, `${key}|cuffs`, kit.cuffs, paintMat(0.9), ribs);
    kit.piping.forEach((line, i) => piping(g, `shellsuit-piping|${key}|${i}`, line, 0.003, mat('#f7f3ea', nylon)));
  },

  // Джинсовый комбинезон: шорты с подвёрнутыми отворотами, пуговицы на
  // боках; нагрудник с большим карманом и лямки с металлическими
  // застёжками ложатся поверх верха (overallsBib - когда верх уже надет)
  overalls(g, item, skin) {
    const kit = cached('kit|overalls', () => {
      const a = smoothCurve([[0.47, 0.104], [0.55, 0.102], [0.7, 0.1], [0.85, 0.1]]);
      const b = smoothCurve([[0.47, 0.118], [0.7, 0.114], [0.85, 0.114]]);
      const cx = () => 0.115;
      const body = pantsField({ a, b, cx, r: 0.06, from: 0.5, hips: [0.232, 0.158], waist: 0.845 });
      return {
        a, cx, body,
        cuffs: layer(body, 0.0085, (x, y, z) => Math.abs(y - 0.524) - 0.023, 0.006),
        pockets: [-1, 1].map((s) => frontPoints(body, [[0.112, 0.828], [0.122, 0.8], [0.15, 0.772], [0.205, 0.755]].map(([x, y]) => [s * x, y]))),
        seams: [-1, 1].map((s) => [...Array(8).keys()].map((i) => onLeg(body, 0.115, mix(0.81, 0.55, i / 7), Math.PI / 2, s, 0.0012)).filter(Boolean)),
        buttons: [-1, 1].map((s) => onLeg(body, 0.115, 0.8, Math.PI / 2, s, 0.003)).filter(Boolean),
      };
    });
    const denim = item.color || '#26252b';
    pantsMesh(g, 'overalls', kit.body, paintMat(0.9), { paint: denimPaint(denim, kit.a, kit.cx, 0.45), tint: denim });
    pantsMesh(g, 'overalls|cuffs', kit.cuffs, paintMat(0.9), { paint: denimPaint(hex(denim, 1.12), kit.a, kit.cx, 0.2), tint: denim });
    for (const s of [-1, 1]) box(g, 0.14, 0.32, 0.16, mat(skin), s * 0.11, 0.4, 0, 0.05);
    const thread = mat(hex(item.trim || '#8d8a93', 0.7), { rough: 0.8 });
    kit.pockets.forEach((line, i) => piping(g, `overalls-pocket|${i}`, line, 0.0028, mat(hex(denim, 0.55), { rough: 0.9 })));
    kit.seams.forEach((line, i) => piping(g, `overalls-seam|${i}`, line, 0.0018, thread));
    const metal = mat(item.accent || '#c9ccd3', { metal: 0.7, rough: 0.28 });
    for (const p of kit.buttons) {
      const button = cylinder(g, 0.014, 0.014, 0.006, metal, ...p, 14);
      button.rotation.z = Math.PI / 2;
    }
  },
});

// Верх, который носят поверх комбинезона: куртки, жилеты, пальто, накидки.
// Под ним нагрудника не видно - его и нет
const OVER_OVERALLS = new Set(['jacket', 'cloud', 'bomber', 'varsity', 'blazer', 'tuxedo', 'cardigan', 'utility', 'trench',
  'boa', 'knit_vest', 'neon', 'witch_robe', 'mantle', 'windbreaker', 'haori']);

// Где поверхность верха (уже надетого): спереди - сетка глубин под
// нагрудником (BIB_GRID клеток на сторону), по плечу - путь лямки. Лучами,
// раз на фасон верха
const BIB_GRID = 26;
function topSurface(upper) {
  const body = upper.parent;
  body.updateMatrixWorld(true);
  const arms = new Set();
  for (const arm of upper.userData.arms || []) arm.traverse((o) => arms.add(o));
  const meshes = [];
  upper.traverse((o) => { if (o.isMesh && !arms.has(o)) meshes.push(o); });
  const ray = new THREE.Raycaster(), o = new THREE.Vector3(), d = new THREE.Vector3();
  const cast = (from, dir) => {
    ray.set(body.localToWorld(o.set(...from)), d.set(...dir));
    const hit = ray.intersectObjects(meshes, false)[0];
    return hit ? body.worldToLocal(hit.point.clone()).toArray() : null;
  };
  const N = BIB_GRID;
  const xs = [...Array(N + 1).keys()].map((i) => -0.13 + (i * 0.26) / N);
  const ys = [...Array(N + 1).keys()].map((j) => 0.8 + (j * 0.3) / N);
  const raw = ys.map((y) => xs.map((x) => (cast([x, y, 0.6], [0, 0, -1]) || [0, 0, 0.15])[2]));
  // Нагрудник ложится плавно: над пуговицами и галстуком приподнят (самое
  // выпуклое рядом), но не повторяет каждую мелочь (среднее)
  const at = (j, i) => raw[Math.min(N, Math.max(0, j))][Math.min(N, Math.max(0, i))];
  const peak = raw.map((row, j) => row.map((z, i) => {
    let top = -1;
    for (let dj = -2; dj <= 2; dj++) for (let di = -2; di <= 2; di++) top = Math.max(top, at(j + dj, i + di));
    return top;
  }));
  const front = raw.map((row, j) => row.map((z, i) => {
    let sum = 0, count = 0;
    for (let dj = -1; dj <= 1; dj++) {
      for (let di = -1; di <= 1; di++) {
        sum += peak[Math.min(N, Math.max(0, j + dj))][Math.min(N, Math.max(0, i + di))];
        count++;
      }
    }
    return Math.max(peak[j][i] - 0.002, sum / count);
  }));
  const strap = [];
  for (const [x, y] of [[0.096, 1.07], [0.104, 1.12], [0.113, 1.17], [0.12, 1.21]]) strap.push(cast([x, y, 0.6], [0, 0, -1]) || [x, y, 0.15]);
  for (const z of [0.1, 0.05, 0, -0.05, -0.1]) strap.push(cast([0.124, 1.8, z], [0, -1, 0]) || [0.124, 1.25, z]);
  for (const [x, y] of [[0.12, 1.2], [0.113, 1.12], [0.104, 1.02], [0.096, 0.92], [0.09, 0.85]]) strap.push(cast([x, y, -0.6], [0, 0, 1]) || [x, y, -0.15]);
  return { xs, ys, front, strap };
}

// Нагрудник комбинезона item с карманом и лямки - поверх верха top
// (upper - его часть фигурки). Детали - в части низа lower
function overallsBib(lower, upper, item, top) {
  const style = top ? top.style : 'tshirt';
  if (OVER_OVERALLS.has(style)) return;
  const fit = cached(`bib-fit|${style}`, () => topSurface(upper));
  const { xs, ys, front } = fit;
  const N = BIB_GRID;
  const depth = (x, y) => {
    const fi = Math.min(N - 0.001, Math.max(0, ((x - xs[0]) / (xs[N] - xs[0])) * N));
    const fj = Math.min(N - 0.001, Math.max(0, ((y - ys[0]) / (ys[N] - ys[0])) * N));
    const i = Math.floor(fi), j = Math.floor(fj), u = fi - i, v = fj - j;
    return mix(mix(front[j][i], front[j][i + 1], u), mix(front[j + 1][i], front[j + 1][i + 1], u), v);
  };
  const denim = item.color || '#26252b';
  const lift = 0.0065;
  // Нагрудник: снизу шире, сверху уже; у пояса не ниже переда шорт
  const halfAt = (v) => mix(0.118, 0.096, v);
  const at = (u, v, extra = 0, inset = 0) => {
    const y = mix(0.805, 1.07, v), hw = halfAt(v) - inset;
    const x = mix(hw, -hw, u);
    return [x, y, Math.max(depth(x, y), 0.162 - 0.4 * (y - 0.805)) + lift + extra];
  };
  const bibShape = surface(`bib|${style}`, 16, 20, (u, v) => at(u, 1 - v));
  const tone = denimPaint(denim, () => 0.1, () => 0.0, 0.25);
  place(lower, cached(`bib-tint|${style}|${denim}`, () => paintVertices(bibShape.clone(), tone)), paintMat(0.9, 0.02, THREE.DoubleSide));
  // Край нагрудника - валик (толщина ткани) и строчка
  const outline = (inset, extra) => [
    ...[...Array(7).keys()].map((i) => at(0, i / 6, extra, inset)),
    ...[...Array(9).keys()].slice(1).map((i) => at(i / 8, 1, extra, inset)),
    ...[...Array(7).keys()].slice(1).map((i) => at(1, 1 - i / 6, extra, inset)),
  ];
  piping(lower, `bib-rim|${style}`, outline(0, 0), 0.0042, mat(hex(denim, 0.9), { rough: 0.9 }));
  const thread = mat(item.trim || '#8d8a93', { rough: 0.8 });
  piping(lower, `bib-stitch|${style}`, outline(0.011, 0.0012).filter((p) => p[1] > 0.815), 0.0016, thread);
  // Большой карман на груди
  const pocketAt = (u, v, extra = 0) => {
    const x = mix(0.058, -0.058, u), y = mix(0.9, 0.99, v);
    return [x, y, Math.max(depth(x, y), 0.162 - 0.4 * (y - 0.805)) + lift + 0.0045 + extra];
  };
  place(lower, surface(`bib-pocket|${style}`, 6, 6, (u, v) => pocketAt(u, 1 - v)), mat(hex(denim, 1.06), { rough: 0.9 }));
  const pocketRim = [[0, 0], [0, 1], [0.5, 1], [1, 1], [1, 0], [0.5, 0], [0, 0]].map(([u, v]) => pocketAt(u, v, 0.001));
  piping(lower, `bib-pocket-rim|${style}`, [...Array(25).keys()].map((i) => {
    const k = (i / 24) * 6, n = Math.min(5, Math.floor(k));
    const [a0, a1] = [pocketRim[n], pocketRim[n + 1]];
    return a0.map((value, axis) => mix(value, a1[axis], k - n));
  }), 0.0026, mat(hex(denim, 0.85), { rough: 0.9 }));
  piping(lower, `bib-pocket-stitch|${style}`, [[0.12, 0.94], [0.12, 0.12], [0.88, 0.12], [0.88, 0.94]].map(([u, v]) => pocketAt(u, v, 0.0012)), 0.0015, thread);
  // Лямки: от углов нагрудника через плечи к поясу сзади
  const metal = mat(item.accent || '#c9ccd3', { metal: 0.7, rough: 0.28 });
  const strapMat = mat(hex(denim, 1.05), { rough: 0.9 });
  const out = ([, y, z]) => [0, y - Math.min(1.16, Math.max(0.8, y)), z];
  for (const s of [-1, 1]) {
    const path = fit.strap.map(([x, y, z]) => {
      const n = out([x, y, z]), length = Math.hypot(...n) || 1;
      return [s * x, y + (n[1] / length) * 0.0075, z + (n[2] / length) * 0.0075];
    });
    path[0] = [s * 0.093, 1.058, at(s > 0 ? 0 : 1, 1)[2] + 0.004];
    place(lower, ribbon(`overalls-strap|${style}|${s}`, path, 0.038, 0.0055, out), strapMat);
    // Застёжка-крючок на углу нагрудника и пуговица под ней
    const corner = path[0];
    const hook = box(lower, 0.036, 0.03, 0.009, metal, corner[0], corner[1] + 0.006, corner[2] + 0.004, 0.005);
    hook.castShadow = false;
    const button = cylinder(lower, 0.011, 0.011, 0.006, metal, corner[0], corner[1] - 0.02, at(0.5, 0.95)[2] + 0.002, 12);
    button.rotation.x = Math.PI / 2;
    const end = path[path.length - 1];
    const backButton = cylinder(lower, 0.011, 0.011, 0.006, metal, end[0], end[1] + 0.005, end[2] - 0.004, 12);
    backButton.rotation.x = Math.PI / 2;
  }
}

// Обувь: каждая нога - своя группа (левая - зеркальная). bottom - что
// надето ниже пояса, lower - его часть фигурки: носки и голенища её обходят
function buildShoes(g, item, skin, bottom = null, lower = null) {
  const style = item ? item.style : 'sneakers';
  const make = SHOES[style] || SHOES.sneakers;
  const fits = new Map();
  const fit = (from, to) => {
    const key = `${from}|${to}`;
    if (!fits.has(key)) fits.set(key, legFit(lower, from, to));
    return fits.get(key);
  };
  let edge;
  const hem = () => (edge === undefined ? (edge = hemOf(lower)) : edge);
  for (const s of [-1, 1]) {
    const foot = new THREE.Group();
    foot.position.set(s * FOOT_X, SOLE, 0);
    foot.scale.x = s;
    g.add(foot);
    make(foot, item || { style: 'sneakers', color: '#f4f1ea', accent: '#e5484d' }, skin, { bottom, fit, hem, side: s });
  }
}

// ------------------------------------------------------------------ сборка

// Как вещи разных слотов уступают друг другу (см. выше) - для тестов
export const FIT = {
  covering: COVERING, crowning: CROWNING, tuck: HAT_TUCK, shaft: SHAFT, ears: EARS_HIDDEN, topEars: TOP_EARS,
  longPants: LONG_PANTS, dresses: DRESSES, openFront: OPEN_FRONT, hood: { ...HOOD, edge: (theta) => hoodEdge(theta) },
  kerchief: { ...KERCHIEF, edge: (theta) => kerchiefEdge(theta) }, brimDrop: (droop, r) => brimDrop(droop, r),
  // Лента красной банданы: правило, по которому она легла на причёску
  // (userData.band у убора), и где точка p относительно неё (bandLimit)
  band: (rule, p) => bandLimit(rule, p),
  overOveralls: OVER_OVERALLS,
};

// Платье (DRESSES) закрывает низ: что бы там ни было надето, этого не видно
export const hidesBottom = (top) => Boolean(top && DRESSES.has(top.style));
// Вещь видна почти во весь рост - на её картинке нужна вся фигурка, а не
// грудь или ноги: длинный верх (ниже бёдер) и комбинезон (низ с нагрудником)
export const isLong = (item) => Boolean(item && ((item.slot === 'top' && LONG_TOPS.has(item.style)) || (item.slot === 'bottom' && item.style === 'overalls')));

// Тело ниже головы: обувь, низ, верх, крылья, хвост. Платье вместо низа
// надевает свои ноги (dressLegs). Низ строится раньше обуви: носки и
// голенища обходят то, что на ногах. Длинный верх узнаёт, что надето ниже
// (обувь и низ), и обходит это - юбка и голенища не протыкают полы
function buildBody(body, items, skin) {
  const bottom = dressLegs(items.top) || items.bottom;
  const shoes = part(body, 'shoes'), lower = part(body, 'bottom'), upper = part(body, 'top');
  buildBottom(lower, bottom, skin, items.shoes, items.tail);
  buildShoes(shoes, items.shoes, skin, bottom, lower);
  let points = null;
  buildTop(upper, items.top, skin, () => points || (points = pointsOf(shoes, lower)));
  // Нагрудник комбинезона ложится поверх верха - когда верх уже надет
  if (bottom && bottom.style === 'overalls') overallsBib(lower, upper, bottom, items.top);
  // Руки - у всей фигурки: ими машет продавец
  body.userData.arms = upper.userData.arms;
  if (items.wings) buildWings(body, items.wings);
  if (items.tail) buildTail(body, items.tail);
}

// look - {слот: id предмета}
export function buildFigure(wardrobe, look) {
  const items = wardrobe.resolve(look);
  const colors = {
    skin: items.skin ? items.skin.color : '#eec1a0',
    eye: items.eye_color ? items.eye_color.color : '#6b4226',
    hair: items.hair_color ? items.hair_color.color : '#6e4228',
  };
  const body = new THREE.Group();
  body.position.y = -SOLE;
  buildBody(body, items, colors.skin);
  buildHead(body, items, colors);
  const g = new THREE.Group();
  g.add(body);
  // Глаза (закрыть, моргать) - у всей фигурки, см. setEyesClosed
  Object.assign(g.userData, body.userData, { figure: true });
  return g;
}

// Манекен для лавки: гладкая фигурка без лица и волос, а на ней - одна
// вещь (товар). Цвет кожи, глаз или волос показан на самом манекене:
// кожа - его цветом, глаза - лицом, волосы - короткой стрижкой
export const MANNEQUIN_COLOR = '#efe6da';

export function buildMannequin(wardrobe, itemId) {
  const item = wardrobe.byId.get(itemId) || null;
  const look = {};
  for (const slot of wardrobe.slots) look[slot.id] = null;
  if (item) look[item.slot] = item.id;
  const items = wardrobe.resolve(look);
  const slot = item ? item.slot : '';
  const skin = items.skin ? items.skin.color : MANNEQUIN_COLOR;
  const colors = {
    skin,
    eye: items.eye_color ? items.eye_color.color : '#6b4226',
    hair: items.hair_color ? items.hair_color.color : '#6e4228',
  };
  const face = ['eyes', 'nose', 'eye_color'].includes(slot);
  const hair = ['hair', 'hair_color'].includes(slot);
  const bare = { style: 'bare', color: skin };
  const body = new THREE.Group();
  body.position.y = -SOLE;
  buildBody(body, { ...items, shoes: items.shoes || bare, bottom: items.bottom || bare, top: items.top || bare }, skin);
  buildHead(body, {
    ...items,
    eyes: items.eyes || { style: face ? 'round' : 'none' },
    nose: items.nose || (face ? null : { style: 'none' }),
    hair: items.hair || { style: hair ? 'short' : 'bald' },
  }, colors);
  const g = new THREE.Group();
  g.add(body);
  Object.assign(g.userData, body.userData, { figure: true, mannequin: true });
  return g;
}

// Куда фигурка смотрит, если смотреть на неё из угла комнаты:
// к зрителю, от зрителя, вправо и влево по экрану
export const FACING = {
  down: Math.PI / 4,
  up: -Math.PI * 3 / 4,
  right: Math.PI * 3 / 4,
  left: -Math.PI / 4,
};

// ------------------------------------------------------------------ живая фигурка

// Закрыть или открыть глаза: сон, моргание
export function setEyesClosed(model, closed) {
  if (!model || !model.userData.closeEyes || model.userData.eyesClosed === closed) return;
  model.userData.eyesClosed = closed;
  model.userData.closeEyes(closed);
}

// Глаза светятся цветом color, k - насколько ярко (0 - не светятся).
// Так в мини-игре горят глаза двойника из ложной комнаты
export function setEyesGlow(model, color, k) {
  const face = model && model.userData.face;
  if (!face) return;
  const material = face.material;
  if (!material.emissiveMap) {
    material.emissiveMap = eyesGlowTexture(model.userData.eyes || 'round');
    material.needsUpdate = true;
  }
  material.emissive.set(color);
  material.emissiveIntensity = k;
}

// Дыхание: фигурка чуть вытягивается вверх и снова оседает - совсем
// немного, чтобы не стояла неживой. Центр - у ног, ноги на месте.
// Те же числа - у картинки фигурки в виджете мини-игры
// (obs_widgets/minimap/style.css, @keyframes breathe)
export const BREATH = { period: 2.4, stretch: 0.022, squash: 0.013 };

export function breathe(model, time, scale = 1) {
  const s = Math.sin((time / BREATH.period) * Math.PI * 2);
  const across = scale * (1 - BREATH.squash * s);
  model.scale.set(across, scale * (1 + BREATH.stretch * s), across);
}

// Моргание: раз в несколько секунд глаза закрываются на мгновение.
// update() - каждый кадр, time - в секундах
export class Blinker {
  constructor() {
    this.next = 1.5 + Math.random() * 2;
  }

  update(model, time) {
    if (!model || !model.userData.blinks) return;
    if (time > this.next + 0.14) this.next = time + 2.6 + Math.random() * 3.4;
    setEyesClosed(model, time >= this.next);
  }
}
