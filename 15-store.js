/* بيانات ومحرك الحجز — نسخة تجريبية (البيانات محفوظة على الجهاز نفسه) */
const SHOP = {
  name: 'صالون النخبة',
  tagline: 'حلاقة رجالي · مدينة نصر',
  address: 'شارع عباس العقاد، مدينة نصر، القاهرة',
  phone: '201000000000', /* رقم توضيحي للعرض فقط */
  openHour: 12,
  closeHour: 23,
  stepMinutes: 30,
  daysAhead: 7
};

const SERVICES = [
  { id: 'hair',  name: 'حلاقة شعر',   desc: 'قص وتصفيف بالمقص والماكينة', mins: 30, price: 120 },
  { id: 'beard', name: 'دقن وتحديد',  desc: 'تحديد بالموس وترتيب الدقن',   mins: 20, price: 70  },
  { id: 'both',  name: 'شعر + دقن',   desc: 'الباكدج الكامل على بعض',      mins: 50, price: 160, badge: 'الأكثر طلباً' },
  { id: 'kids',  name: 'حلاقة أطفال', desc: 'بهدوء وسرعة للأطفال',         mins: 25, price: 90  },
  { id: 'skin',  name: 'تنظيف بشرة',  desc: 'ماسك وترطيب وتنظيف',          mins: 30, price: 150 }
];

const BARBERS = [
  { id: 'karim',   name: 'كريم',   role: 'قصات كلاسيك ودقن', initials: 'ك' },
  { id: 'mostafa', name: 'مصطفى', role: 'مودرن وفيد',        initials: 'م' },
  { id: 'yousef',  name: 'يوسف',  role: 'أطفال وبشرة',       initials: 'ي' }
];

const ANY_BARBER = { id: 'any', name: 'أي حلاق متاح', role: 'أول حد فاضي', initials: '؟' };
const STORE_KEY = 'nokhba_bookings_v1';

function pad2(n) { return String(n).padStart(2, '0'); }
function dateISO(d) { return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate()); }
function parseISO(iso) { const p = iso.split('-').map(Number); return new Date(p[0], p[1] - 1, p[2]); }
function timeToMin(t) { const p = t.split(':').map(Number); return p[0] * 60 + p[1]; }
function minToTime(m) { return pad2(Math.floor(m / 60)) + ':' + pad2(m % 60); }
function serviceById(id) { return SERVICES.find(function (s) { return s.id === id; }); }
function barberById(id) { return BARBERS.find(function (b) { return b.id === id; }) || ANY_BARBER; }

function loadBookings() {
  try {
    const raw = localStorage.getItem(STORE_KEY);
    if (raw) return JSON.parse(raw);
  } catch (e) { /* تجاهل */ }
  const seeded = seedBookings();
  saveBookings(seeded);
  return seeded;
}

function saveBookings(list) {
  try { localStorage.setItem(STORE_KEY, JSON.stringify(list)); } catch (e) { /* تجاهل */ }
}

function seedBookings() {
  const today = new Date();
  const d0 = dateISO(today);
  const d1 = dateISO(new Date(today.getTime() + 86400000));
  return [
    { id: 'demo1', code: 'N-1042', date: d0, time: '14:00', serviceId: 'both',  barberId: 'karim',   name: 'محمد عبد الله', phone: '01012345678', status: 'confirmed', createdAt: Date.now() },
    { id: 'demo2', code: 'N-1043', date: d0, time: '16:30', serviceId: 'beard', barberId: 'mostafa', name: 'سيد حسن',       phone: '01123456789', status: 'confirmed', createdAt: Date.now() },
    { id: 'demo3', code: 'N-1044', date: d0, time: '18:00', serviceId: 'hair',  barberId: 'yousef',  name: 'أحمد فتحي',     phone: '01234567890', status: 'pending',   createdAt: Date.now() },
    { id: 'demo4', code: 'N-1045', date: d1, time: '13:00', serviceId: 'hair',  barberId: 'karim',   name: 'عمر خالد',      phone: '01098765432', status: 'confirmed', createdAt: Date.now() }
  ];
}

function bookingMins(b) {
  const s = serviceById(b.serviceId);
  return s ? s.mins : 30;
}

function isFree(bookings, date, barberId, startMin, durMin, excludeId) {
  return !bookings.some(function (b) {
    if (b.date !== date || b.status === 'cancelled' || b.barberId !== barberId) return false;
    if (excludeId && b.id === excludeId) return false;
    const bStart = timeToMin(b.time);
    const bEnd = bStart + bookingMins(b);
    return startMin < bEnd && bStart < startMin + durMin;
  });
}

function slotsFor(bookings, service, barberId, date) {
  const dur = service ? service.mins : 30;
  const openMin = SHOP.openHour * 60;
  const closeMin = SHOP.closeHour * 60;
  const now = new Date();
  const isToday = dateISO(now) === date;
  const nowMin = now.getHours() * 60 + now.getMinutes() + 20;
  const out = [];
  for (let m = openMin; m + dur <= closeMin; m += SHOP.stepMinutes) {
    let free;
    if (barberId === 'any') {
      free = BARBERS.some(function (b) { return isFree(bookings, date, b.id, m, dur); });
    } else {
      free = isFree(bookings, date, barberId, m, dur);
    }
    if (isToday && m < nowMin) continue; /* المواعيد اللي عدّت مش بتظهر */
    out.push({ time: minToTime(m), free: free });
  }
  return out;
}

function pickBarber(bookings, date, time, dur, preferred) {
  if (preferred !== 'any') return preferred;
  const start = timeToMin(time);
  for (let i = 0; i < BARBERS.length; i++) {
    if (isFree(bookings, date, BARBERS[i].id, start, dur)) return BARBERS[i].id;
  }
  return BARBERS[0].id;
}

function newCode(bookings) {
  let code;
  do {
    code = 'N-' + (1000 + Math.floor(Math.random() * 9000));
  } while (bookings.some(function (b) { return b.code === code; }));
  return code;
}

function createBooking(data) {
  const bookings = loadBookings();
  const service = serviceById(data.serviceId);
  const barberId = pickBarber(bookings, data.date, data.time, service.mins, data.barberId);
  const booking = {
    id: 'b' + Date.now() + Math.floor(Math.random() * 100),
    code: newCode(bookings),
    date: data.date,
    time: data.time,
    serviceId: data.serviceId,
    barberId: barberId,
    name: data.name.trim(),
    phone: data.phone.trim(),
    status: 'pending',
    createdAt: Date.now()
  };
  bookings.push(booking);
  saveBookings(bookings);
  return booking;
}

function setStatus(id, status) {
  const bookings = loadBookings();
  const b = bookings.find(function (x) { return x.id === id; });
  if (b) { b.status = status; saveBookings(bookings); }
  return b;
}

const WEEKDAYS = ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];
const MONTHS = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];

function weekdayName(iso) { return WEEKDAYS[parseISO(iso).getDay()]; }
function longDate(iso) { const d = parseISO(iso); return weekdayName(iso) + ' ' + d.getDate() + ' ' + MONTHS[d.getMonth()]; }
function shortDate(iso) { const d = parseISO(iso); return d.getDate() + ' ' + MONTHS[d.getMonth()]; }

function nextDays(n) {
  const out = [];
  const now = new Date();
  for (let i = 0; i < n; i++) {
    out.push(dateISO(new Date(now.getFullYear(), now.getMonth(), now.getDate() + i)));
  }
  return out;
}

function money(n) { return n + ' ج.م'; }
function waLink(text) { return 'https://wa.me/' + SHOP.phone + '?text=' + encodeURIComponent(text); }
