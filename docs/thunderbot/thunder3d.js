/*!
 * Thunder 3D: ThunderBot's eagle mascot (triveer.ai/thunderbot), one 3D render cut into a puppet rig.
 * Same API as thunder.js, so app.js needs no change:
 *   ThunderMascot.create(el, { size: 'hero' | 'header' }) -> .setMood() .play() .talk() .poke() .destroy()
 *   ThunderMascot.avatar() -> markup for the small message avatars
 * Layers (back to front): tail, body, face (swapped), wings. Wings swing at the
 * shoulders and the tail at its base; only transform and opacity animate.
 */
(function (global) {
  'use strict';
  var RIG = {"figure": [676, 796], "layers": [{"name": "tail", "z": 0, "x": 0.247, "y": 0.6759, "w": 0.537, "h": 0.093, "px": 0.4766, "py": 0.1622}, {"name": "body", "z": 1, "x": 0.2278, "y": 0.0025, "w": 0.5754, "h": 0.9962, "px": 0.473, "py": 0.8979}, {"name": "face_neutral", "z": 2, "x": 0.3373, "y": 0.1256, "w": 0.3328, "h": 0.2048, "px": 0.5, "py": 0.5}, {"name": "face_happyface", "z": 2, "x": 0.3388, "y": 0.1256, "w": 0.3299, "h": 0.2048, "px": 0.5, "py": 0.5}, {"name": "face_sadface", "z": 2, "x": 0.3388, "y": 0.1256, "w": 0.3299, "h": 0.2048, "px": 0.5, "py": 0.5}, {"name": "wingL", "z": 3, "x": 0.0015, "y": 0.358, "w": 0.3802, "h": 0.299, "px": 0.9144, "py": 0.1555}, {"name": "wingR", "z": 3, "x": 0.6317, "y": 0.3593, "w": 0.3669, "h": 0.3053, "px": 0.0685, "py": 0.1481}]};
  var BASE = 'thunder3d/';
  var V = '?v=2026-12-01-4';          // a new version name with every art change, so phones don't keep old images
  var MOODS = ['idle', 'listening', 'thinking', 'talking', 'sleepy'];
  var ACTIONS = ['blink', 'wink', 'wave', 'happy', 'oops', 'surprise', 'nod', 'spin', 'lookAround', 'stretch',
                 'shrug', 'celebrate', 'caring', 'yum', 'proud', 'aha', 'welcome', 'dance', 'love', 'tilt', 'random'];
  var mq = global.matchMedia ? global.matchMedia('(prefers-reduced-motion: reduce)') : null;

  function css() {
    if (document.getElementById('th3-css')) return;
    var s = document.createElement('style');
    s.id = 'th3-css';
    s.textContent =
      '.thunder--hero{position:relative}' +
      '.th3-stage{position:absolute;inset:0;margin:auto;height:100%;max-width:100%;aspect-ratio:' + RIG.figure[0] + '/' + RIG.figure[1] +
      ';opacity:0;transition:opacity .25s ease}.th3-stage.ready{opacity:1}' +
      '.th3-pose{position:absolute;inset:0;transform-origin:50% 100%}' +
      '.th3-L{position:absolute;display:block;pointer-events:none;user-select:none;-webkit-user-drag:none}' +
      '.th3-face{opacity:0}.th3-face.on{opacity:1}' +
      '.thunder--header .th3-head,.th3-avatar{display:block;width:100%;height:100%;object-fit:cover;transform-origin:50% 80%}';
    document.head.appendChild(s);
  }

  function Thunder(el, opts) {
    opts = opts || {};
    css();
    this.el = el;
    this.size = opts.size === 'header' ? 'header' : 'hero';
    this.rm = !!(mq && mq.matches);
    this.mood = 'idle';
    this.loops = [];
    this.playing = 0;                  // one-shot moves running; the face belongs to the newest one
    this.token = 0;
    el.classList.add('thunder', 'thunder--' + this.size);
    el.innerHTML = '';
    var self = this;
    if (this.size === 'header') {
      this.head = document.createElement('img');
      this.head.className = 'th3-head';
      this.head.src = BASE + 'head.webp' + V;
      this.head.alt = '';
      el.appendChild(this.head);
    } else {
      var stage = document.createElement('div');
      stage.className = 'th3-stage';
      if (opts.decorative) stage.setAttribute('aria-hidden', 'true');
      else { stage.setAttribute('role', 'img'); stage.setAttribute('aria-label', opts.label || 'Thunder'); }
      this.pose = document.createElement('div');
      this.pose.className = 'th3-pose';
      stage.appendChild(this.pose);
      this.parts = {};
      this.faces = {};
      RIG.layers.slice().sort(function (a, b) { return a.z - b.z; }).forEach(function (l) {
        var img = document.createElement('img');
        img.className = 'th3-L ' + (l.name.indexOf('face_') === 0 ? 'th3-face' : '');
        img.src = BASE + l.name + '.webp' + V;
        img.alt = '';
        img.decoding = 'async';
        img.style.cssText = 'left:' + (l.x * 100) + '%;top:' + (l.y * 100) + '%;width:' + (l.w * 100) + '%;height:' +
          (l.h * 100) + '%;transform-origin:' + (l.px * 100) + '% ' + (l.py * 100) + '%';
        self.pose.appendChild(img);
        if (l.name.indexOf('face_') === 0) self.faces[l.name.slice(5)] = img; else self.parts[l.name] = img;
      });
      this.face('neutral');
      el.appendChild(stage);
      // Show the eagle once every layer is decoded, so the parts never appear one by one.
      var imgs = this.pose.querySelectorAll('img');
      Promise.all(Array.prototype.map.call(imgs, function (i) {
        return i.decode ? i.decode().catch(function () {}) : Promise.resolve();
      })).then(function () { stage.classList.add('ready'); });
    }
    // Like the old controller: no animation while the tab is hidden or Thunder is off screen.
    this._onVis = function () { if (document.hidden) self.pause(); else if (!self._off) self.resume(); };
    document.addEventListener('visibilitychange', this._onVis);
    if ('IntersectionObserver' in global) {
      this._io = new IntersectionObserver(function (e) {
        self._off = !e[0].isIntersecting;
        if (self._off) self.pause(); else if (!document.hidden) self.resume();
      });
      this._io.observe(el);
    }
    if (opts.tapToPlay !== false) el.addEventListener('click', function () { self.poke(); self.play('random'); });
    this.idle();
  }

  Thunder.prototype.face = function (name) {
    if (!this.faces) return;
    var f = this.faces[name] ? name : 'neutral';
    for (var k in this.faces) this.faces[k].classList.toggle('on', k === f);
  };

  Thunder.prototype.anim = function (node, frames, o, loop) {
    if (!node || this.rm || typeof node.animate !== 'function') return null;
    var a = node.animate(frames, o);
    if (loop) this.loops.push(a);
    return a;
  };

  Thunder.prototype.stopLoops = function () {
    this.loops.forEach(function (a) { a.cancel(); });
    this.loops = [];
  };

  // Background motion for each mood (runs forever; one-shot actions play over it).
  Thunder.prototype.idle = function () {
    this.stopLoops();
    var m = this.mood, P = this.parts || {}, inf = Infinity;
    if (this.size === 'header') {
      this.anim(this.head, [{ transform: 'scale(1)' }, { transform: 'scale(1.03,0.98)' }, { transform: 'scale(1)' }],
                { duration: m === 'sleepy' ? 5000 : 3400, iterations: inf, easing: 'ease-in-out' }, true);
      if (this._off || document.hidden) this.pause();
      return;
    }
    var slow = m === 'sleepy' ? 1.6 : 1;
    this.anim(this.pose, m === 'sleepy'
      ? [{ transform: 'translateY(1%) rotate(-2deg) scale(1,.98)' }, { transform: 'translateY(1.5%) rotate(-3deg) scale(1.01,.97)' }, { transform: 'translateY(1%) rotate(-2deg) scale(1,.98)' }]
      : m === 'thinking'
      ? [{ transform: 'rotate(-3deg)' }, { transform: 'rotate(-5deg) translateY(-1%)' }, { transform: 'rotate(-3deg)' }]
      : m === 'listening'
      ? [{ transform: 'rotate(3deg) translateX(1%)' }, { transform: 'rotate(4deg) translateX(1.5%)' }, { transform: 'rotate(3deg) translateX(1%)' }]
      : [{ transform: 'scale(1,1)' }, { transform: 'scale(1.012,.988)' }, { transform: 'scale(1,1)' }],
      { duration: 3400 * slow, iterations: inf, easing: 'ease-in-out' }, true);
    var droop = m === 'sleepy' ? 8 : 0;
    this.anim(P.wingL, [{ transform: 'rotate(' + (-droop) + 'deg)' }, { transform: 'rotate(' + (4 - droop) + 'deg)' }, { transform: 'rotate(' + (-droop) + 'deg)' }],
              { duration: 3400 * slow, iterations: inf, easing: 'ease-in-out' }, true);
    this.anim(P.wingR, [{ transform: 'rotate(' + droop + 'deg)' }, { transform: 'rotate(' + (droop - 4) + 'deg)' }, { transform: 'rotate(' + droop + 'deg)' }],
              { duration: 3400 * slow, iterations: inf, easing: 'ease-in-out' }, true);
    this.anim(P.tail, [{ transform: 'rotate(-3deg)' }, { transform: 'rotate(3deg)' }, { transform: 'rotate(-3deg)' }],
              { duration: 2600 * slow, iterations: inf, easing: 'ease-in-out' }, true);
    if (this._off || document.hidden) this.pause();     // a mood change while hidden starts the loops paused
  };

  Thunder.prototype.setMood = function (m) {
    if (MOODS.indexOf(m) < 0) m = 'idle';
    if (m === this.mood) return this;
    this.mood = m;
    if (m !== 'talking') { this.stopTalk(); this.face('neutral'); }
    this.idle();
    return this;
  };

  // The beak opens and closes (the laughing face has it open) while the answer appears.
  Thunder.prototype.talk = function (ms) {
    var self = this;
    this.stopTalk();
    this.setMood('talking');
    var open = false;
    if (!this.rm && this.faces) {
      this._talkI = setInterval(function () {
        if (self.playing) return;            // a move shows its own face
        open = !open;
        self.face(open ? 'happyface' : 'neutral');
      }, 170);
    }
    this._talkT = setTimeout(function () { self.stopTalk(); if (self.mood === 'talking') self.setMood('idle'); }, Math.max(400, ms || 1500));
    return this;
  };
  Thunder.prototype.stopTalk = function () {
    clearInterval(this._talkI); clearTimeout(this._talkT);
    this._talkI = this._talkT = null;
  };

  Thunder.prototype.poke = function () {
    if (this.mood === 'sleepy') { this.setMood('idle'); this.play('stretch'); }
    return this;
  };

  function done(list) {
    return Promise.all(list.filter(Boolean).map(function (a) { return a.finished.catch(function () {}); }));
  }

  // One-shot moves. Each returns a promise that resolves when it ends.
  Thunder.prototype.play = function (name) {
    var self = this, P = this.parts || {};
    if (name === 'random') name = ['happy', 'dance', 'wave', 'celebrate', 'nod'][Math.floor(Math.random() * 5)];
    if (this.size === 'header') {
      var sad = name === 'shrug' || name === 'oops';
      return done([this.anim(this.head, sad
        ? [{ transform: 'none' }, { transform: 'translateY(6%) rotate(-8deg)' }, { transform: 'translateY(6%) rotate(8deg)' }, { transform: 'none' }]
        : [{ transform: 'none' }, { transform: 'translateY(-12%) scale(1.08)' }, { transform: 'none' }, { transform: 'translateY(-8%)' }, { transform: 'none' }],
        { duration: sad ? 1600 : 900, easing: 'ease-in-out' })]);
    }
    var token = ++this.token;
    var face = { shrug: 'sadface', oops: 'sadface', caring: 'neutral', tilt: 'neutral', lookAround: 'neutral', blink: 'neutral' }[name] || 'happyface';
    this.face(face);
    var list = [], D;
    var flap = function (amp, dur, n) {
      var kL = [{ transform: 'rotate(0)' }], kR = [{ transform: 'rotate(0)' }];
      for (var i = 0; i < n; i++) { kL.push({ transform: 'rotate(' + amp + 'deg)' }, { transform: 'rotate(8deg)' }); kR.push({ transform: 'rotate(' + (-amp) + 'deg)' }, { transform: 'rotate(-8deg)' }); }
      kL.push({ transform: 'rotate(0)' }); kR.push({ transform: 'rotate(0)' });
      list.push(self.anim(P.wingL, kL, { duration: dur, easing: 'ease-in-out' }), self.anim(P.wingR, kR, { duration: dur, easing: 'ease-in-out' }));
    };
    var hop = function (dur, h) {
      list.push(self.anim(self.pose, [{ transform: 'none' }, { transform: 'scale(1.05,.94)', offset: 0.12 },
        { transform: 'translateY(-' + h + '%) scale(.97,1.04)', offset: 0.35 }, { transform: 'scale(1.04,.95)', offset: 0.6 }, { transform: 'none' }],
        { duration: dur, easing: 'cubic-bezier(.3,1.3,.5,1)' }));
    };
    if (name === 'shrug' || name === 'oops') {
      D = 3000;
      list.push(this.anim(this.pose, [{ transform: 'none' }, { transform: 'translateY(2%) rotate(-3deg) scale(1.01,.97)', offset: 0.25 },
        { transform: 'translateY(2%) rotate(3deg) scale(1.01,.97)', offset: 0.6 }, { transform: 'none' }], { duration: D, easing: 'ease-in-out' }));
      list.push(this.anim(P.wingL, [{ transform: 'rotate(0)' }, { transform: 'rotate(-10deg)', offset: 0.25 }, { transform: 'rotate(-10deg)', offset: 0.7 }, { transform: 'rotate(0)' }], { duration: D }));
      list.push(this.anim(P.wingR, [{ transform: 'rotate(0)' }, { transform: 'rotate(10deg)', offset: 0.25 }, { transform: 'rotate(10deg)', offset: 0.7 }, { transform: 'rotate(0)' }], { duration: D }));
      list.push(this.anim(P.tail, [{ transform: 'rotate(0)' }, { transform: 'rotate(9deg) scaleY(.94)', offset: 0.25 }, { transform: 'rotate(9deg) scaleY(.94)', offset: 0.7 }, { transform: 'rotate(0)' }], { duration: D }));
    } else if (name === 'dance' || name === 'spin') {
      D = 2400;
      list.push(this.anim(this.pose, [{ transform: 'rotate(-6deg)' }, { transform: 'rotate(0) translateY(-5%)' }, { transform: 'rotate(6deg)' }, { transform: 'rotate(0) translateY(-5%)' }, { transform: 'rotate(-6deg)' }],
        { duration: D / 2, iterations: 2, easing: 'ease-in-out' }));
      list.push(this.anim(P.wingL, [{ transform: 'rotate(0)' }, { transform: 'rotate(42deg)' }, { transform: 'rotate(0)' }, { transform: 'rotate(0)' }, { transform: 'rotate(0)' }], { duration: D / 2, iterations: 2 }));
      list.push(this.anim(P.wingR, [{ transform: 'rotate(0)' }, { transform: 'rotate(0)' }, { transform: 'rotate(0)' }, { transform: 'rotate(-42deg)' }, { transform: 'rotate(0)' }], { duration: D / 2, iterations: 2 }));
      list.push(this.anim(P.tail, [{ transform: 'rotate(-14deg)' }, { transform: 'rotate(14deg)' }, { transform: 'rotate(-14deg)' }], { duration: 400, iterations: 6 }));
    } else if (name === 'wave' || name === 'welcome') {
      D = 2000;
      list.push(this.anim(P.wingR, [{ transform: 'rotate(0)' }, { transform: 'rotate(-95deg)', offset: 0.2 }, { transform: 'rotate(-120deg)', offset: 0.35 },
        { transform: 'rotate(-95deg)', offset: 0.5 }, { transform: 'rotate(-120deg)', offset: 0.65 }, { transform: 'rotate(-95deg)', offset: 0.8 }, { transform: 'rotate(0)' }], { duration: D, easing: 'ease-in-out' }));
      list.push(this.anim(this.pose, [{ transform: 'none' }, { transform: 'rotate(-3deg)', offset: 0.3 }, { transform: 'rotate(-3deg)', offset: 0.8 }, { transform: 'none' }], { duration: D }));
      list.push(this.anim(P.tail, [{ transform: 'rotate(-8deg)' }, { transform: 'rotate(8deg)' }, { transform: 'rotate(-8deg)' }], { duration: 500, iterations: 4 }));
    } else if (name === 'nod' || name === 'aha' || name === 'yum' || name === 'wink' || name === 'blink') {
      D = 1100;
      list.push(this.anim(this.pose, [{ transform: 'none' }, { transform: 'translateY(2%) rotate(2deg)' }, { transform: 'none' }, { transform: 'translateY(1.5%)' }, { transform: 'none' }], { duration: D, easing: 'ease-in-out' }));
      flap(18, D, 1);
    } else if (name === 'caring' || name === 'tilt' || name === 'lookAround') {
      D = 1800;
      list.push(this.anim(this.pose, [{ transform: 'none' }, { transform: 'rotate(-5deg)' }, { transform: 'rotate(-5deg)' }, { transform: 'none' }], { duration: D, easing: 'ease-in-out' }));
    } else if (name === 'stretch') {
      D = 1600;
      flap(60, D, 1);
      list.push(this.anim(this.pose, [{ transform: 'none' }, { transform: 'scale(.98,1.05)' }, { transform: 'none' }], { duration: D }));
    } else {                                     // happy, celebrate, love, proud, surprise
      D = 1800;
      hop(D, name === 'surprise' ? 5 : 9);
      flap(name === 'proud' ? 30 : 50, D * 0.65, 3);
      list.push(this.anim(P.tail, [{ transform: 'rotate(0)' }, { transform: 'rotate(-10deg) scaleY(1.06)', offset: 0.2 }, { transform: 'rotate(-10deg) scaleY(1.06)', offset: 0.55 }, { transform: 'rotate(0)' }], { duration: D }));
    }
    this.playing++;
    var end = function () {
      self.playing = Math.max(0, self.playing - 1);
      if (token === self.token && self.mood !== 'talking') self.face('neutral');
    };
    if (this.rm) {                               // reduced motion: the face only, for a moment
      return new Promise(function (r) { setTimeout(function () { end(); r(); }, 1800); });
    }
    return done(list).then(end);
  };

  Thunder.prototype.pause = function () { this.loops.forEach(function (a) { a.pause(); }); };
  Thunder.prototype.resume = function () { this.loops.forEach(function (a) { a.play(); }); };
  Thunder.prototype.followPointer = function () {};
  Thunder.prototype.destroy = function () {
    document.removeEventListener('visibilitychange', this._onVis);
    if (this._io) this._io.disconnect();
    this.stopTalk();
    this.stopLoops();
    if (this.el.getAnimations) this.el.getAnimations({ subtree: true }).forEach(function (a) { a.cancel(); });
    this.el.innerHTML = '';
  };

  global.ThunderMascot = {
    create: function (el, opts) { return new Thunder(el, opts); },
    avatar: function () { css(); return '<img class="th3-avatar" src="' + BASE + 'head.webp' + V + '" alt="" aria-hidden="true">'; },
    moods: MOODS.slice(),
    actions: ACTIONS.slice()
  };
})(window);
