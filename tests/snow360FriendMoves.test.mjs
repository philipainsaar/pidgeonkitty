import test from "node:test";
import assert from "node:assert/strict";
import { AnimationClip, Bone, Group, PerspectiveCamera, Quaternion, QuaternionKeyframeTrack, Vector3 } from "three";
import { createAntennaSpring } from "../components/snow360AntennaSpring.js";
import { createSnow360RiderAnimator } from "../components/snow360RiderAnimator.js";
import { applyPoseLayers, setArmEase, undoPoseLayers } from "../components/snow360PoseLayers.js";
import { createFriendMoments, isGreatRun, STUDIO_MOMENTS } from "../components/snow360FriendMoments.js";
import { finishFrame, placeFinishCamera, planFinish } from "../components/snow360FinishCamera.js";

const bone = (name, position, parent) => {
  const made = new Bone();
  made.name = name;
  made.position.fromArray(position);
  parent.add(made);
  return made;
};

/** A friend with a head and two antennae: left ones at -x, +z is the front. */
function friend() {
  const character = new Group();
  const head = bone("Head", [0, 1.2, 0], character);
  for (const [side, x] of [["L", -0.12], ["R", 0.12]]) {
    bone(`ACATX_Antenna_${side}_Tip`, [0, 0.19, 0], bone(`ACATX_Antenna_${side}_Base`, [x, 0.12, 0.05], head));
  }
  return { character, head };
}

/** Lets a friend follow `place(t)` and returns how far its left stalk leans forwards and to the right over time. */
function ride(place, { fps = 60, seconds = 3 } = {}) {
  const { character } = friend();
  const spring = createAntennaSpring(character);
  const [left] = spring.antennae;
  const lean = [];
  for (let i = 0; i <= seconds * fps; i++) {
    character.position.fromArray(place(i / fps));
    spring.undo();
    spring.follow(1 / fps);
    const up = left.up.clone().applyQuaternion(left.base.quaternion);
    lean.push({ t: i / fps, right: up.x, front: up.z });
  }
  return lean;
}
const most = (lean, axis) => Math.max(...lean.map((one) => Math.abs(one[axis])));

test("antennae stay still at a steady speed, however fast", () => {
  const lean = ride((t) => [3 * t, -2 * t, -21 * t]);
  assert.ok(most(lean, "right") < 1e-6 && most(lean, "front") < 1e-6);
});

test("antennae nod forwards on a landing and come to rest", () => {
  const lean = ride((t) => [0, t < 1 ? 6 - 6 * t : 0, 0]);
  const first = lean.find(({ t }) => t > 1.03);
  assert.ok(first.front > 0.1, `nods forwards: ${first.front}`);
  assert.ok(Math.abs(lean.at(-1).front) < 0.02, `rests again: ${lean.at(-1).front}`);
});

test("antennae lag behind in a turn, but not far outwards where the ears are", () => {
  const turn = (way) => ride((t) => [t < 1 ? 0 : way * 6 * (t - 1), 0, 0]);
  const right = turn(1).find(({ t }) => t > 1.05).right;
  const left = turn(-1).find(({ t }) => t > 1.05).right;
  assert.ok(right < -0.05, `lags to the left: ${right}`);
  assert.ok(left > 0.2, `the left one swings further inwards: ${left}`);
  assert.ok(Math.min(...turn(1).slice(0, 80).map((one) => one.right)) > -0.17, "outwards it is held back");
});

test("bumpy snow hardly moves the antennae", () => {
  const lean = ride((t) => [0, 0.05 * Math.sin(20 * t), -20 * t]);
  assert.ok(most(lean, "front") < 0.12 && most(lean, "right") < 0.12);
});

test("antennae swing the same at every frame rate", () => {
  const land = (t) => [0, t < 1 ? 6 - 6 * t : 0, 0];
  const peaks = [30, 60, 144].map((fps) => most(ride(land, { fps }), "front"));
  assert.ok(Math.max(...peaks) - Math.min(...peaks) < 0.06, peaks.join());
});

test("a friend without antennae simply has no spring", () => {
  assert.equal(createAntennaSpring(new Group()), null);
});

test("the animator takes the swing back before the next pose", () => {
  const { character } = friend();
  const base = character.getObjectByName("ACATX_Antenna_L_Base");
  const tip = character.getObjectByName("ACATX_Antenna_L_Tip");
  const animator = createSnow360RiderAnimator(character, [new AnimationClip("Still", 1, [
    new QuaternionKeyframeTrack("Head.quaternion", [0], [0, 0, 0, 1]),
  ])]);
  animator.setPose("Still");
  for (let i = 0; i < 200; i++) {
    character.position.y = Math.abs(Math.sin(i / 12));
    animator.update(1 / 60);
    assert.ok(base.quaternion.angleTo(new Quaternion()) < 1e-6, "nothing piles up");
    assert.ok(Math.abs(tip.position.y - 0.19) < 1e-9);
    animator.swing(1 / 60);
  }
  animator.reset();
  assert.ok(base.quaternion.angleTo(new Quaternion()) < 1e-6);
  animator.dispose();
});

