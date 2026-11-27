(function () {
  const $ = function (s, r) { return (r || document).querySelector(s); };

  const state = { step: 1, serviceId: null, barberId: null, date: null, time: null, lastBooking: null };

  const svcList = $('#svcList');
  const barberList = $('#barberList');
  const dateStrip = $('#dateStrip');
  const slotGrid = $('#slotGrid');
  const slotsCount = $('#slotsCount');
  const stepsEl = $('#steps');
  const nextBtn = $('#nextBtn');
  const backBtn = $('#backBtn');
  const sumLbl = $('#sumLbl');
  const sumVal = $('#sumVal');
  const bookingCard = $('#bookingCard');
  const confirmCard = $('#confirmCard');
  const stickyBar = $('#stickyBar');
  const summaryEl = $('#summary');
  const toastEl = $('#toast');

  const ICO_CLOCK = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>';
  const ICO_CHECK = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M20 6 9 17l-5-5"/></svg>';

  let toastTimer = null;
  function toast(msg) {
    toastEl.textContent = msg;
    toastEl.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { toastEl.classList.remove('show'); }, 2400);
  }

  /* ---------- خدمات ---------- */
  function renderServices() {
    svcList.innerHTML = SERVICES.map(function (s) {
      return '<button class="svc' + (state.serviceId === s.id ? ' is-sel' : '') + '" type="button" data-id="' + s.id + '">' +
        '<div class="svc-info">' +
          '<div class="svc-name">' + s.name + (s.badge ? '<span class="svc-badge">' + s.badge + '</span>' : '') + '</div>' +
          '<div class="svc-desc">' + s.desc + '</div>' +
          '<div class="svc-meta">' + ICO_CLOCK + ' ' + s.mins + ' دقيقة</div>' +
        '</div>' +
        '<div class="svc-price">' + s.price + '<small>ج.م</small></div>' +
        '<span class="svc-check">' + ICO_CHECK + '</span>' +
      '</button>';
    }).join('');
  }

  svcList.addEventListener('click', function (e) {
    const btn = e.target.closest('.svc');
    if (!btn) return;
    const id = btn.dataset.id;
    if (state.serviceId !== id) { state.serviceId = id; state.time = null; }
    renderServices();
    updateBar();
  });

  /* ---------- حلاقين ---------- */
  function renderBarbers() {
    const list = [ANY_BARBER].concat(BARBERS);
    barberList.innerHTML = list.map(function (b) {
      const sel = state.barberId === b.id;
      return '<button class="brb' + (sel ? ' is-sel' : '') + '" type="button" data-id="' + b.id + '">' +
        '<span class="avatar' + (b.id === 'any' ? ' any' : '') + '">' + b.initials + '</span>' +
        '<span class="brb-info"><span class="brb-name">' + b.name + '</span><span class="brb-role">' + b.role + '</span></span>' +
        (b.id === 'any' ? '<span class="brb-tag">أسرع</span>' : '') +
      '</button>';
    }).join('');
  }

  barberList.addEventListener('click', function (e) {
    const btn = e.target.closest('.brb');
    if (!btn) return;
    if (state.barberId !== btn.dataset.id) { state.barberId = btn.dataset.id; state.time = null; }
    renderBarbers();
    updateBar();
  });

  /* ---------- مواعيد ---------- */
  function renderDates() {
    const days = nextDays(SHOP.daysAhead);
    if (!state.date) state.date = days[0];
    dateStrip.innerHTML = days.map(function (d) {
      const sel = state.date === d;
      const wd = d === dateISO(new Date()) ? 'النهاردة' : weekdayName(d);
      return '<button class="day' + (sel ? ' is-sel' : '') + '" type="button" role="tab" aria-selected="' + sel + '" data-date="' + d + '">' +
        '<span class="day-wd">' + wd + '</span>' +
        '<span class="day-num">' + parseISO(d).getDate() + '</span>' +
      '</button>';
    }).join('');
  }

  dateStrip.addEventListener('click', function (e) {
    const btn = e.target.closest('.day');
    if (!btn) return;
    state.date = btn.dataset.date;
    state.time = null;
    renderDates();
    renderSlots();
    updateBar();
  });

  function renderSlots() {
    const service = state.serviceId ? serviceById(state.serviceId) : null;
    const barberId = state.barberId || 'any';
    const bookings = loadBookings();
    const slots = slotsFor(bookings, service, barberId, state.date);
    const freeCount = slots.filter(function (s) { return s.free; }).length;

    if (!slots.length || freeCount === 0) {
      slotGrid.innerHTML = '<div class="empty-note" style="grid-column:1/-1">كل المواعيد محجوزة في اليوم ده. جرّب يوم تاني من فوق.</div>';
      slotsCount.textContent = '';
      return;
    }

    slotGrid.innerHTML = slots.map(function (s) {
      const sel = state.time === s.time;
      return '<button class="slot' + (sel ? ' is-sel' : '') + '" type="button" data-time="' + s.time + '"' +
        (s.free ? '' : ' disabled aria-disabled="true"') + '>' + s.time + '</button>';
    }).join('');

    slotsCount.textContent = freeCount + ' ميعاد متاح';
  }

  slotGrid.addEventListener('click', function (e) {
    const btn = e.target.closest('.slot');
    if (!btn || btn.disabled) return;
    state.time = btn.dataset.time;
    renderSlots();
    updateBar();
  });

  /* ---------- ملخص الخطوة 4 ---------- */
  function renderSummary() {
    const s = serviceById(state.serviceId);
    const b = barberById(state.barberId || 'any');
    summaryEl.innerHTML =
      '<div class="summary-row"><span>الخدمة</span><span>' + (s ? s.name : '—') + '</span></div>' +
      '<div class="summary-row"><span>الحلاق</span><span>' + b.name + '</span></div>' +
      '<div class="summary-row"><span>الميعاد</span><span>' + longDate(state.date) + ' · ' + state.time + '</span></div>' +
      '<div class="summary-row"><span>المدة</span><span>' + (s ? s.mins : 0) + ' دقيقة</span></div>' +
      '<div class="summary-row summary-total"><span>الإجمالي (يتدفع في الصالون)</span><span>' + (s ? money(s.price) : '—') + '</span></div>';
  }

  /* ---------- شريط أسفل ---------- */
  function updateBar() {
    const s = state.serviceId ? serviceById(state.serviceId) : null;
    const b = state.barberId ? barberById(state.barberId) : null;

    if (s) {
      sumLbl.textContent = s.name + (b ? ' · ' + b.name : '') + (state.time ? ' · ' + state.time : '');
      sumVal.textContent = money(s.price);
    } else {
      sumLbl.textContent = 'اختار الخدمة الأول';
      sumVal.textContent = '—';
    }

    const ok = state.step === 1 ? !!state.serviceId
      : state.step === 2 ? !!state.barberId
      : state.step === 3 ? !!state.time
      : true;

    nextBtn.disabled = !ok;
    nextBtn.textContent = state.step === 4 ? 'تأكيد الحجز' : 'التالي';
    backBtn.classList.toggle('is-hidden', state.step === 1);
  }

  /* لو اليوم الحالي مفيش فيه مواعيد فاضية، ننقّل تلقائي لأول يوم فيه مواعيد */
  function ensureAvailableDate() {
    const service = state.serviceId ? serviceById(state.serviceId) : null;
    const bookings = loadBookings();
    const barberId = state.barberId || 'any';
    const days = nextDays(SHOP.daysAhead);
    if (state.date && slotsFor(bookings, service, barberId, state.date).some(function (s) { return s.free; })) return;
    const found = days.filter(function (d) {
      return slotsFor(bookings, service, barberId, d).some(function (s) { return s.free; });
    })[0];
    state.date = found || days[0];
  }

  /* ---------- خطوات ---------- */
  function setStep(n) {
    state.step = n;
    document.querySelectorAll('.panel').forEach(function (p) {
      p.classList.toggle('is-active', Number(p.dataset.panel) === n);
    });
    document.querySelectorAll('.step').forEach(function (el) {
      const k = Number(el.dataset.step);
      el.classList.toggle('is-active', k === n);
      el.classList.toggle('is-done', k < n);
    });
    const lines = document.querySelectorAll('.step-line');
    lines.forEach(function (l, i) { l.classList.toggle('is-done', i + 1 < n); });

    if (n === 3) { ensureAvailableDate(); renderDates(); renderSlots(); }
    if (n === 4) { renderSummary(); }
    updateBar();
  }

  backBtn.addEventListener('click', function () {
    if (state.step > 1) setStep(state.step - 1);
  });

  nextBtn.addEventListener('click', function () {
    if (nextBtn.disabled) return;
    if (state.step < 4) {
      setStep(state.step + 1);
      if (state.step === 4) { $('#name').focus({ preventScroll: true }); }
      return;
    }
    submitBooking();
  });

  /* ---------- تحقق وإرسال ---------- */
  const fName = $('#fName'), fPhone = $('#fPhone');
  const nameInput = $('#name'), phoneInput = $('#phone');

  function validName() { return nameInput.value.trim().length >= 3; }
  function validPhone() { return /^01[0125]\d{8}$/.test(phoneInput.value.trim()); }

  nameInput.addEventListener('input', function () { if (validName()) fName.classList.remove('has-err'); });
  phoneInput.addEventListener('input', function () {
    phoneInput.value = phoneInput.value.replace(/\D/g, '').slice(0, 11);
    if (validPhone()) fPhone.classList.remove('has-err');
  });

  function submitBooking() {
    let bad = false;
    if (!validName()) { fName.classList.add('has-err'); bad = true; }
    if (!validPhone()) { fPhone.classList.add('has-err'); bad = true; }
    if (bad) {
      toast('راجع الاسم ورقم الموبايل');
      (validName() ? phoneInput : nameInput).focus();
      return;
    }

    const booking = createBooking({
      serviceId: state.serviceId,
      barberId: state.barberId,
      date: state.date,
      time: state.time,
      name: nameInput.value,
      phone: phoneInput.value
    });
    state.lastBooking = booking;
    showConfirm(booking);
  }

  function showConfirm(b) {
    const s = serviceById(b.serviceId);
    const br = barberById(b.barberId);
    $('#ticket').innerHTML =
      '<div class="ticket-code"><span>كود الحجز</span><strong>' + b.code + '</strong></div>' +
      '<div class="ticket-rows">' +
        '<div class="ticket-row"><span>الخدمة</span><span>' + s.name + '</span></div>' +
        '<div class="ticket-row"><span>الحلاق</span><span>' + br.name + '</span></div>' +
        '<div class="ticket-row"><span>اليوم</span><span>' + longDate(b.date) + '</span></div>' +
        '<div class="ticket-row"><span>الساعة</span><span>' + b.time + '</span></div>' +
        '<div class="ticket-row"><span>المدة</span><span>' + s.mins + ' دقيقة</span></div>' +
        '<div class="ticket-row"><span>الاسم</span><span>' + b.name + '</span></div>' +
        '<div class="ticket-row"><span>الموبايل</span><span>' + b.phone + '</span></div>' +
        '<div class="ticket-row"><span>الإجمالي</span><span>' + money(s.price) + '</span></div>' +
      '</div>';

    const msg = 'حجز جديد في ' + SHOP.name + '\nكود الحجز: ' + b.code + '\n' + s.name + ' مع ' + br.name +
      '\n' + longDate(b.date) + ' الساعة ' + b.time + '\nالاسم: ' + b.name + '\nالموبايل: ' + b.phone;
    $('#waBtn').href = waLink(msg);

    bookingCard.hidden = true;
    confirmCard.hidden = false;
    stickyBar.style.display = 'none';
    confirmCard.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  $('#againBtn').addEventListener('click', function () {
    state.serviceId = null; state.barberId = null; state.time = null; state.date = null; state.step = 1;
    nameInput.value = ''; phoneInput.value = '';
    fName.classList.remove('has-err'); fPhone.classList.remove('has-err');
    renderServices(); renderBarbers();
    confirmCard.hidden = true;
    bookingCard.hidden = false;
    stickyBar.style.display = '';
    setStep(1);
    bookingCard.scrollIntoView({ behavior: 'smooth', block: 'start' });
  });

  /* ---------- تشغيل ---------- */
  const hourNow = new Date().getHours();
  const liveTxt = $('#liveTxt');
  if (liveTxt && !(hourNow >= SHOP.openHour && hourNow < SHOP.closeHour)) liveTxt.textContent = 'بنفتح 12 الظهر';

  renderServices();
  renderBarbers();
  setStep(1);
})();
