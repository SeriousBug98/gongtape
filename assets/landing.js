/* 공테이프 랜딩 페이지의 움직임 (12/2).
   시간과 모양은 앱 코드에서 옮겼다. 과장하지 않고, 작아서 안 보이면 확대해서 보여 준다.
   - 릴: 평소 9초에 한 바퀴, 덮을 때 1.2초 동안 720° 되감기 (ReelView, CardView)
   - 곡이 바뀌면: 커버 칸 안에서 새 커버가 오른쪽에서 0.8초 미끄러져 들어오고 이전 커버는 흐려진다 (SongSpotView)
   - 오늘의 노래를 고르면: 라벨에 곡 이름이 왼쪽부터 1초에 걸쳐 적힌다 (CassetteView)
   - 바탕: 곡 색으로 2.5초 (CSS의 --ground)
   - 덮기: 되감기 → 1.5초에 글이 흐려지고 대표 색 → 2.2초에 케이스 윤곽 35% → 2.7~3.7초 테이프가 케이스로 → 닫힘 (CardView)
   움직이는 장면은 넓은 화면 + 동작 줄이기 꺼짐일 때만. 아니면 각 장면의 끝 모습.
   12/3: 스크롤 위치가 아니라 시간으로 재생한다. 장면에 들어올 때마다 처음부터 (스크롤 세기에 따라 연출이 달라지지 않게).
   앱에 없는 시간은 페이지에서 정했다: 사진이 라벨로 약 3.2초, 글 적히기 5초.
   첫 화면은 두 걸음: 아래로 쓸면 같은 화면에서 사진이 테이프로 들어가고, 위로 쓸면 거꾸로 감긴다.
   넘기기: 한 번 쓸면 세기와 상관없이 한 장. 연출 중에 아래로 쓸면 0.5초 안에 끝 모습까지 빨리 감고, 다음 손짓에 다음 장으로 (위로는 언제든). */
