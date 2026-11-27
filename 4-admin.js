(function () {
  const $ = function (s, r) { return (r || document).querySelector(s); };
  const PIN = '1234';

  const gate = $('#gate'), dash = $('#dash'), pinInput = $('#pin'), pinErr = $('#pinErr');
  const dateStrip = $('#dateStrip'), bkList = $('#bkList'), listTitle = $('#listTitle');
  const stCount = $('#stCount'), stRevenue = $('#stRevenue'), stPending = $('#stPending');
  const addPanel = $('#addPanel');
  const toastEl = $('#toast');

  let selectedDate = dateISO(new Date());

  const ICO_CALL = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1 1 .4 1.9.7 2.8a2 2 0 0 1-.5 2.1L8.1 9.9a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.5c.9.3 1.8.6 2.8.7a2 2 0 0 1 1.7 2Z"/></svg>';
  const ICO_WA = '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12.04 2C6.6 2 2.2 6.4 2.2 11.84c0 1.9.53 3.68 1.46 5.2L2 22l5.1-1.6a9.8 9.8 0 0 0 4.94 1.34h.01c5.43 0 9.84-4.4 9.84-9.84C21.9 6.4 17.48 2 12.04 2Zm5.75 13.9c-.24.68-1.4 1.3-1.93 1.35-.53.05-1.03.24-3.5-.73-2.96-1.17-4.8-4.24-4.95-4.44-.14-.2-1.16-1.55-1.16-2.95 0-1.4.73-2.09 1-2.38.24-.27.53-.34.72-.34h.5c.16 0 .38-.06.6.44.24.56.8 1.95.87 2.09.07.14.12.3.02.5-.1.2-.15.32-.29.5-.15.17-.3.38-.44.51-.14.14-.29.3-.12.58.17.29.73 1.2 1.57 1.94 1.07.95 1.98 1.25 2.26 1.39.29.15.46.12.63-.07.17-.2.72-.85.92-1.14.2-.29.4-.24.66-.15.27.1 1.7.8 1.99.95.29.15.48.22.55.34.07.12.07.7-.17 1.38Z"/></svg>';
  const ICO_OK = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M20 6 9 17l-5-5"/></svg>';
  const ICO_X = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"><path d="M18 6 6 18M6 6l12 12"/></svg>';
  const ICO_UNDO = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 7v6h6"/><path d="M3.5 13a9 9 0 1 0 2.1-9.4L3 7"/></svg>';

  let toastTimer = null;
  function toast(msg) {
    toastEl.textContent = msg;
    toastEl.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { toastEl.classList.remove('show'); }, 2200);
  }

  /* ---------- دخول ---------- */
  function tryPin() {
    if (pinInput.value.trim() === PIN) {
      try { sessionStorage.setItem('nokhba_admin', '1'); } catch (e) {}
      openDash();
    } else {
      pinErr.textContent = 'الرمز غلط، جرّب تاني';
      pinInput.value = '';
      pinInput.focus();
    }
  }

  function openDash() {
    gate.hidden = true;
    dash.hidden = false;
    renderAll();
  }

  $('#pinBtn').addEventListener('click', tryPin);
  pinInput.addEventListener('keydown', function (e) { if (e.key === 'Enter') tryPin(); });
  pinInput.addEventListener('input', function () {
    pinInput.value = pinInput.value.replace(/\D/g, '').slice(0, 4);
    pinErr.textContent = '';
  });

  /* ---------- إحصاءات ---------- */
  function renderStats() {
    const all = loadBookings();
    const today = dateISO(new Date());
    const todays = all.filter(function (b) { return b.date === today && b.status !== 'cancelled'; });
    const revenue = todays.reduce(function (sum, b) {
      const s = serviceById(b.serviceId);
      return sum + (s ? s.price : 0);
    }, 0);
    const pending = todays.filter(function (b) { return b.status === 'pending'; }).length;
    stCount.textContent = todays.length;
    stRevenue.innerHTML = revenue + '<small> ج.م</small>';
    stPending.textContent = pending;
  }

  /* ---------- شريط الأيام ---------- */
  function renderDates() {
    const days = nextDays(SHOP.daysAhead);
    dateStrip.innerHTML = days.map(function (d) {
      const sel = selectedDate === d;
      const wd = d === dateISO(new Date()) ? 'النهاردة' : weekdayName(d);
      return '<button class="day' + (sel ? ' is-sel' : '') + '" type="button" data-date="' + d + '">' +
        '<span class="day-wd">' + wd + '</span><span class="day-num">' + parseISO(d).getDate() + '</span></button>';
    }).join('');
    listTitle.textContent = selectedDate === dateISO(new Date()) ? 'حجوزات النهاردة' : 'حجوزات ' + longDate(selectedDate);
  }

  dateStrip.addEventListener('click', function (e) {
    const btn = e.target.closest('.day');
    if (!btn) return;
    selectedDate = btn.dataset.date;
    renderDates();
    renderList();
  });

  /* ---------- قائمة الحجوزات ---------- */
  const STATUS_LBL = { pending: 'محتاج تأكيد', confirmed: 'متأكد', done: 'تم', cancelled: 'ملغي' };

  function renderList() {
    const all = loadBookings();
    const list = all
      .filter(function (b) { return b.date === selectedDate; })
      .sort(function (a, b) { return timeToMin(a.time) - timeToMin(b.time); });

    if (!list.length) {
      bkList.innerHTML = '<div class="empty"><strong>مفيش حجوزات في اليوم ده</strong>الحجوزات الجديدة من الموقع هتظهر هنا على طول.</div>';
      return;
    }

    bkList.innerHTML = list.map(function (b) {
      const s = serviceById(b.serviceId);
      const br = barberById(b.barberId);
      const end = minToTime(timeToMin(b.time) + bookingMins(b));
      const phone = b.phone.replace(/\D/g, '');
      const waPhone = phone.startsWith('0') ? '2' + phone : phone;

      let actions = '';
      if (b.status === 'pending') {
        actions = '<button class="abtn ok" data-act="confirmed" data-id="' + b.id + '">' + ICO_OK + ' تأكيد</button>' +
                  '<button class="abtn bad" data-act="cancelled" data-id="' + b.id + '">' + ICO_X + ' إلغاء</button>';
      } else if (b.status === 'confirmed') {
        actions = '<button class="abtn neutral" data-act="done" data-id="' + b.id + '">' + ICO_OK + ' تم الحلاقة</button>' +
                  '<button class="abtn bad" data-act="cancelled" data-id="' + b.id + '">' + ICO_X + ' إلغاء</button>';
      } else {
        actions = '<button class="abtn neutral wide" data-act="pending" data-id="' + b.id + '">' + ICO_UNDO + ' رجّع الحجز</button>';
      }

      return '<article class="bk' + (b.status === 'cancelled' ? ' is-cancelled' : '') + '">' +
        '<div class="bk-main">' +
          '<div class="bk-time"><strong>' + b.time + '</strong><span>لحد ' + end + '</span></div>' +
          '<div class="bk-info">' +
            '<div class="bk-name">' + b.name + '<span class="pill ' + b.status + '">' + STATUS_LBL[b.status] + '</span></div>' +
            '<div class="bk-svc">' + (s ? s.name : '—') + ' · ' + br.name + ' · كود ' + b.code + '</div>' +
            '<div class="bk-meta">' + b.phone + '</div>' +
          '</div>' +
          '<div class="bk-price">' + (s ? s.price : 0) + ' ج.م</div>' +
        '</div>' +
        '<div class="bk-actions">' +
          '<a class="abtn wa" href="https://wa.me/' + waPhone + '?text=' + encodeURIComponent('أهلاً ' + b.name + '، حجزك في ' + SHOP.name + ' الساعة ' + b.time + ' بكود ' + b.code + '.') + '" target="_blank" rel="noopener">' + ICO_WA + ' واتساب</a>' +
          '<a class="abtn" href="tel:' + phone + '">' + ICO_CALL + ' اتصال</a>' +
          actions +
        '</div>' +
      '</article>';
    }).join('');
  }

  bkList.addEventListener('click', function (e) {
    const btn = e.target.closest('[data-act]');
    if (!btn) return;
    setStatus(btn.dataset.id, btn.dataset.act);
    renderList();
    renderStats();
    toast('تم تحديث حالة الحجز');
  });

  /* ---------- حجز يدوي ---------- */
  function openAdd() {
    addPanel.classList.toggle('is-open');
    if (!addPanel.classList.contains('is-open')) return;
    $('#mSvc').innerHTML = SERVICES.map(function (s) {
      return '<option value="' + s.id + '">' + s.name + ' — ' + s.price + ' ج.م</option>';
    }).join('');
    $('#mBrb').innerHTML = [ANY_BARBER].concat(BARBERS).map(function (b) {
      return '<option value="' + b.id + '">' + b.name + '</option>';
    }).join('');
    refreshManualTimes();
  }

  function refreshManualTimes() {
    const svc = serviceById($('#mSvc').value);
    const brb = $('#mBrb').value;
    const slots = slotsFor(loadBookings(), svc, brb, selectedDate).filter(function (s) { return s.free; });
    $('#mTime').innerHTML = slots.length
      ? slots.map(function (s) { return '<option value="' + s.time + '">' + s.time + '</option>'; }).join('')
      : '<option value="">مفيش مواعيد فاضية</option>';
  }

  $('#mSvc').addEventListener('change', refreshManualTimes);
  $('#mBrb').addEventListener('change', refreshManualTimes);
  $('#addBtn').addEventListener('click', openAdd);
  $('#mCancel').addEventListener('click', function () { addPanel.classList.remove('is-open'); });

  $('#mSave').addEventListener('click', function () {
    const time = $('#mTime').value;
    const name = $('#mName').value.trim();
    const phone = $('#mPhone').value.replace(/\D/g, '').slice(0, 11);
    if (!time) { toast('مفيش مواعيد فاضية في اليوم ده'); return; }
    if (name.length < 3) { toast('اكتب اسم العميل'); return; }
    if (!/^01[0125]\d{8}$/.test(phone)) { toast('رقم الموبايل غير صحيح'); return; }

    createBooking({ serviceId: $('#mSvc').value, barberId: $('#mBrb').value, date: selectedDate, time: time, name: name, phone: phone });
    $('#mName').value = ''; $('#mPhone').value = '';
    addPanel.classList.remove('is-open');
    renderAll();
    toast('تمت إضافة الحجز');
  });

  function renderAll() { renderStats(); renderDates(); renderList(); }

  /* ---------- تشغيل ---------- */
  try {
    if (sessionStorage.getItem('nokhba_admin') === '1') openDash();
  } catch (e) {}
})();
