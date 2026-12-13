import { gsap } from "gsap";
import { Observer } from "gsap/Observer.js";
import { STATIONS } from "../world/Scene.js";



const WHEEL_STEP = 46;
const DRAG_STEP = 70;
const MIN_FLING = 260;
const MAX_FLING = 1500;

gsap.registerPlugin(Observer);

export class NavEngine {
  constructor(scene, { onChange = () => {}, onArrive = () => {} } = {}) {
    this.scene = scene;
    this.onChange = onChange;
    this.onArrive = onArrive;
    this.index = 0;
    this.reducedMotion = scene.reducedMotion || false;
    this.fromIndex = 0;
    this.toIndex = 0;
    this.t = 0;
    this.moving = false;
    this.pending = 0;
    this.dragging = false;
    this.pointerStart = null;
    this.lastMove = 0;
    this.velocity = 0;
    this.wheelAccum = 0;
    this.wheelLock = 0;
    this._tween = null;
    this._observer = null;
    this._wheelObserver = null;
    this._keyHandler = this._onKeyDown.bind(this);
    this._bound = false;
    this._bind();
  }

  _bind() {
    if (this._bound) return;
    this._bound = true;
    this._wheelObserver = Observer.create({
      target: window,
      type: "wheel",
      preventDefault: true,
      ignoreCheck: (event) => Boolean(event.target?.closest?.("[data-no-nav]")),
      onWheel: (self) => {
        const delta = Math.abs(self.deltaY) >= Math.abs(self.deltaX) ? self.deltaY : self.deltaX;
        if (!delta) return;
        this.wheelAccum += delta;
        if (this.wheelAccum > WHEEL_STEP && performance.now() > this.wheelLock) {
          this.wheelLock = performance.now() + 220;
          this.wheelAccum = 0;
          this.requestStep(delta > 0 ? 1 : -1);
        } else if (this.wheelAccum < -WHEEL_STEP && performance.now() > this.wheelLock) {
          this.wheelLock = performance.now() + 220;
          this.wheelAccum = 0;
          this.requestStep(delta < 0 ? -1 : 1);
        }
      },
    });

    const canvas = this.scene.container?.querySelector("canvas");
    this._observer = canvas ? Observer.create({
      target: canvas,
      type: "pointer,touch",
      dragMinimum: 8,
      ignoreCheck: (event) => Boolean(event.target?.closest?.("[data-no-nav]")),
      onPress: () => {
        this.dragging = true;
        this.pointerStart = { x: this._observer.x, y: this._observer.y };
        this.lastMove = performance.now();
        this.velocity = 0;
        this._tween?.kill();
        this.moving = false;
        this.scene.container.classList.add("is-dragging");
      },
      onDrag: (self) => {
        const now = performance.now();
        const dx = self.deltaX;
        const dy = self.deltaY;
        const dominant = Math.abs(dx) >= Math.abs(dy) * 0.85;
        if (!dominant) return;
        const step = dx / Math.max(260, this.scene.width * 0.9);
        this._scrubBy(step);
        const dt = Math.max(16, now - this.lastMove);
        this.velocity = THREE_Lerp(this.velocity, dx / dt, 0.35);
        this.lastMove = now;
      },
      onRelease: (self, isDragNotClick) => {
        this.dragging = false;
        this.scene.container.classList.remove("is-dragging");
        if (!isDragNotClick) return;
        const projected = this.velocity * 130;
        if (Math.abs(projected) > MIN_FLING) {
          const dir = projected > 0 ? 1 : -1;
          this.requestStep(dir, { velocity: Math.min(MAX_FLING, Math.abs(projected)) });
        } else {
          this.snapToNearest();
        }
      },
    }) : null;

    window.addEventListener("keydown", this._keyHandler);
  }

  disable() {
    this._wheelObserver?.destroy?.();
    this._observer?.destroy?.();
    this._wheelObserver = null;
    this._observer = null;
    window.removeEventListener("keydown", this._keyHandler);
    this._bound = false;
  }

  enable() {
    if (!this._bound) this._bind();
  }

  _scrubBy(step) {
    const from = this.fromIndex;
    const to = this.toIndex;
    const next = Math.min(1, Math.max(0, this.t + step));
    this.t = next;
    this.scene.scrub(STATIONS[from].id, STATIONS[to].id, next);
    this.onChange(this.state());
  }

  snapToNearest() {
    if (this.t <= 0.12) this._finish(0);
    else if (this.t >= 0.88) this._finish(1);
    else {
      const nearest = this.t < 0.5 ? 0 : 1;
      this._animateTo(nearest, 0.75);
    }
  }

  _animateTo(target, t, velocity = 0) {
    const from = this.fromIndex;
    const to = this.toIndex;
    const distance = Math.abs(target - t);
    const duration = Math.min(1.2, Math.max(0.35, distance * 1.1 - Math.abs(velocity) * 0.00012));
    const proxy = { value: t };
    this._tween?.kill();
    this._tween = gsap.to(proxy, {
      value: target,
      duration,
      ease: "cubic-bezier(0.22, 1, 0.36, 1)",
      onUpdate: () => {
        this.t = proxy.value;
        this.scene.scrub(STATIONS[from].id, STATIONS[to].id, this.t);
        this.onChange(this.state());
      },
      onComplete: () => this._finish(target),
    });
  }