(() => {
  const data = JSON.parse(document.getElementById('data').textContent);
  const songs = data.songs;
  const cover = (id) => data.covers + id + '.jpg';
  const $ = (s, root = document) => root.querySelector(s);
  const $$ = (s, root = document) => [...root.querySelectorAll(s)];
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  document.addEventListener('touchstart', () => {}, { passive: true }); // iOS Safari는 이게 있어야 :active(눌림 표시)를 그린다 (12/7)
  const weekdays = ['일', '월', '화', '수', '목', '금', '토'];
  let startHash = location.hash; // 처음 들어온 주소의 #장면 (장면이 바뀌면 주소를 고쳐 쓰기 전에 읽어 둔다)
  gsap.registerPlugin(ScrollTrigger);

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
    card: () => (picked ? songs[picked][2] : songs.c01[2]),
    close: () => (closed ? data.base : picked ? songs[picked][2] : songs.c01[2]),
    rewind: () => openColor || data.base,
    end: () => data.base,
  };
  // Safari 위쪽 막대(theme-color)도 같은 색으로 (12/3)
  const themeMeta = $('meta[name="theme-color"]');
  let openingStep = 0;   // 첫 화면: 0 = 사진, 1 = 테이프
  const setGround = () => {
    // 휴대폰 넘기기의 사진 단계: 바탕도 사진 색으로. iOS Safari는 위쪽 상태 막대 자리를 바탕색으로 칠해서,
    // 장면 색이면 사진 위에 갈색 띠가 생긴다 (12/10 시뮬레이터). 바탕은 사진에 가려 안 보이고, 테이프로 가면 장면 색으로 바뀐다
    const photoTop = scene === 'opening' && !openingStep && document.documentElement.classList.contains('paging');
    const color = photoTop ? '#220a02' : groundFor[scene](); // 사진 맨 윗줄의 평균 색 (hero-tall.jpg, 12/10)
    document.documentElement.style.setProperty('--ground', color);
    document.documentElement.style.setProperty('--ground-now', color); // 바깥 바탕(Safari 막대 띠)은 전환 없이 바로 (site.css)
    if (themeMeta) themeMeta.content = color;
  };
  setGround();

  // 지금 장면: 바탕색, 오른쪽 점, 그 장면의 재생
  let goToPage = null;   // 움직이는 화면에서 넘기기를 맡는 함수
  let onSceneEnter = null;
  const dots = $$('.dots a');
  const markDots = () => {
    if (scene === 'opening') setGround(); // 사진 ↔ 테이프에서 위쪽 막대 색이 바뀐다
    const key = scene === 'opening' && openingStep ? 'tape' : scene;
    dots.forEach((a) => {
      if (a.hash === `#${key}`) a.setAttribute('aria-current', 'step');
      else a.removeAttribute('aria-current');
    });
    // 움직이는 화면에서는 주소도 지금 장면으로 (#end로 바로 들어올 수 있게)
    const hash = key === 'opening' ? '' : `#${key}`;
    if (goToPage && location.hash !== hash) history.replaceState(null, '', hash ? hash : location.pathname + location.search); // 같은 주소를 거듭 쓰면 Safari가 막는다
  };
  dots.forEach((a, i) => a.addEventListener('click', (e) => {
    e.preventDefault();
    if (goToPage) goToPage(i);
    else $(a.hash).scrollIntoView();
  }));
  function watchScene(name, onEnter) {
    ScrollTrigger.create({
      trigger: `.${name}`,
      start: 'top 50%',
      end: 'bottom 50%',
      onToggle: (self) => {
        if (!self.isActive) return;
        scene = name;
        setGround();
        markDots();
        if (onSceneEnter) onSceneEnter(name);
        if (onEnter) onEnter();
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

  function pick(id, animate) {
    if (picked === id) return; // 같은 곡을 다시 누르면 움직이지 않는다 (앱과 같음)
    picked = id;
    $$('.js-cover').forEach((img) => { img.src = cover(id); });
    $$('.js-title').forEach((e) => { e.textContent = songs[id][0]; });
    $$('.js-artist').forEach((e) => { e.textContent = songs[id][1]; });
    $$('.pick-row').forEach((row) => row.setAttribute('aria-pressed', String(row.dataset.song === id)));
    $('.card-tape').setAttribute('aria-label', `12월 1일 화요일의 테이프. 라벨에 적힌 노래: ${songs[id][0]}, ${songs[id][1]}`);
    if (animate && !reduce.matches) {
      $('.js-write').animate([{ clipPath: 'inset(0 100% 0 0)' }, { clipPath: 'inset(0 0 0 0)' }], { duration: 1000, easing: 'linear' });
    }
    if (scene === 'card' || scene === 'close') setGround();
  }
  // 앱처럼 카드가 처음 뜰 때 이미 그날의 마지막 곡이 적혀 있다. 적히는 연출은 다른 곡을 눌러 바꿀 때만 (12/7)
  pick('c01', false);

  /* ── 6 되감는 날: 달력과 일기 보기 ── */

  const calView = $('.cal-view');
  const detail = $('.detail');
  let lastDayButton = null;
  let openDayInfo = null; // 열어 본 날 { d, wd }
  const picks = {};       // 일기 보기에서 고른 그날의 노래 (날짜 → 곡). 고르지 않은 날은 마지막 곡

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
    // 누를 수 있다는 표시 (12/7): 커버 하나에 테두리와 "눌러 보세요". 아무 날이나 열면 사라진다
    if ('hint' in cell.dataset) {
      const hint = document.createElement('span');
      hint.className = 'hint';
      hint.innerHTML = '<span>눌러 보세요</span>';
      hint.setAttribute('aria-hidden', 'true');
      cell.classList.add('is-hint');
      cell.append(hint);
    }
  });

  function openDay(d, wd, list, button) {
    lastDayButton = button;
    openDayInfo = { d, wd };
    $$('.is-hint').forEach((cell) => { cell.classList.remove('is-hint'); cell.querySelector('.hint').remove(); });
    const featured = picks[d] || list[list.length - 1];
    $('.detail-date').textContent = `11월 ${d}일 ${wd}요일`;
    $('.detail-text').textContent = data.texts[(30 - d) % data.texts.length];
    $('.detail-song').hidden = !featured;
    $('.detail-silent').hidden = !!featured;
    if (featured) {
      $('.detail-cover img').src = cover(featured);
      $('.detail-caption').textContent = '노래를 누르면 그날의 노래가 돼요';
      $('.detail-list').innerHTML = list.map((id) => `<li><button type="button" class="detail-row" data-song="${id}" aria-pressed="${id === featured}"><img src="${cover(id)}" alt=""><span><b>${songs[id][0]}</b><span>${songs[id][1]}</span></span></button></li>`).join('');
    }
    openColor = featured ? songs[featured][2] : data.base;
    calView.hidden = true;
    detail.hidden = false;
    if (scene === 'rewind') setGround();
    $('.detail-date').focus({ preventScroll: true });
    // 쌓인 화면(휴대폰·동작 줄이기)에서 아래쪽 날을 열면 날짜와 글 앞부분이 화면 위로 잘린다. 일기 맨 위를 보인다 (12/7)
    if (!goToPage && detail.getBoundingClientRect().top < 0) detail.scrollIntoView({ block: 'start' });
    ScrollTrigger.refresh();
  }
  $('.detail-date').tabIndex = -1;
  // 곡 줄을 누르면 그 곡이 그날의 노래가 된다: 큰 커버와 바탕색, 달력 커버가 바뀐다 (12/7, 사용자. 앱은 [글 고치기] 중에만 된다)
  $('.detail-list').addEventListener('click', (event) => {
    const row = event.target.closest('.detail-row');
    if (!row) return;
    const id = row.dataset.song;
    $$('.detail-row').forEach((r) => r.setAttribute('aria-pressed', String(r === row)));
    $('.detail-cover img').src = cover(id);
    openColor = songs[id][2];
    if (scene === 'rewind') setGround();
    // 달력의 그날 커버도 고른 곡으로 바뀐다 (12/7, 사용자)
    const { d, wd } = openDayInfo;
    picks[d] = id;
    lastDayButton.querySelector('img').src = cover(id);
    lastDayButton.setAttribute('aria-label', `11월 ${d}일 ${wd}요일 일기 열기, ${songs[id][0]}`);
  });
  $('.detail-back').addEventListener('click', () => {
    openColor = null;
    detail.hidden = true;
    calView.hidden = false;
    if (scene === 'rewind') setGround();
    if (lastDayButton) {
      lastDayButton.focus({ preventScroll: true });
      // 쌓인 화면에서는 긴 일기 보기가 짧은 달력으로 바뀌어 끝 장면까지 내려가 있다. 연 날을 화면 가운데로 (12/7)
      if (!goToPage) lastDayButton.scrollIntoView({ block: 'center' });
    }
    ScrollTrigger.refresh();
  });

  /* ── 장면별 움직임 ── */

  // 화면을 돌리거나 창 크기를 바꿔 방식이 바뀌면 보던 장면에서 이어 본다. 앞 방식을 정리하는 동안 위치가 흔들려
  // 장면이 잘못 바뀌므로, 방식이 바뀌기 바로 전에 오는 resize에서 기억해 둔다
  let sceneBeforeResize = scene;
  // 첫 화면은 사진/테이프 두 걸음이라 테이프면 'tape'로 기억한다 (12/10, 휴대폰을 돌리면 테이프에서 사진으로 돌아가던 것).
  // 휴대폰 넘기기에서 두 장인 장면(쓰는 동안·오늘의 노래)은 몇째 장인지도 기억한다 (3단계, 12/10).
  // 넘기는 화면은 걸음·장 번호로 안다. 쌓인 화면은 테이프·둘째 장 그림이 화면 가운데 위로 올라왔는지로 보는데,
  // 돌리는 순간에는 배치가 바뀌는 중이라 위치가 엉뚱하므로 스크롤할 때마다 미리 재 둔다
  const secondPage = { writing: '.writing .win-wrap', card: '.card-tape' };
  let subNow = null; // 넘기는 화면이 알려 주는 지금 장 (0부터)
  let sceneNow = null; // 넘기는 화면이 알려 주는 지금 장면. 넘어가는 중에는 scene이 지나가는 장면이라 이것을 쓴다 (12/10 검토)
  const stacked = { tape: false, writing: 0, card: 0 };
  let keepStackedUntil = 0; // 돌린 직후 이어 보기로 옮긴 스크롤은 재지 않는다 (넘기기에서 가져온 값을 그대로 돌려주게)
  const readStacked = () => {
    if (goToPage || performance.now() < keepStackedUntil) return;
    const above = (sel) => $(sel).getBoundingClientRect().top < innerHeight / 2;
    stacked.tape = above('.opening .tape-wrap');
    stacked.writing = above(secondPage.writing) ? 1 : 0;
    stacked.card = above(secondPage.card) ? 1 : 0;
  };
  window.addEventListener('scroll', readStacked, { passive: true });
  const resumeKey = () => {
    const now = sceneNow ? sceneNow() : scene;
    if (now !== 'opening') return now;
    return (goToPage ? openingStep === 1 : stacked.tape) ? 'tape' : 'opening';
  };
  const resumeSub = () => {
    const now = sceneNow ? sceneNow() : scene;
    return !secondPage[now] ? 0 : subNow ? subNow() : stacked[now];
  };
  let subBeforeResize = 0;
  // 돌릴 때 창 크기 이벤트와 방향 조건 이벤트(방식 정리)는 어느 쪽이 먼저 올지 모른다 (12/10 확인).
  // 조건이 먼저 오면 창 크기 때는 이미 넘기기가 정리돼 있고, 창 크기가 먼저 와도 그 뒤 스크롤로 지금 장면이 바뀔 수 있다.
  // 그래서 둘 중 먼저 오는 쪽에서 한 번만 기억한다
  let remembered = false;
  const remember = () => {
    if (remembered) return;
    sceneBeforeResize = resumeKey();
    subBeforeResize = resumeSub();
    remembered = true;
    setTimeout(() => { remembered = false; }, 600);
  };
  // 주소 막대가 접히고 펴질 때의 창 크기 이벤트로는 기억하지 않는다 (그때마다 600ms 동안 진짜 기억이 막히지 않게).
  // 주소 막대만 움직이면 폭·lvh·svh가 그대로다 (아래 sizeKey)
  let sizeAtRemember = '';
  window.addEventListener('resize', () => { const size = sizeKey(); if (size !== sizeAtRemember) { sizeAtRemember = size; remember(); } });
  let mm = gsap.matchMedia();

  // 휴대폰 넘기기가 이 화면에 맞는지 재기 (5단계, 12/10, 정한 것 4): 끝 장 말고 모든 장(과 그 안의 무대)이 한 장 높이 안에 들어가야 한다.
  // 하나라도 넘치면 손가락 스크롤로 돌아간다 (확인 못 한 기종·앱 안 브라우저의 안전망). 넘기기 배치로 잠깐 바꿔 재고 되돌린다 (그리기 전이라 화면에 안 보인다)
  // 무대 높이가 장에 고정된 장면(쓰는 동안·오늘의 노래·덮기)은 안의 그림이 막대 위(장 높이 - --under) 안에 있는지도 본다
  const pagingFits = () => {
    const root = document.documentElement;
    const before = root.className;
    const y = scrollY;
    root.classList.remove('phone');
    root.classList.add('motion', 'paging');
    const probe = document.createElement('div');
    probe.style.cssText = 'position:absolute;top:0;left:0;width:0;height:var(--page);visibility:hidden;pointer-events:none';
    document.body.append(probe);
    const page = probe.offsetHeight;
    probe.style.height = 'var(--under)';
    const under = probe.offsetHeight;
    probe.remove();
    const above = (stage) => {
      const limit = stage.getBoundingClientRect().top + page - under + 2;
      return [...stage.querySelectorAll('*')].every((el) => { const r = el.getBoundingClientRect(); return r.height === 0 || r.bottom <= limit; });
    };
    const fits = $$('.scene').every((scene) => scene.id === 'end' || [scene, ...scene.querySelectorAll('.stage')].every((el) => el.scrollHeight <= page + 2))
      && $$('.writing .stage, .card .stage, .close .stage').every(above);
    root.className = before;
    if (Math.abs(scrollY - y) > 1) window.scrollTo(0, y); // 잠깐 바꾼 배치에서 문서가 짧아져 줄어든 스크롤을 되돌린다
    return fits;
  };
  let pagingAsked = false; // 화면 조건으로는 넘기기인지 (맞는지 재기 전)
  let pagingOn = false;    // 실제로 넘기는지

  const modes = {
    // 세로로 긴 화면(세로 아이패드 등)은 폭이 넓어도 휴대폰 방식 (12/3). site.css의 넓은/좁은 화면 조건과 같다
    // 높이 600 미만(가로로 돌린 큰 아이폰 등)도 휴대폰 방식: 한 장씩 넘기면 장면 아래가 잘린다 (12/3)
    motion: '(min-width: 900px) and (min-height: 600px) and (orientation: landscape) and (prefers-reduced-motion: no-preference), (min-width: 1367px) and (min-height: 600px) and (prefers-reduced-motion: no-preference)',
    // 좁은 화면 중 세로이고 높이 500 이상: 데스크톱처럼 한 장씩 넘긴다 (12/10). 배치는 좁은 화면 그대로
    paging: '(orientation: portrait) and (max-width: 1366px) and (min-height: 500px) and (prefers-reduced-motion: no-preference)',
    // 나머지 좁은 화면(가로로 돌린 휴대폰, 낮고 넓은 창): 손가락 스크롤 그대로 (12/3)
    phone: '(max-width: 899px) and (orientation: landscape) and (prefers-reduced-motion: no-preference), (max-height: 599px) and (orientation: landscape) and (prefers-reduced-motion: no-preference), (orientation: portrait) and (max-width: 1366px) and (max-height: 499px) and (prefers-reduced-motion: no-preference)',
    still: '(prefers-reduced-motion: reduce)',
  };
  const setupMode = (context) => {
    const { motion } = context.conditions;
    pagingAsked = context.conditions.paging;
    const paging = pagingAsked && pagingFits();
    const phone = context.conditions.phone || (pagingAsked && !paging);
    pagingOn = paging;
    const resumeAt = sceneBeforeResize; // 처음 들어올 때는 'opening'
    const resumeSubAt = subBeforeResize;
    const firstHash = startHash; // 처음 주소의 #장면은 어느 모드든 한 번만 (돌린 뒤 옛 주소로 튀지 않게, 12/3)
    startHash = '';
    // 휴대폰 넘기기는 데스크톱 넘기기(.motion)를 그대로 쓰고, 좁은 화면에서 다른 곳만 .paging으로 고친다
    document.documentElement.classList.toggle('motion', motion || paging);
    document.documentElement.classList.toggle('paging', paging);
    document.documentElement.classList.toggle('phone', phone);
    const openingTape = $('.opening .cassette');
    const caseTape = $('.close .case-tape');

    /* ── 장면별 연출: 데스크톱과 휴대폰이 같이 쓴다 ── */

    /* 3: 5초 동안 글이 적히고, 곡이 바뀌면 노래 자리에 새 커버가 들어온다 (0.8초, 앱과 같음).
          쉬는 시간도 타임라인 안에 둔다 (delay는 빨리 감기에 같이 빨라지지 않아서) */
    const buildWriting = () => {
      writeTo(0, false);
      const typing = { n: 0 };
      return gsap.timeline()
        .to({}, { duration: 0.6 })
        .to(typing, { n: fullText.length, duration: 5, ease: 'none', onUpdate: () => writeTo(Math.round(typing.n), true) });
    };

    /* 4: 곡은 처음부터 적혀 있어 저절로 움직이는 것이 없다 (12/7, 앱과 같게). 다른 곡을 누르면 pick()이 적는다 */
    const buildCard = () => gsap.timeline();

    /* 5: 앱의 덮기 순서 (앱의 초 = 타임라인의 초). 0.8초 쉬었다가 되감기 → 1.5초 대표 색 → 2.2초 케이스 윤곽 35%
          → 2.7~3.7초 테이프가 케이스 가운데에서 제자리로 → 닫힘 */
    const caseEl = $('.close .case');
    const unit = () => caseEl.getBoundingClientRect().width / 436;
    const buildClose = () => {
      closed = false;
      if (scene === 'close') setGround();
      const D = 0.8;
      const tl = gsap.timeline({
        defaults: { ease: 'none' },
        onUpdate: () => {
          caseTape.classList.toggle('is-playing', tl.time() < D + 3.7);
          const now = tl.time() >= D + 1.5;
          if (now !== closed) { closed = now; if (scene === 'close') setGround(); }
        },
      });
      tl
        .fromTo(caseTape, { x: () => -24 * unit() }, { x: 0, duration: 1, ease: ease.inOut }, D + 2.7)
        .fromTo($$('.reel-wind', caseTape), { rotation: 0 }, { rotation: 720, duration: 1.2, ease: ease.out }, D)
        .fromTo('.close-ground', { opacity: 0 }, { opacity: 1, duration: 0.6, ease: ease.inOut }, D + 1.5)
        .fromTo('.close .case-shell', { opacity: 0 }, { opacity: 0.35, duration: 0.5, ease: ease.in }, D + 2.2)
        .to('.close .case-shell', { opacity: 1, '--case-edge': 0.75, duration: 0.25, ease: ease.out }, D + 3.7)
        .to(['.close .case-spine', '.close .case-front'], { opacity: 1, duration: 0.25, ease: ease.out }, D + 3.7)
        .to('.close .case-shell', { '--case-edge': 0.45, duration: 0.4, ease: ease.out }, D + 3.95);
      return tl;
    };

    /* 6: 달력 칸이 커버로 차례로 채워진다 */
    const buildCalendar = () => gsap.timeline().from('.day', { opacity: 0, duration: 0.4, stagger: 0.025, ease: ease.out }, 0.2);

    /* 7: 트랙 목록이 차례로 떠오른다 (한 번. 끝은 글자뿐이라 짧고 조용하게, 12/10) */
    const buildEnd = () => gsap.timeline()
      .fromTo('.track-list li', { y: 12, opacity: 0 }, { y: 0, opacity: 1, duration: 0.5, stagger: 0.08, ease: ease.out }, 0.2);

    if (!motion && !paging && !phone) {
      // 움직이지 않는 화면: 장면마다 끝 모습. 케이스는 덮은 뒤라 대표 색 바탕
      openingTape.classList.add('is-playing');
      writeTo(fullText.length, false);
      closed = true;
      ['opening', 'writing', 'card', 'close', 'rewind', 'end'].forEach((name) => watchScene(name));
      return () => { closed = false; };
    }

    if (phone) {
      /* 휴대폰 (12/3): 스크롤은 손가락 그대로. 장면이 화면에 들어오기 시작하면 처음 모습으로 만들어 두고,
         그 장면의 그림이 화면 아래에서 30%쯤 올라오면 한 번 재생한다. 되돌아 올라가면 끝 모습 그대로 (반쯤 보이는 장면이 튀지 않게) */
      const made = [];
      const playOnce = (trigger, build) => {
        let tl = null;
        const done = resumeAt !== 'opening' && $(trigger).closest(`.${resumeAt === 'tape' ? 'opening' : resumeAt}`); // 돌리기 전에 보던 장면은 다시 재생하지 않고 끝 모습으로
        ScrollTrigger.create({ trigger, start: 'top bottom', once: true, onEnter: () => { tl = build().pause(0); made.push(tl); } });
        ScrollTrigger.create({ trigger, start: 'top 70%', once: true, onEnter: () => { if (tl) { if (done) tl.progress(1); else tl.play(0); } } });
      };
      /* 1·2: 사진과 테이프가 위아래로 따로 있어서, 테이프가 올라오면 라벨의 커버 칸에 사진이 살짝 커졌다가 자리 잡고
             → 곡 이름이 적히고 → 그날이 돌아와요 (데스크톱 첫 화면의 뒷부분과 같은 순서) */
      const buildOpeningPhone = () => {
        openingTape.classList.remove('is-playing'); // 릴은 곡 이름이 적힐 때 돌기 시작한다
        return gsap.timeline()
        .fromTo('.opening .slot-img', { opacity: 0, scale: 1.35 }, { opacity: 1, scale: 1, duration: 0.9, ease: ease.inOut }, 0.1)
        .fromTo('.opening .label-song', { clipPath: 'inset(0 100% 0 0)' }, { clipPath: 'inset(0 0% 0 0)', duration: 0.4, ease: 'none' }, 1)
        .call(() => openingTape.classList.add('is-playing'), null, 1)
        .fromTo('.line2', { opacity: 0, y: 14 }, { opacity: 1, y: 0, duration: 0.45 }, 1.3)
        .fromTo('.opening-sub', { opacity: 0 }, { opacity: 1, duration: 0.4 }, 1.6);
      };
      ['opening', 'writing', 'card', 'close', 'rewind', 'end'].forEach((name) => watchScene(name));
      // 기준은 장면마다 주인공 그림 (장면 맨 위의 여백·제목이 보일 때 시작하면 그림은 아직 화면 밖이다)
      playOnce('.opening .cassette', buildOpeningPhone);
      playOnce('.writing .win', buildWriting);
      playOnce('.card-tape', buildCard);
      playOnce('.close .case', buildClose);
      playOnce('.cal-grid', buildCalendar);
      playOnce('.track-list', buildEnd);
      // 넘기기에서 가져온 걸음·장 번호를 들고 있다가, 사용자가 스크롤하기 전에 다시 돌리면 그대로 돌려준다
      stacked.tape = resumeAt === 'tape';
      if (secondPage[resumeAt]) stacked[resumeAt] = resumeSubAt;
      keepStackedUntil = performance.now() + 800;
      // 이어 볼 장면을 화면 가운데에 (지금 장면은 화면 가운데로 정하므로). 화면보다 길면 맨 위에
      if (resumeAt !== 'opening') requestAnimationFrame(() => {
        const el = resumeAt === 'tape' ? $('.opening .tape-wrap') : resumeSubAt && secondPage[resumeAt] ? $(secondPage[resumeAt]) : $(`.${resumeAt}`);
        el.scrollIntoView({ block: el.offsetHeight < innerHeight ? 'center' : 'start' });
      });
      return () => {
        made.forEach((t) => t.revert());
        openingTape.classList.add('is-playing');
        caseTape.classList.remove('is-playing');
      };
    }

    /* 넘기기: 한 번 쓸면 세기와 상관없이 한 장. 연출 중에 아래로 쓸면 빨리 감기 (위로는 언제든).
       같은 손짓(바퀴 신호 사이가 0.2초 안쪽, 트랙패드 관성 포함)으로는 한 번만 넘긴다 */
    const pages = $$('.scene');
    const pageTop = (i) => pages[i].getBoundingClientRect().top + scrollY;
    // 화면 하나의 높이: 데스크톱은 창 높이, 휴대폰 넘기기는 장 높이(CSS --page = lvh + 4.5rem, 막대 뒤까지 보이는 높이, 12/10)
    const pageProbe = document.createElement('div');
    pageProbe.style.cssText = 'position:absolute;top:0;left:0;width:0;height:var(--page);visibility:hidden;pointer-events:none';
    if (paging) document.body.append(pageProbe);
    const viewH = () => (paging ? pageProbe.offsetHeight : innerHeight);
    // 휴대폰 넘기기의 끝 장은 장 높이에 두고 그 안의 스크롤 칸에서 내린다 (5단계, 12/10).
    // 데스크톱처럼 화면 전체를 스크롤하면, 맨 위에서 손가락을 내릴 때 앞 장면에 반쯤 걸쳐 멈춘다 (터치는 휠처럼 막을 수 없다)
    const inner = paging ? $('.end') : null;
    // 두 손가락으로 확대해 둔 동안은 넘기지 않는다: 한 손가락은 확대한 화면을 옮기는 데 쓴다 (12/10 검토)
    const zoomed = () => !!window.visualViewport && visualViewport.scale > 1.01;
    const innerAt = (i) => !!inner && pages[i] === inner;
    // 한 장면 = 여러 장: 그 장면 안에서 한 장씩 멈춘다 (3단계, 12/10). 쓰는 동안·오늘의 노래를 두 장으로 나눴다가
    // 설명 장이 비어 보여 한 장으로 합쳤다 (사용자). 지금은 쓰는 곳이 없지만 일기 보기 등에 다시 쓸 수 있어 남긴다
    const twoPage = [];
    const stopsOf = (i) => (paging && twoPage.includes(pages[i].id) ? 2 : 1);
    const isTall = (i) => stopsOf(i) === 1 && pages[i].offsetHeight > viewH() + 2;
    const freeAt = (i) => isTall(i) || innerAt(i); // 넘기기를 쉬고 그 장 안에서 스크롤하는 장
    let index = 0;
    let sub = 0; // 두 장 장면에서 지금 몇째 장 (0부터)
    subNow = () => sub;
    sceneNow = () => pages[index].id;
    let moving = false;
    let gesture = 0;
    let usedGesture = -1;
    let moveGesture = -1; // 장을 넘기게 한 손짓 (도착한 뒤 남은 관성은 버린다)
    let lastWheel = 0;
    const scroller = { y: 0 };
    let scrollTween = null;

    let wheelTo = null; // 긴 장면 안에서 휠로 가려는 스크롤 위치
    // 긴 장면 안의 휠 스크롤: 가려는 자리로 0.3초 동안 부드럽게 따라간다 (마우스 휠의 큰 한 칸도 뚝 끊기지 않게)
    const glide = (y) => {
      if (wheelTo === null) scroller.y = scrollY; // isActive()는 트윈의 첫 틱 전에는 거짓이라 wheelTo로 판단한다
      wheelTo = y;
      if (scrollTween) scrollTween.kill();
      scrollTween = gsap.to(scroller, { y, duration: 0.3, ease: 'power3.out', onUpdate: () => window.scrollTo(0, scroller.y), onComplete: () => { wheelTo = null; } });
    };
    // 키보드 스크롤이나 높이 다시 재기가 휠 미끄러짐에 덮이지 않게 멈춘다
    const stopGlide = () => { if (wheelTo !== null && scrollTween) scrollTween.kill(); wheelTo = null; };
    let jump = false; // 참이면 미끄러지지 않고 바로 그 장에 선다 (돌린 뒤 이어 보기, #장면 주소)
    let from = null; // 휠로 넘어가는 중이면 떠나온 장 (휠로 반대쪽을 쓸면 되돌아간다. 점·키보드로 넘긴 것은 되돌리지 않는다)
    const goTo = (i, s = 0) => {
      if (i < 0 || i >= pages.length) return;
      from = null;
      index = i;
      sub = Math.min(Math.max(s, 0), stopsOf(i) - 1);
      moving = true;
      moveGesture = gesture;
      observer.enable(); // 넘어가는 동안 바퀴가 스크롤을 흔들지 않게
      // 위로 돌아갈 때 화면보다 긴 장면은 그 끝에 선다
      const target = isTall(i) && pageTop(i) < scrollY ? pageTop(i) + pages[i].offsetHeight - viewH() : pageTop(i) + sub * viewH();
      if (innerAt(i) && !jump) inner.scrollTop = 0; // 끝 장은 맨 위부터
      scroller.y = scrollY;
      if (scrollTween) scrollTween.kill();
      wheelTo = null;
      scrollTween = gsap.to(scroller, {
        y: target,
        duration: jump ? 0 : 0.9,
        immediateRender: jump, // to()는 시간이 0이어도 다음 틱에 그린다. 그 한 프레임에 점 1이 보이지 않게
        ease: 'power2.inOut',
        onUpdate: () => window.scrollTo(0, scroller.y),
        onComplete: () => {
          moving = false;
          moveGesture = gesture; // 넘어가는 동안 시작한 손짓의 관성도 버린다
          if (freeAt(i)) observer.disable(); else observer.enable();
          // Tab이 다음에 갈 출발점도 이 장면으로 (12/3)
          if (!pages[i].contains(document.activeElement)) pages[i].focus({ preventScroll: true });
          // 점으로 첫 화면을 떠났으면 돌아올 때 테이프가 보이게
          if (i !== 0 && openingStep === 0) { opening.pause().progress(1); openingStep = 1; }
        },
      });
    };
    const step = (dir, e) => {
      if (gesture === usedGesture) return; // 같은 손짓이 이어지는 중
      usedGesture = gesture;
      if (moving) {
        // 넘어가는 중에 휠로 반대쪽을 쓸면 떠나온 장으로 되돌아간다 (12/10, 데스크톱에서 멈칫. 전에는 도착할 때까지 무시했다).
        // 손가락·키보드는 그대로
        if (e && e.type === 'wheel' && from && dir === Math.sign(from.i - index || from.s - sub)) goTo(from.i, from.s); // 한 번만 (goTo가 from을 지운다)
        return;
      }
      if (dir > 0 && playingNow()) { fastForward(); return; } // 연출 중: 끝 모습까지 빨리 감기
      if (index === 0 && dir > 0 && openingStep === 0) { playOpening(); return; }
      if (index === 0 && dir < 0 && openingStep === 1) { rewindOpening(); return; }
      if (e && e.type === 'wheel') wheelMove(dir); else move(dir);
    };
    // 한 장 앞뒤로: 두 장 장면 안이면 그 안에서, 아니면 옆 장면으로 (위로 가면 그 장면의 마지막 장에 선다)
    const move = (dir) => {
      const s = sub + dir;
      if (s >= 0 && s < stopsOf(index)) { goTo(index, s); return; }
      const i = index + dir;
      if (i >= 0 && i < pages.length) goTo(i, dir < 0 ? stopsOf(i) - 1 : 0);
    };
    const wheelMove = (dir) => { const was = { i: index, s: sub }; move(dir); if (moving) from = was; };

    // 지금 장면의 연출을 남은 시간과 상관없이 0.5초 안에 끝낸다 (테이프 빨리 감기)
    // 연출 중인가: 지금 장의 타임라인이 앞으로 재생되고 있으면 (되감는 중은 아님)
    const playingNow = () => {
      if (sub < stopsOf(index) - 1) return null; // 두 장 장면의 연출은 마지막 장(일기 창)에 있다. 앞 장에서는 빨리 감지 않고 넘긴다
      const t = index === 0 ? opening : running[pages[index].id];
      return t && t.isActive() && !t.reversed() ? t : null;
    };
    const fastForward = () => {
      const t = playingNow();
      if (!t) return;
      const left = (t.duration() - t.time()) / t.timeScale();
      if (left > 0.5) t.timeScale(t.timeScale() * (left / 0.5));
    };
    // Ctrl+바퀴는 핀치·확대라 넘기기에 쓰지 않는다
    // 트랙패드는 손을 뗀 뒤에도 관성 휠이 1~2초 이어져, 다시 쓸어도 200ms 틈이 생기지 않는다 (12/10, 데스크톱 끝 장에서 멈칫).
    // 그래서 휠이 크게 움직였다가(10 이상) 거의 0까지 줄고(4 이하, 관성 꼬리) 다시 커지면 새 손짓으로 센다. 관성은 줄기만 한다.
    // 쓰기 시작할 때 작은 값부터 커지는 것은 앞에 큰 값이 없어서 새 손짓으로 세지 않는다
    // 방향이 바뀌어도 새 손짓이다 (관성은 방향을 바꾸지 않는다. 손짓 끝의 ±1 흔들림은 세지 않는다)
    let wheelPeak = 0;
    let wheelLow = Infinity;
    let wheelSign = 0;
    const countWheel = (e) => {
      if (e.ctrlKey) return;
      const now = performance.now();
      const a = Math.abs(e.deltaY * (e.deltaMode === 1 ? 16 : 1));
      const sign = Math.sign(e.deltaY);
      const again = wheelPeak >= 10 && wheelLow <= 4 && a >= Math.max(10, wheelLow * 3);
      const turned = sign && wheelSign && sign !== wheelSign && a >= 4;
      if (sign && a >= 4) wheelSign = sign;
      if (now - lastWheel > 200 || again || turned) { gesture++; wheelPeak = a; wheelLow = Infinity; }
      else if (a > wheelPeak) { wheelPeak = a; wheelLow = Infinity; }
      else if (a > 0) wheelLow = Math.min(wheelLow, a); // 가로 휠(세로 0)은 세지 않는다
      lastWheel = now;
    };
    // 두 번째 손가락이 닿으면(핀치) 그 터치가 끝날 때까지 넘기지 않는다. 확대 뒤 한 손가락만 남아 움직여도 (12/3)
    const countTouch = (e) => { gesture++; if (e.touches.length > 1) usedGesture = gesture; };
    // 화면보다 긴 장면 안: 평소처럼 스크롤하고, 장면 끝을 넘어가면 그 손짓 그대로 앞뒤 장으로 (12/10).
    // 전에는 끝에서 한 번 멈추고 새로 쓸어야 넘겼는데, Chrome은 첫 휠을 막지 않은 손짓의 나머지(관성 포함)를 막을 수 없게 보낸다.
    // 그래서 장면 안에서 시작한 손짓은 끝에서 멈추지 못하고 앞 장면에 걸쳐 섰다가, 다음 손짓에 튀거나 반응하지 않았다
    const freeWheel = (e) => {
      if (e.ctrlKey || moving || !freeAt(index) || zoomed()) return; // 확대 중에는 브라우저에 맡긴다
      if (gesture === moveGesture) { e.preventDefault(); return; } // 넘기게 한 손짓의 관성은 장면 안을 스크롤하지 않는다
      if (innerAt(index)) {
        // 끝 장의 스크롤 칸: 안에서 스크롤하고, 맨 위에서 새로 올리면 앞 장으로 (아래로는 다음 장이 없다).
        // 칸 끝에서는 화면 전체가 움직이지 않게 막는다. 칸 밖(장면 점 등)의 휠은 칸을 스크롤한다
        const wy = e.deltaY * (e.deltaMode === 1 ? 16 : 1);
        if (!wy) return; // 가로 휠은 이 손짓을 쓰지 않는다 (대각선으로 시작한 손짓이 맨 위에서 넘기도록)
        const atTop = inner.scrollTop <= 0;
        const atBottom = inner.scrollTop + inner.clientHeight >= inner.scrollHeight - 1;
        if (wy < 0 ? !atTop : !atBottom) {
          usedGesture = gesture;
          if (!inner.contains(e.target)) { e.preventDefault(); inner.scrollBy(0, wy); }
          return;
        }
        e.preventDefault();
        if (wy >= 0 || gesture === usedGesture) return;
        usedGesture = gesture;
        wheelMove(-1);
        return;
      }
      const top = pageTop(index);
      const bottom = top + pages[index].offsetHeight - viewH();
      const dy = e.deltaY * (e.deltaMode === 1 ? 16 : 1);
      if (!dy) return;
      // 장면 안의 휠도 Chrome에 맡기지 않고 페이지가 직접 스크롤한다 (12/10). 첫 휠을 막지 않으면 Chrome은 그 손짓의 나머지를
      // 막을 수 없게 보내고 자기 쪽에서 따로 스크롤해서, 장면 끝에서 앞 장으로 넘길 때 넘기는 움직임과 서로 화면을 끌어당겼다
      if (e.cancelable) e.preventDefault();
      const base = wheelTo ?? scrollY; // 미끄러지는 중이면 가려던 자리에서 더한다
      const next = base + dy;
      if (next >= top && next <= bottom) { usedGesture = gesture; if (e.cancelable) glide(next); return; } // 장면 안
      usedGesture = gesture;
      if (!e.cancelable) return; // 브라우저가 스스로 스크롤하는 손짓이면 넘기지 않는다 (둘이 화면을 끌어당기지 않게)
      const edge = dy < 0 ? top : bottom;
      if (Math.abs(base - edge) > 1) { glide(edge); return; } // 끝에 서고 나서 넘긴다 (마우스 한 칸이 끝 몇 줄을 건너뛰지 않게. 트랙패드는 다음 신호에 바로 넘어간다)
      wheelMove(dy < 0 ? -1 : 1); // 앞뒤 장이 없으면(첫 장 위, 마지막 장 아래) 그대로 선다
    };
    const onKey = (e) => {
      const k = e.key;
      if (k === 'Tab') { tabbedAt = performance.now(); return; }
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (k === 'End' && innerAt(index)) { e.preventDefault(); inner.scrollTo({ top: inner.scrollHeight, behavior: 'smooth' }); return; } // 끝 장 안에서는 칸 맨 아래로
      if (k === 'Home' || k === 'End') { e.preventDefault(); if (!e.repeat) goToPage(k === 'Home' ? 0 : dots.length - 1); return; }
      const down = k === 'ArrowDown' || k === 'PageDown' || (k === ' ' && !e.shiftKey);
      const up = k === 'ArrowUp' || k === 'PageUp' || (k === ' ' && e.shiftKey);
      if (!down && !up) return;
      if (k === ' ' && e.target.closest('button')) return;
      e.preventDefault();
      if (moving) return;
      if (innerAt(index)) {
        if (up && inner.scrollTop <= 0) { if (!e.repeat) move(-1); return; }
        const amount = k.startsWith('Arrow') ? 80 : inner.clientHeight * 0.85;
        inner.scrollBy({ top: down ? amount : -amount, behavior: 'smooth' });
        return;
      }
      if (isTall(index)) {
        // 긴 장면 안: 장면 끝까지만 스크롤하고, 끝에서 다시 누르면 앞뒤 장으로
        stopGlide();
        const top = pageTop(index);
        const bottom = top + pages[index].offsetHeight - viewH();
        const edge = down ? bottom : top;
        if (Math.abs(scrollY - edge) > 1) {
          const amount = k.startsWith('Arrow') ? 80 : innerHeight * 0.85;
          window.scrollTo({ top: Math.min(bottom, Math.max(top, scrollY + (down ? amount : -amount))), behavior: 'smooth' });
        } else if (!e.repeat && !(down && index >= pages.length - 1)) move(down ? 1 : -1);
        return;
      }
      if (e.repeat) return; // 누르고 있으면 장면을 끝까지 훑고 지나가지 않게 (긴 장면 안 스크롤은 위에서 이어진다)
      if (down && playingNow()) { fastForward(); return; }
      if (index === 0 && down && openingStep === 0) { playOpening(); return; }
      if (index === 0 && up && openingStep === 1) { rewindOpening(); return; }
      move(down ? 1 : -1);
    };
    window.addEventListener('wheel', countWheel, { passive: true, capture: true });
    window.addEventListener('touchstart', countTouch, { passive: true, capture: true });
    window.addEventListener('wheel', freeWheel, { passive: false });
    // 끝 장의 손가락: 스크롤 칸 맨 위에서 손가락을 내리면 앞 장으로. 화면 전체는 움직이지 않게 막는다
    // (스크롤 칸 밖에서 시작한 손가락도: 장면 점 등). 칸 안에서 내리다 맨 위에 닿은 손짓은 거기서 멈춘다
    let touchY = 0;
    let touchPrevY = 0;
    const innerTouchStart = (e) => { touchY = touchPrevY = e.touches[0].clientY; };
    const innerTouch = (e) => {
      if (e.touches.length > 1 || zoomed()) return;
      // 끝 장에서 앞 장으로 넘기게 한 손가락이 계속 움직여도 화면 전체가 따라 스크롤되지 않게 (넘어가는 동안)
      if (moving && gesture === moveGesture) { if (e.cancelable) e.preventDefault(); return; }
      if (!innerAt(index)) return;
      const y = e.touches[0].clientY;
      const dy = y - touchY;
      const stepY = touchPrevY - y;
      touchPrevY = y;
      const atTop = inner.scrollTop <= 0;
      const atBottom = inner.scrollTop + inner.clientHeight >= inner.scrollHeight - 1;
      if (inner.contains(e.target)) {
        // 칸 안: 칸이 그 방향으로 스크롤할 수 있으면 그대로 둔다. 칸 끝(내용이 다 보이거나 맨 아래)에서는 화면 전체가 밀리지 않게 막는다
        const canScroll = dy < 0 ? !atBottom : dy > 0 ? !atTop : !(atTop && atBottom);
        if (canScroll) { if (!atTop) usedGesture = gesture; return; }
      } else if (stepY > 0 ? !atBottom : !atTop) {
        // 칸 밖(장면 점 등)에서 시작한 손가락: 화면 대신 칸을 스크롤한다
        if (e.cancelable) e.preventDefault();
        inner.scrollBy(0, stepY);
        usedGesture = gesture;
        return;
      }
      if (e.cancelable) e.preventDefault();
      if (moving || dy < 10 || gesture === usedGesture || gesture === moveGesture) return;
      usedGesture = gesture;
      move(-1);
    };
    if (inner) {
      window.addEventListener('touchstart', innerTouchStart, { passive: true });
      window.addEventListener('touchmove', innerTouch, { passive: false });
    }
    window.addEventListener('keydown', onKey);
    const observer = ScrollTrigger.observe({
      target: window,
      type: 'wheel,touch',
      wheelSpeed: -1,
      tolerance: 10,
      preventDefault: true,
      ignoreCheck: (e) => e.ctrlKey || (e.touches && e.touches.length > 1) || zoomed(), // 두 손가락은 확대
      onDown: (self) => step(-1, self.event),
      onUp: (self) => step(1, self.event),
    });
    // 점은 연출을 기다리지 않는다. 점 1·2는 첫 화면의 두 걸음, 그다음부터 장면 하나씩
    goToPage = (d) => {
      if (d > 1) { goTo(d - 1); return; }
      if (index !== 0) {
        opening.pause().progress(d);
        openingStep = d;
        markDots();
        goTo(0);
      } else if (d === 1 && openingStep === 0) playOpening();
      else if (d === 0 && openingStep === 1) rewindOpening();
    };
    // 스크롤 막대를 끌거나 Tab으로 옮겨 갔을 때도 지금 장을 맞춘다
    onSceneEnter = (name) => {
      if (moving || ScrollTrigger.isRefreshing) return; // 높이를 다시 재는 중에는 옛 위치로 장을 바꾸지 않는다 (realign이 맞춘다)
      index = pages.indexOf($(`.${name}`));
      sub = subAt(index, scrollY);
      if (freeAt(index)) observer.disable(); else observer.enable();
    };
    // 두 장 장면에서 위치 y가 몇째 장인지
    const subAt = (i, y) => (stopsOf(i) > 1 ? Math.min(stopsOf(i) - 1, Math.max(0, Math.floor((y - pageTop(i)) / viewH() + 0.5))) : 0);
    // Tab으로 다른 장면의 링크·버튼에 가면 그 장면으로 넘긴다. 긴 장면은 브라우저가 보여 준 자리를 장면 안으로만 맞춘다 (12/3)
    let tabbedAt = -Infinity; // Tab을 누른 때. 다른 앱에서 돌아올 때의 초점 이벤트로는 넘기지 않는다
    const onFocusIn = (e) => {
      if (performance.now() - tabbedAt > 1000) return;
      const page = e.target.closest('.scene');
      const i = pages.indexOf(page);
      if (moving || i < 0) return;
      // 두 장 장면은 초점이 간 것이 있는 장으로 (오늘의 노래 곡 줄은 둘째 장)
      const s = stopsOf(i) > 1 ? subAt(i, e.target.getBoundingClientRect().top + scrollY - viewH() / 2 + 1) : 0;
      if (i === index && s === sub) return;
      if (isTall(i)) { index = i; realign(); } else goTo(i, s);
    };
    pages.forEach((p) => p.setAttribute('tabindex', '-1'));
    document.addEventListener('focusin', onFocusIn);
    history.scrollRestoration = 'manual';
    window.scrollTo(0, 0);

    /* 장면마다: 화면에 보이기 시작할 때 이전 재생을 되돌리고(revert) 처음 모습으로 새로 만들어 두고,
       반쯤 들어왔을 때 처음부터 재생한다 (들어오는 동안 끝 모습이 보였다가 튀지 않게). 끝날 때까지 아래로 못 간다 */
    const running = {};
    const builders = {};
    const prepare = (name) => {
      if (running[name]) running[name].revert();
      running[name] = builders[name]().pause(0);
    };
    let finishFirst = resumeAt; // 돌리기 전에 보던 장면은 다시 재생하지 않고 끝 모습으로
    const play = (name) => {
      if (!running[name] || running[name].progress() > 0) prepare(name);
      running[name].play(0);
      if (name === finishFirst) { finishFirst = null; running[name].progress(1); }
    };
    // playAt: 그 장면의 연출을 시작할 그림. 없으면 장면에 들어올 때 (휴대폰 넘기기의 쓰는 동안은 둘째 장의 일기 창, 12/10)
    const watchPlay = (name, build, playAt) => {
      builders[name] = build;
      ScrollTrigger.create({
        trigger: `.${name}`,
        start: 'top bottom',
        end: 'bottom top',
        // 위로 크게 뛰면 '반쯤'이 먼저 켜져 이미 재생 중일 수 있다: 그때는 다시 만들지 않는다
        onToggle: (self) => { if (self.isActive && scene !== name) prepare(name); },
      });
      if (!playAt) { watchScene(name, () => play(name)); return; }
      watchScene(name);
      ScrollTrigger.create({ trigger: playAt, start: 'top 50%', end: 'bottom 50%', onToggle: (self) => { if (self.isActive) play(name); } });
    };

    /* 1·2: 아래로 쓸면 같은 화면에서 첫 한 줄이 흐려지고, 사진이 작아져 라벨의 커버 칸에 들어간다 → 곡 이름 → 그날이 돌아와요.
           위로 쓸면 거꾸로 감긴다 (두 배 빠르게). 첫 버전(스크롤 위치로 움직이던 것)의 순서와 비율 그대로, S초에 걸쳐 */
    const stage = $('.opening .stage');
    const hero = $('.hero');
    const slot = $('.opening .label-cover');
    const rel = (el) => {
      const a = el.getBoundingClientRect();
      const b = stage.getBoundingClientRect();
      return { x: a.left - b.left, y: a.top - b.top, w: a.width, h: a.height };
    };
    const S = 3.2;
    const buildOpening = () => {
      const tl = gsap.timeline({
        paused: true,
        defaults: { ease: 'none' },
        onUpdate: () => openingTape.classList.toggle('is-playing', tl.progress() > 0.78),
      });
      tl
        // 시작 값을 적어 둔다: 처음 떠오르는 CSS 움직임 중에 만들어지면 투명도 0을 시작 값으로 읽는다
        .fromTo(['.line1', '.cue-wrap', '.hero-shade'], { opacity: 1 }, { opacity: 0, duration: 0.18 * S, immediateRender: false }, 0.04 * S)
        .fromTo(hero,
          { left: 0, top: 0, width: () => stage.clientWidth, height: () => stage.clientHeight, borderRadius: 0 },
          { left: () => rel(slot).x, top: () => rel(slot).y, width: () => rel(slot).w, height: () => rel(slot).h,
            borderRadius: () => parseFloat(getComputedStyle(slot).borderTopLeftRadius), duration: 0.56 * S, ease: ease.inOut }, 0.1 * S)
        .fromTo('.hero-back', { opacity: 1 }, { opacity: 0, duration: 0.56 * S, ease: ease.inOut, immediateRender: false }, 0.1 * S)
        .fromTo(openingTape, { opacity: 0 }, { opacity: 1, duration: 0.3 * S }, 0.3 * S)
        .fromTo('.opening .label-song', { clipPath: 'inset(0 100% 0 0)' }, { clipPath: 'inset(0 0% 0 0)', duration: 0.12 * S }, 0.68 * S)
        .fromTo('.line2', { opacity: 0, y: 14 }, { opacity: 1, y: 0, duration: 0.14 * S }, 0.8 * S)
        .fromTo('.opening-sub', { opacity: 0 }, { opacity: 1, duration: 0.12 * S }, 0.88 * S);
      return tl;
    };
    let opening = buildOpening();
    const playOpening = () => {
      openingStep = 1;
      markDots();
      opening.timeScale(1).play();
    };
    const rewindOpening = () => {
      openingStep = 0;
      markDots();
      opening.timeScale(2).reverse();
    };
    // 창 크기가 바뀌면 사진이 들어갈 칸의 위치를 다시 잰다 (멈춘 자리와 재생 중인지는 그대로)
    const remeasureOpening = () => {
      const p = opening.progress();
      const active = !opening.paused(); // isActive()는 play() 직후 첫 틱 전에는 false라, 막 재생을 건 첫 화면을 멈춘 채로 다시 만들었다
      const back = opening.reversed();
      const scale = opening.timeScale();
      opening.revert();
      opening = buildOpening();
      opening.progress(p).timeScale(scale);
      if (active) { if (back) opening.reverse(); else opening.play(); }
    };
    // 장면 높이나 창 크기가 바뀌면(일기 열기·닫기, 창 크기, 전체 화면) 지금 장에 다시 맞춘다
    const realign = () => {
      if (moving) return;
      stopGlide();
      const top = pageTop(index) + sub * viewH(); // 두 장 장면은 지금 장의 위치에 딱 맞춘다
      const bottom = isTall(index) ? top + pages[index].offsetHeight - viewH() : top;
      const y = Math.min(bottom, Math.max(top, scrollY));
      if (Math.abs(y - scrollY) > 1) window.scrollTo(0, y);
      if (freeAt(index)) observer.disable(); else observer.enable();
    };
    const onRefresh = () => { remeasureOpening(); realign(); };

    // 다음 장면 안내: 멈춰 선 장의 연출이 끝났고 아래에 장면이 더 있으면 가운데 아래 줄을 보인다 (12/10).
    // 첫 화면의 사진은 자기 줄이 있고, 긴 장면·끝 장은 그 안에서 스크롤하니 보이지 않는다
    const cueNext = $('.cue-next');
    const cueLine = cueNext && cueNext.querySelector('.cue');
    // 줄 자리(위·가운데·아래)에 장면 바탕이나 화면만 한 틀이 아닌 것(일기 창, 노래 칸 등)이 있으면 겹치니 보이지 않는다.
    // 휴대폰에서는 쓰는 동안·오늘의 노래의 내용이 화면 아래까지 내려온다. 장면 이름 대신 그 자리를 재서 화면 크기가 바뀌어도 맞는다.
    // 자리가 애매하면 넣지 않는다 (12/10 사용자: 억지로 넣지 않기)
    const cueFree = () => {
      const r = cueLine.getBoundingClientRect();
      return [r.top, r.top + r.height / 2, r.bottom - 1].every((y) => {
        const el = document.elementFromPoint(r.left + r.width / 2, y);
        if (!el) return true;
        const b = el.getBoundingClientRect();
        return pages.includes(el) || el === document.body || (b.width >= innerWidth * 0.95 && b.height >= innerHeight * 0.6);
      });
    };
    let cueSince = 0; // 보여도 되는 상태가 시작된 때 (0 = 아님)
    let cueChecked = 0;
    let cueOn = false;
    const watchCue = () => {
      if (!cueNext) return;
      const want = !moving && index < pages.length - 1 && !freeAt(index) && !(index === 0 && openingStep === 0) && !playingNow();
      const now = performance.now();
      if (!want) cueSince = 0;
      else if (!cueSince) cueSince = now;
      // 연출이 끝나도 CSS로 움직이는 것이 남아 있을 수 있어, 0.6초 뒤부터 0.4초마다 자리를 다시 잰다 (매 프레임 재지 않게)
      let on = false;
      if (want && now - cueSince >= 600) {
        if (now - cueChecked < 400) return;
        cueChecked = now;
        on = cueFree();
      }
      if (on === cueOn) return;
      cueOn = on;
      cueNext.classList.toggle('is-on', on);
      if (on) { cueLine.style.animation = 'none'; void cueLine.offsetWidth; cueLine.style.animation = ''; } // 나타날 때마다 다시 숨 쉰다
    };
    gsap.ticker.add(watchCue);
    ScrollTrigger.addEventListener('refresh', onRefresh);

    watchScene('opening');
    watchPlay('writing', buildWriting, paging && twoPage.includes('writing') ? '.writing .win-wrap' : null);
    watchPlay('card', buildCard);
    watchPlay('close', buildClose);
    watchPlay('rewind', buildCalendar);
    watchPlay('end', buildEnd);

    // #장면 주소로 들어왔으면 그 장으로
    const start = dots.findIndex((a) => a.hash === (firstHash || `#${resumeAt}`));
    // 맨 위에서 미끄러져 가면 돌린 뒤 점 1이 잠깐 보인다 (12/10 시뮬레이터). 바로 그 장에 선다
    jump = true;
    if (start > 0) goToPage(start);
    if (!firstHash && resumeSubAt && stopsOf(index) > 1) goTo(index, resumeSubAt); // 돌리기 전에 둘째 장이었으면 둘째 장으로
    jump = false;
    if (!firstHash && resumeAt === 'tape') opening.progress(1); // 돌리기 전에 테이프였으면 사진이 다시 줄어드는 연출 없이 테이프로

    return () => {
      Object.values(running).forEach((t) => t.revert());
      opening.revert();
      openingStep = 0;
      ScrollTrigger.removeEventListener('refresh', onRefresh);
      gsap.ticker.remove(watchCue);
      if (cueNext) cueNext.classList.remove('is-on');
      if (scrollTween) scrollTween.kill();
      observer.kill();
      window.removeEventListener('wheel', countWheel, { capture: true });
      window.removeEventListener('touchstart', countTouch, { capture: true });
      window.removeEventListener('wheel', freeWheel);
      window.removeEventListener('touchstart', innerTouchStart);
      window.removeEventListener('touchmove', innerTouch);
      window.removeEventListener('keydown', onKey);
      document.removeEventListener('focusin', onFocusIn);
      pages.forEach((p) => p.removeAttribute('tabindex'));
      pageProbe.remove();
      goToPage = null;
      onSceneEnter = null;
      subNow = null;
      sceneNow = null;
      document.documentElement.classList.remove('motion', 'paging');
    };
  };
  // 방식이 바뀌기 직전(정리하기 전)에 지금 장면을 기억해 두고, 다음 방식이 그 장면에서 시작한다
  const setupModes = (context) => {
    const cleanup = setupMode(context);
    return () => {
      remember();
      if (cleanup) cleanup();
    };
  };
  mm.add(modes, setupModes);

  /* ── 릴은 장면이 보이고 나서 5초만 (12/6) ──
     장면이 화면에 들어오거나, 보이는 장면에서 릴이 돌기 시작하면(is-playing이 붙으면) 5초를 다시 센다.
     화면 가운데에서 벗어나면 바로 멈춘다 */
  const spinTimers = new Map();
  const spinFor5s = (sceneEl) => {
    clearTimeout(spinTimers.get(sceneEl));
    sceneEl.classList.add('spin-on');
    spinTimers.set(sceneEl, setTimeout(() => sceneEl.classList.remove('spin-on'), 5000));
  };
  const visibleScenes = new Set();
  const sceneSeen = new IntersectionObserver((entries) => {
    entries.forEach(({ target, isIntersecting }) => {
      if (isIntersecting) { visibleScenes.add(target); spinFor5s(target); return; }
      visibleScenes.delete(target);
      clearTimeout(spinTimers.get(target));
      target.classList.remove('spin-on');
    });
  }, { rootMargin: '-35% 0px -35% 0px' }); // 화면 가운데 띠에 걸친 장면만 (가장자리만 걸친 다음 장면이 미리 5초를 쓰지 않게)
  $$('.scene').forEach((el) => sceneSeen.observe(el));
  new MutationObserver((records) => {
    records.forEach(({ target, oldValue }) => {
      const started = target.classList.contains('is-playing') && !/\bis-playing\b/.test(oldValue || '');
      const sceneEl = target.closest('.scene');
      if (started && visibleScenes.has(sceneEl)) spinFor5s(sceneEl);
    });
  }).observe(document.body, { subtree: true, attributes: true, attributeFilter: ['class'], attributeOldValue: true });

  // 글꼴이 늦게 들어오면 글 높이가 바뀐다. 넘기기가 맞는지 다시 재서 달라졌으면 방식을 다시 고른다
  // 넘기기가 맞는지 다시 재서 달라졌으면 방식을 다시 고른다. 글꼴이 늦게 들어올 때, 그리고 방식 조건은 그대로인데 창 크기만 바뀔 때
  // (Safari 글자 크기, 아이패드 화면 나누기, 창 줄이기. 12/10 검토, 사용자)
  // 주소 막대만 접히고 펴질 때는 폭·lvh·svh가 그대로라 결과도 같다. 그때는 재지 않는다 (재면 손가락 스크롤 중 위치를 건드린다)
  const sizeKey = () => {
    const probe = document.createElement('div');
    probe.style.cssText = 'position:absolute;top:0;left:0;width:0;height:100lvh;visibility:hidden;pointer-events:none';
    document.body.append(probe);
    const lvh = probe.offsetHeight;
    probe.style.height = '100svh';
    const svh = probe.offsetHeight;
    probe.remove();
    return `${innerWidth} ${lvh} ${svh}`;
  };
  let lastSize = '';
  const recheckPaging = (force) => {
    const size = sizeKey();
    if (!force && size === lastSize) return;
    lastSize = size;
    if (!pagingAsked || pagingFits() === pagingOn) return;
    mm.revert();
    mm = gsap.matchMedia();
    mm.add(modes, setupModes);
  };
  let recheckTimer = 0;
  window.addEventListener('resize', () => { clearTimeout(recheckTimer); recheckTimer = setTimeout(recheckPaging, 300); });
  lastSize = sizeAtRemember = sizeKey();
  document.fonts.ready.then(() => {
    recheckPaging(true);
    ScrollTrigger.refresh();
  });
})();