test("clothes hold an arm back only in the moves that need it, and give it back", () => {
  const character = new Group();
  const arm = bone("Bone_013", [0.3, 0.8, 0], character);
  const swung = new Quaternion().setFromAxisAngle(new Vector3(0, 0, 1), 1);
  const idle = [{ name: "Bone_013", holds: true, q: new Quaternion(), p: new Vector3(0.3, 0.8, 0), out: null, forward: null }];
  arm.quaternion.copy(swung);
  setArmEase(character, { both: { Dance_Happy: 0.5 }, holding: {}, idle });
  applyPoseLayers(character, [["Dance_Happy", 1]]);
  assert.ok(Math.abs(arm.quaternion.angleTo(new Quaternion()) - 0.5) < 1e-6);
  undoPoseLayers(character);
  assert.ok(arm.quaternion.angleTo(swung) < 1e-6);
  applyPoseLayers(character, [["Run", 1]]);
  assert.ok(arm.quaternion.angleTo(swung) < 1e-6);
  setArmEase(character, null);
});

/** The moves a friend starts within `seconds`, as [time, move]. */
function watch(moments, seconds, onFrame = () => {}) {
  const started = [];
  let last = null;
  for (let i = 0; i < seconds * 60; i++) {
    onFrame(i / 60, moments);
    const { move, id } = moments.update(1 / 60);
    if (`${move}${id}` !== last) started.push([i / 60, move]);
    last = `${move}${id}`;
  }
  return started;
}

test("a friend gets sleepy only when nobody is there, and waves when somebody comes back", () => {
  const quiet = watch(createFriendMoments(() => 3, STUDIO_MOMENTS), 60);
  const yawn = quiet.find(([, move]) => move === "Sleepy_Yawn");
  assert.ok(yawn[0] >= 40 && yawn[0] <= 46, `yawns after a while: ${yawn[0]}`);
  const busy = watch(createFriendMoments(() => 3, STUDIO_MOMENTS), 120, (t, moments) => { if (t % 20 === 0) moments.wake(); });
  assert.ok(busy.every(([, move]) => move === "Idle_Breathe"));
  let woken = false;
  const back = watch(createFriendMoments(() => 3, STUDIO_MOMENTS), 60, (t, moments) => {
    if (!woken && t > yawn[0] + 1) { woken = true; moments.wake(); }
  });
  assert.equal(back[back.findIndex(([, move]) => move === "Sleepy_Yawn") + 1][1], "Wave_Hello");
});

test("a special move starts at once and again when asked twice", () => {
  const moments = createFriendMoments((move) => (move === "Unknown" ? undefined : 2));
  moments.play("Happy_Twirl");
  const first = moments.update(1 / 60);
  assert.equal(first.move, "Happy_Twirl");
  moments.play("Happy_Twirl");
  const second = moments.update(1 / 60);
  assert.equal(second.move, "Happy_Twirl");
  assert.notEqual(first.id, second.id);
  moments.play("Unknown");
  assert.equal(moments.update(1 / 60).move, "Idle_Breathe", "a move this friend can't do is skipped");
});

test("only a good run is cheered", () => {
  const run = (peakScore, best) => isGreatRun({ gameMode: "standard", peakScore, coins: 0 }, best);
  assert.equal(run(3000, 0), false, "the first little run is no record to cheer");
  assert.equal(run(4500, 3000), true);
  assert.equal(run(4500, 9000), false);
  assert.equal(run(13000, 20000), true);
  assert.equal(isGreatRun({ gameMode: "token", peakScore: 10, coins: 41 }, 999), true);
  assert.equal(isGreatRun({ gameMode: "token", peakScore: 10, coins: 5 }, 0), false);
});

test("the game-over picture shows the whole friend in its part of the screen", () => {
  for (const [width, height, x, y] of [[1366, 700, 0.25, 0.5], [1920, 1080, 0.25, 0.5], [375, 812, 0.5, 0.17], [768, 1024, 0.5, 0.17]]) {
    for (const rider of [{ x: 4, z: -200 }, { x: -7, z: -900 }]) {
      const plan = planFinish(rider, finishFrame(width, height), [{ x: rider.x + 3, z: rider.z + 2, size: 1 }], 30);
      const camera = new PerspectiveCamera(50, width / height, 0.1, 500);
      const feet = new Vector3(rider.x, 1, rider.z);
      placeFinishCamera(camera, plan, feet, () => 0);
      camera.updateMatrixWorld(true);
      const seen = (up) => feet.clone().add(new Vector3(0, up, 0)).project(camera);
      const middle = seen(1.37);
      assert.ok(Math.abs((middle.x + 1) / 2 - x) < 0.05 && Math.abs((1 - middle.y) / 2 - y) < 0.05, `${width}x${height}`);
      for (const up of [0, 2.6]) assert.ok(Math.abs(seen(up).y) < 1, `${width}x${height}: head and feet are in the picture`);
      assert.ok(Math.sign(camera.position.x - rider.x) === plan.side);
    }
  }
  assert.equal(finishFrame(560, 480), null, "no room: the results stay as they were");
});
