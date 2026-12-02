/* 공테이프 랜딩 페이지의 움직임 (12/2).
   시간과 모양은 앱 코드에서 옮겼다. 과장하지 않고, 작아서 안 보이면 확대해서 보여 준다.
   - 릴: 평소 9초에 한 바퀴, 덮을 때 1.2초 동안 720° 되감기 (ReelView, CardView)
   - 곡이 바뀌면: 커버 칸 안에서 새 커버가 오른쪽에서 0.8초 미끄러져 들어오고 이전 커버는 흐려진다 (SongSpotView)
   - 오늘의 노래를 고르면: 라벨에 곡 이름이 왼쪽부터 1초에 걸쳐 적힌다 (CassetteView)
   - 바탕: 곡 색으로 2.5초 (CSS의 --ground)
   - 덮기: 되감기 → 1.5초에 글이 흐려지고 대표 색 → 2.2초에 케이스 윤곽 35% → 2.7~3.7초 테이프가 케이스로 → 닫힘 (CardView)
   움직이는 장면은 넓은 화면 + 동작 줄이기 꺼짐일 때만. 아니면 각 장면의 끝 모습. */
(() => {
  const data = JSON.parse(document.getElementById('data').textContent);
  const songs = data.songs;
  const cover = (id) => data.covers + id + '.jpg';
  const $ = (s, root = document) => root.querySelector(s);
  const $$ = (s, root = document) => [...root.querySelectorAll(s)];
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const weekdays = ['일', '월', '화', '수', '목', '금', '토'];

  // SwiftUI의 easeOut·easeIn·easeInOut과 같은 곡선 (CSS cubic-bezier)
  function bezier(x1, y1, x2, y2) {
    const cx = 3 * x1, bx = 3 * (x2 - x1) - cx, ax = 1 - cx - bx;
    const cy = 3 * y1, by = 3 * (y2 - y1) - cy, ay = 1 - cy - by;
    const x = (t) => ((ax * t + bx) * t + cx) * t;
    const y = (t) => ((ay * t + by) * t + cy) * t;
    return (p) => {
      if (p <= 0) return 0;
      if (p >= 1) return 1;
      let lo = 0, hi = 1, t = p;
      for (let i = 0; i < 24; i++) {
        t = (lo + hi) / 2;
        if (x(t) < p) lo = t; else hi = t;
      }
      return y(t);
    };
  }
  const ease = { out: bezier(0, 0, 0.58, 1), in: bezier(0.42, 0, 1, 1), inOut: bezier(0.42, 0, 0.58, 1) };
  const EASE_OUT_CSS = 'cubic-bezier(0, 0, 0.58, 1)';

  /* ── 바탕: 지금 보고 있는 장면의 색 ── */

  let scene = 'opening';
  let current = 'c08';   // 쓰기 창의 지금 곡
  let picked = null;     // 오늘의 노래
  let openColor = null;  // 열어 본 지난 일기의 곡 색
  let closed = false;    // 일기를 덮어 바탕이 대표 색이 됐는지
  const groundFor = {
    opening: () => songs.c01[2],
    writing: () => songs[current][2],
    card: () => (closed ? data.base : picked ? songs[picked][2] : songs.c01[2]),
    rewind: () => openColor || data.base,
    end: () => data.base,
  };
  const setGround = () => document.documentElement.style.setProperty('--ground', groundFor[scene]());
  setGround();

  function watchGround(section, name) {
    ScrollTrigger.create({
      trigger: section,
      start: 'top 50%',
      end: 'bottom 50%',
      onToggle: (self) => {
        if (self.isActive) { scene = name; setGround(); }
      },
    });
  }

  /* ── 3 쓰는 동안: 노래 자리 ── */

  const typed = $('.typed');
  const fullText = typed.dataset.text;
  const changeAt = [[0, 'c08'], [fullText.indexOf('하늘이'), 'c15'], [fullText.indexOf('집에 와서'), 'c01']];

  function showSong(id, animate) {
    $$('.writing .spot-cover').forEach((slot) => {
      const old = [...slot.children];
      const img = new Image();
      img.src = cover(id);
      img.alt = '';
      slot.append(img);
      if (animate && !reduce.matches) {
        img.animate([{ transform: 'translateX(100%)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 800, easing: EASE_OUT_CSS });
        old.forEach((o) => {
          o.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 800, easing: EASE_OUT_CSS, fill: 'forwards' })
            .finished.then(() => o.remove(), () => {});
        });
      } else {
        old.forEach((o) => o.remove());
      }
    });
    $$('.writing .spot-title').forEach((e) => { e.textContent = songs[id][0]; });
    $$('.writing .spot-artist').forEach((e) => { e.textContent = songs[id][1]; });
    current = id;
    if (scene === 'writing') setGround();
  }

  function writeTo(count, animate) {
    typed.textContent = fullText.slice(0, count);
    let id = 'c08';
    changeAt.forEach(([at, song]) => { if (count > at) id = song; });
    if (count === 0) id = 'c08';
    if (id !== current || !$('.writing .spot-cover img')) showSong(id, animate);
  }

  /* ── 4 오늘의 노래 ── */

  $$('.pick-row').forEach((row) => {
    const id = row.dataset.song;
    $('img', row).src = cover(id);
    $('b', row).textContent = songs[id][0];
    $('b + span', row).textContent = songs[id][1];
    row.addEventListener('click', () => pick(id, true));
  });
  $$('.js-cover').forEach((img) => { img.src = cover('c01'); });

  function pick(id, animate) {
    if (picked === id) return; // 같은 곡을 다시 누르면 움직이지 않는다 (앱과 같음)
    picked = id;
    $$('.js-cover').forEach((img) => { img.src = cover(id); });
    $$('.js-title').forEach((e) => { e.textContent = songs[id][0]; });
    $$('.js-artist').forEach((e) => { e.textContent = songs[id][1]; });
    $$('.pick-row').forEach((row) => row.setAttribute('aria-pressed', String(row.dataset.song === id)));
    $('.card-tape').setAttribute('aria-label', `12월 1일 화요일의 테이프. 라벨에 ${songs[id][0]}, ${songs[id][1]}가 적혀 있다`);
    if (animate && !reduce.matches) {
      $('.js-write').animate([{ clipPath: 'inset(0 100% 0 0)' }, { clipPath: 'inset(0 0 0 0)' }], { duration: 1000, easing: 'linear' });
    }
    if (scene === 'card') setGround();
  }

  // 장면에 오면 그날의 마지막 곡이 저절로 골라져 적힌다
  ScrollTrigger.create({
    trigger: '.card',
    start: 'top 35%',
    once: true,
    onEnter: () => { if (!picked) pick('c01', true); },
  });

  /* ── 6 되감는 날: 달력과 일기 보기 ── */

  const calView = $('.cal-view');
  const detail = $('.detail');
  let lastDayButton = null;

  $$('.day').forEach((cell) => {
    const d = Number(cell.dataset.d);
    const wd = weekdays[(d - 1) % 7]; // 2026년 11월 1일은 일요일
    if (!('songs' in cell.dataset)) {
      cell.innerHTML = `<span class="num">${d}</span>`;
      return;
    }
    const list = cell.dataset.songs.split(' ').filter(Boolean);
    const featured = list[list.length - 1];
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'day-btn';
    button.innerHTML = featured ? `<img src="${cover(featured)}" alt="" loading="lazy">` : '<span class="silent"><i></i><i></i></span>';
    button.setAttribute('aria-label', `11월 ${d}일 ${wd}요일 일기 열기, ${featured ? songs[featured][0] : '노래 없이 쓴 날'}`);
    button.addEventListener('click', () => openDay(d, wd, list, button));
    const tag = document.createElement('span');
    tag.className = 'tag';
    tag.textContent = d;
    tag.setAttribute('aria-hidden', 'true');
    cell.append(button, tag);
  });

  function openDay(d, wd, list, button) {
    lastDayButton = button;
    const featured = list[list.length - 1];
    $('.detail-date').textContent = `11월 ${d}일 ${wd}요일`;
    $('.detail-text').textContent = data.texts[(30 - d) % data.texts.length];
    $('.detail-song').hidden = !featured;
    $('.detail-silent').hidden = !!featured;
    if (featured) {
      $('.detail-cover img').src = cover(featured);
      $('.detail-cover').setAttribute('aria-label', `${songs[featured][0]} 재생`);
      $('.detail-caption').textContent = '커버를 누르면 Spotify에서 재생해요';
      $('.detail-list').innerHTML = list.map((id) => `<li${id === featured ? ' class="is-day"' : ''}><img src="${cover(id)}" alt=""><span><b>${songs[id][0]}</b><span>${songs[id][1]}</span></span></li>`).join('');
    }
    openColor = featured ? songs[featured][2] : data.base;
    calView.hidden = true;
    detail.hidden = false;
    if (scene === 'rewind') setGround();
    $('.detail-date').focus({ preventScroll: true });
    ScrollTrigger.refresh();
  }
  $('.detail-date').tabIndex = -1;
  // 페이지는 소리를 내지 않는다. 앱에서 무슨 일이 일어나는지만 알려 준다
  $('.detail-cover').addEventListener('click', () => {
    $('.detail-caption').textContent = '앱에서는 여기서 Spotify가 이 곡을 다시 틀어요';
  });
  $('.detail-back').addEventListener('click', () => {
    openColor = null;
    detail.hidden = true;
    calView.hidden = false;
    if (scene === 'rewind') setGround();
    if (lastDayButton) lastDayButton.focus({ preventScroll: true });
    ScrollTrigger.refresh();
  });

  /* ── 장면별 움직임 ── */

  gsap.registerPlugin(ScrollTrigger);
  const mm = gsap.matchMedia();

  mm.add({
    motion: '(min-width: 900px) and (prefers-reduced-motion: no-preference)',
    still: '(max-width: 899px), (prefers-reduced-motion: reduce)',
  }, (context) => {
    const { motion } = context.conditions;
    document.documentElement.classList.toggle('motion', motion);
    const openingTape = $('.opening .cassette');
    const cardTape = $('.card-tape');

    if (!motion) {
      // 움직이지 않는 화면: 장면마다 끝 모습
      openingTape.classList.add('is-playing');
      writeTo(fullText.length, false);
      ['opening', 'writing', 'card', 'rewind', 'end'].forEach((name) => watchGround($(`.${name}`), name));
      // 케이스는 덮은 뒤라 대표 색 바탕 (움직이는 화면에서는 덮기 타임라인이 맡는다)
      ScrollTrigger.create({
        trigger: '.case-block',
        start: 'top 50%',
        end: 'bottom 50%',
        onToggle: (self) => {
          if (self.isActive) closed = true;
          else if (self.direction < 0) closed = false;
          if (scene === 'card') setGround();
        },
      });
      return () => {};
    }

    /* 1·2: 사진이 작아져 라벨의 커버 칸에 들어간다 */
    const stage = $('.opening .stage');
    const hero = $('.hero');
    const slot = $('.opening .label-cover');
    const rel = (el) => {
      const a = el.getBoundingClientRect();
      const b = stage.getBoundingClientRect();
      return { x: a.left - b.left, y: a.top - b.top, w: a.width, h: a.height };
    };
    gsap.timeline({
      defaults: { ease: 'none' },
      scrollTrigger: {
        trigger: stage,
        start: 'top top',
        end: '+=160%',
        pin: true,
        scrub: true,
        invalidateOnRefresh: true,
        onUpdate: (self) => openingTape.classList.toggle('is-playing', self.progress > 0.78),
      },
    })
      // 시작 값을 적어 둔다: 처음 떠오르는 CSS 움직임 중에 만들어지면 투명도 0을 시작 값으로 읽는다
      .fromTo(['.line1', '.cue-wrap', '.hero-shade'], { opacity: 1 }, { opacity: 0, duration: 0.18, immediateRender: false }, 0.04)
      .fromTo(hero,
        { left: 0, top: 0, width: () => stage.clientWidth, height: () => stage.clientHeight, borderRadius: 0 },
        { left: () => rel(slot).x, top: () => rel(slot).y, width: () => rel(slot).w, height: () => rel(slot).h,
          borderRadius: () => parseFloat(getComputedStyle(slot).borderTopLeftRadius), duration: 0.56, ease: ease.inOut }, 0.1)
      .from(openingTape, { opacity: 0, duration: 0.3 }, 0.3)
      .from('.opening .label-song', { clipPath: 'inset(0 100% 0 0)', duration: 0.12 }, 0.68)
      .from('.line2', { opacity: 0, y: 14, duration: 0.14 }, 0.8)
      .from('.opening-sub', { opacity: 0, duration: 0.12 }, 0.88)
      .to({}, { duration: 0.1 });
    watchGround($('.opening'), 'opening');

    /* 3: 쓰는 만큼 글이 적히고, 곡이 바뀌면 노래 자리에 새 커버가 들어온다 */
    const update = (self) => {
      const p = Math.min(1, Math.max(0, (self.progress - 0.04) / 0.86));
      writeTo(Math.round(p * fullText.length), true);
    };
    writeTo(0, false);
    ScrollTrigger.create({
      trigger: '.writing .stage',
      start: 'top top',
      end: '+=260%',
      pin: true,
      onUpdate: update,
      onRefresh: update,
    });
    watchGround($('.writing'), 'writing');

    /* 4·5: 고르는 동안 머물고, 더 내리면 앱의 덮기 순서대로 케이스에 담긴다 (앱의 초 = 타임라인의 1) */
    const caseEl = $('.case');
    const unit = () => caseEl.getBoundingClientRect().width / 436;
    const target = () => {
      const c = caseEl.getBoundingClientRect();
      const t = cardTape.getBoundingClientRect();
      return { x: c.left + 62 * unit() - (t.left - gsap.getProperty(cardTape, 'x')), y: c.top + 25 * unit() - (t.top - gsap.getProperty(cardTape, 'y')) };
    };
    const H = 2;
    const close = gsap.timeline({
      defaults: { ease: 'none' },
      scrollTrigger: {
        trigger: '.card .stage',
        start: 'top top',
        end: '+=320%',
        pin: true,
        scrub: true,
        invalidateOnRefresh: true,
        onUpdate: () => {
          cardTape.classList.toggle('is-playing', close.time() < H + 3.7);
          // 글이 흐려질 때 바탕도 대표 색으로 (라벨 창 색이 따라오게 바탕 값도 바꾼다)
          const now = close.time() >= H + 1.5;
          if (now !== closed) { closed = now; if (scene === 'card') setGround(); }
        },
      },
    });
    close
      .to({}, { duration: H })
      .to($$('.reel-wind', cardTape), { rotation: 720, duration: 1.2, ease: ease.out }, H)
      .to(['.card-title', '.card-excerpt', '.pick'], { opacity: 0, duration: 0.6, ease: ease.inOut }, H + 1.5)
      .to('.close-ground', { opacity: 1, duration: 0.6, ease: ease.inOut }, H + 1.5)
      .to('.case-shell', { opacity: 0.35, duration: 0.5, ease: ease.in }, H + 2.2)
      .to(cardTape, { x: () => target().x, y: () => target().y, duration: 1, ease: ease.inOut }, H + 2.7)
      .to('.case-shell', { opacity: 1, '--case-edge': 0.75, duration: 0.25, ease: ease.out }, H + 3.7)
      .to(['.case-spine', '.case-front'], { opacity: 1, duration: 0.25, ease: ease.out }, H + 3.7)
      .to('.case-shell', { '--case-edge': 0.45, duration: 0.4, ease: ease.out }, H + 3.95)
      .to('.case-title', { opacity: 1, duration: 0.5, ease: ease.out }, H + 4.1)
      .to({}, { duration: 0.6 });
    watchGround($('.card'), 'card');

    /* 6: 달력 칸이 커버로 차례로 채워진다 */
    gsap.from('.day', {
      opacity: 0,
      duration: 0.4,
      stagger: 0.025,
      ease: ease.out,
      scrollTrigger: { trigger: '.cal-grid', start: 'top 75%', once: true },
    });
    watchGround($('.rewind'), 'rewind');
    watchGround($('.end'), 'end');

    return () => {
      document.documentElement.classList.remove('motion');
    };
  });

  document.fonts.ready.then(() => ScrollTrigger.refresh());
})();