  _finish(target) {
    const from = this.fromIndex;
    const to = this.toIndex;
    const destination = target > 0.5 ? to : from;
    this.scene.setStation(STATIONS[destination].id, { instant: true });
    this.index = destination;
    this.fromIndex = destination;
    this.toIndex = destination;
    this.t = 0;
    this.moving = false;
    this.onChange(this.state());
    this.onArrive(destination);
    if (this.pending) {
      const direction = Math.sign(this.pending);
      this.pending = 0;
      if (direction) this.requestStep(direction);
    }
  }

  requestStep(direction, { velocity = 0 } = {}) {
    if (!direction) return;
    if (this.moving) {
      this.pending += direction;
      return;
    }
    const target = Math.min(STATIONS.length - 1, Math.max(0, this.index + direction));
    if (target === this.index) return;
    if (this.reducedMotion) { this.setIndex(target); return; }
    this.fromIndex = this.index;
    this.toIndex = target;
    this.t = 0;
    this.moving = true;
    this.pending = 0;
    const distance = Math.abs(STATIONS[target].camera[0] - STATIONS[this.index].camera[0]) +
      Math.abs(STATIONS[target].camera[2] - STATIONS[this.index].camera[2]) * 0.5;
    const duration = Math.min(2.3, Math.max(0.95, distance / 11 + Math.abs(velocity) * 0.00018));
    this._tween?.kill();
    const proxy = { value: 0 };
    this._tween = gsap.to(proxy, {
      value: 1,
      duration,
      ease: "cubic-bezier(0.62, 0, 0.38, 1)",
      onUpdate: () => {
        this.t = proxy.value;
        this.scene.scrub(STATIONS[this.fromIndex].id, STATIONS[this.toIndex].id, this.t);
        this.onChange(this.state());
      },
      onComplete: () => this._finish(1),
    });
  }

  _onKeyDown(event) {
    if (event.defaultPrevented || event.metaKey || event.ctrlKey || event.altKey) return;
    const tag = document.activeElement?.tagName;
    if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
    if (document.activeElement?.closest?.("[data-no-nav]")) return;
    if (document.querySelector("[data-modal-open]")) return;
    switch (event.key) {
      case "ArrowRight":
      case "ArrowDown":
      case "PageDown":
      case " ":
        event.preventDefault();
        this.requestStep(1);
        break;
      case "ArrowLeft":
      case "ArrowUp":
      case "PageUp":
        event.preventDefault();
        this.requestStep(-1);
        break;
      case "Home":
        event.preventDefault();
        this.requestStep(-this.index);
        break;
      case "End":
        event.preventDefault();
        this.requestStep(STATIONS.length - 1 - this.index);
        break;
      default:
        break;
    }
  }

  goTo(index, { duration = 1.5 } = {}) {
    const target = Math.min(STATIONS.length - 1, Math.max(0, index));
    if (target === this.index && !this.moving) return;
    if (this.reducedMotion) { this.setIndex(target); return; }
    this._tween?.kill();
    this.fromIndex = this.index;
    this.toIndex = target;
    this.t = 0;
    this.moving = true;
    this.pending = 0;
    const proxy = { value: this.t };
    this._tween = gsap.to(proxy, {
      value: 1,
      duration: Math.max(0.7, duration),
      ease: "cubic-bezier(0.62, 0, 0.38, 1)",
      onUpdate: () => {
        this.t = proxy.value;
        this.scene.scrub(STATIONS[this.fromIndex].id, STATIONS[this.toIndex].id, this.t);
        this.onChange(this.state());
      },
      onComplete: () => this._finish(1),
    });
  }

  setIndex(index, { instant = true } = {}) {
    const target = Math.min(STATIONS.length - 1, Math.max(0, index));
    this.index = target;
    this.fromIndex = target;
    this.toIndex = target;
    this.t = 0;
    this.moving = false;
    this.pending = 0;
    this.scene.setStation(STATIONS[target].id, { instant });
    this.onChange(this.state());
  }

  state() {
    return {
      index: this.index,
      fromIndex: this.fromIndex,
      toIndex: this.toIndex,
      t: this.t,
      moving: this.moving,
      dragging: this.dragging,
      progress: this.index + (this.toIndex - this.fromIndex) * this.t,
      station: this.moving && this.t > 0.5 ? STATIONS[this.toIndex]?.id : STATIONS[this.index]?.id || "home",
    };
  }

  destroy() {
    this._observer?.kill();
    this._wheelObserver?.kill();
    window.removeEventListener("keydown", this._keyHandler);
    this._tween?.kill();
  }
}

function THREE_Lerp(current, target, factor) {
  return current + (target - current) * factor;
}
