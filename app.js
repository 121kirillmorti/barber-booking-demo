const $ = (id) => document.getElementById(id), root = document.documentElement;
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), smooth = (t) => t * t * (3 - 2 * t);
const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
const INK = "#3a0f12", FONT = '"Google Sans", Arial, sans-serif';
root.classList.add("js");

/* Строки текста, вписанные в рамку: размер шрифта и точки, где писать */
function fit(ctx, lines, box, valign = 0) {
  ctx.font = `700 100px ${FONT}`; ctx.letterSpacing = "-2px";
  const m = lines.map((s) => ctx.measureText(s)), lh = 88;
  const wide = Math.max(...m.map((x) => x.actualBoundingBoxLeft + x.actualBoundingBoxRight)), asc = m[0].actualBoundingBoxAscent, tall = asc + (lines.length - 1) * lh + m.at(-1).actualBoundingBoxDescent;
  const k = Math.min(box.w / wide, box.h / tall);
  const at = lines.map((s, i) => ({ s, x: box.x + (box.w - (m[i].actualBoundingBoxRight - m[i].actualBoundingBoxLeft) * k) / 2, y: box.y + (box.h - tall * k) * valign + (asc + i * lh) * k }));
  return { k, h: tall * k, at, paint(c, color = "#000") { c.font = `700 ${100 * k}px ${FONT}`; c.letterSpacing = -2 * k + "px"; c.fillStyle = color; for (const l of at) c.fillText(l.s, l.x, l.y); } };
}

/* ---------- Первый экран: слово обрастает, бритва его бреет ---------- */
const hero = document.querySelector(".hero"), stage = hero.querySelector(".stage"), razor = hero.querySelector(".razor");
const base = stage.querySelector(".base"), bx = base.getContext("2d"), hair = new Hair(stage.querySelector(".hair"), [INK, "#7a2a20", "#e08a5a"], innerWidth < 861 ? 1.5 : 1.9);
const H = { intro: calm ? 1 : 0, p: 0, seen: null, tx: 0, ty: 0, sy: 0, px: null, last: scrollY, thin: 0 };

function layHero() {
  const w = stage.clientWidth, h = stage.clientHeight, dpr = Math.min(devicePixelRatio || 1, 2), r = stage.querySelector(".word").getBoundingClientRect(), s = stage.getBoundingClientRect();
  const small = w < 861 && h > w, box = { x: r.left - s.left, y: r.top - s.top, w: r.width, h: r.height * (small ? 0.7 : 0.64) };
  base.width = w * dpr; base.height = h * dpr; base.style.width = w + "px"; base.style.height = h + "px"; bx.setTransform(dpr, 0, 0, dpr, 0, 0);
  H.a = fit(bx, small ? ["об", "рос"] : ["оброс"], box); H.b = fit(bx, small ? ["брит", "ва"] : ["бритва"], box);
  hair.size(w, h, Math.min(dpr, small ? 1.75 : 1.5)); hair.v.r = w < 861 ? 70 : 130;
  H.w = w; H.h = h; H.short = clamp(H.a.k * 9, 16, 38); H.long = Math.min(r.height * 0.62, h * 0.4);
  const per = small ? 6.5 : 9.5, wide = w < 861 ? 1.5 : 1.9, plant = () => { hair.width = wide * Math.pow(H.thin, 0.4); hair.plant((c) => H.a.paint(c), per * H.thin, H.a.k * 9); };
  if (H.thin) plant();
  else { H.thin = 1; plant(); H.thin = clamp(hair.cost(H.long) / 15, 1, 2.6); if (H.thin > 1.1) plant(); }   // слабой видеокарте волосков меньше, но они толще
  const rh = H.a.h * 1.74; H.rw = rh * 150 / 720; razor.style.height = rh + "px"; razor.style.width = H.rw + "px"; H.ry = box.y + H.a.h * 0.5 - rh * 0.302;
  H.seen = null;
}
function drawHero() {
  const v = hair.v, p = calm ? 0 : H.p, q = clamp((p - 0.46) / 0.48), x = q ? -60 + q * H.w * 1.44 : -1e4;
  v.len = calm ? H.short * 2 : H.short * smooth(H.intro) + (H.long - H.short) * smooth(clamp(p / 0.42)); v.razor = x;
  if (H.seen !== x) {
    H.seen = x; bx.clearRect(0, 0, H.w, H.h);
    const part = (from, to, word) => { if (to <= from) return; bx.save(); bx.beginPath(); bx.rect(from, 0, to - from, H.h); bx.clip(); word.paint(bx, INK); bx.restore(); };
    part(0, clamp(x, 0, H.w), H.b); part(clamp(x, 0, H.w), H.w, H.a);
    const on = q > 0 && x < H.w + H.rw; razor.style.visibility = on ? "visible" : "hidden";
    if (on) razor.style.transform = `translate(${x - H.rw * 0.746}px, ${H.ry + Math.sin(q * 16) * 5}px) rotate(${Math.sin(q * 9) * 1.2}deg)`;
  }
  hair.draw();
}

/* ---------- Длина: цифра с волосами нужной длины ---------- */
const MM = [[0, "Под бритву, гладкая кожа."], [3, "Очень коротко, кожа просвечивает."], [6, "Коротко, но кожа уже почти закрыта."], [10, "Спокойная длина, за ней почти не нужно следить."], [16, "Можно пригладить рукой."], [25, "Хватит на укладку."]];
const pic = document.querySelector(".length__pic"), lb = pic.querySelector(".base"), lx = lb.getContext("2d"), tuft = new Hair(pic.querySelector(".hair"), ["#c4531d", "#f08a45", "#ffd0a0"], 1.8);
const L = { mm: 6, weeks: 0, len: 0, goal: 0 };
const lengthNow = () => L.mm + L.weeks * 2.5;
function layLength() {
  const w = pic.clientWidth, h = pic.clientHeight, dpr = Math.min(devicePixelRatio || 1, 2);
  lb.width = w * dpr; lb.height = h * dpr; lb.style.width = w + "px"; lb.style.height = h + "px"; lx.setTransform(dpr, 0, 0, dpr, 0, 0);
  const t = fit(lx, [String(L.mm)], { x: w * 0.12, y: h * 0.12, w: w * 0.7, h: h * 0.6 }, 0.3);
  lx.clearRect(0, 0, w, h); t.paint(lx, "#c4531d"); tuft.size(w, h, Math.min(dpr, 1.5)); tuft.plant((c) => t.paint(c), w < 500 ? 7 : 9, t.k * 7); L.px = Math.min(4, h / 170);
}
const weeksWord = (n) => (n === 1 ? "неделю" : n < 5 ? "недели" : "недель");
function showLength() {
  L.goal = lengthNow() * L.px; const now = Math.round(lengthNow());
  $("weeksT").textContent = L.weeks ? `Через ${L.weeks} ${weeksWord(L.weeks)}` : "Сразу после стрижки"; $("weeks").setAttribute("aria-valuetext", $("weeksT").textContent);
  $("mmNote").textContent = L.weeks ? `Отрастёт примерно до ${now} мм.` + (L.weeks >= 4 ? " Пора записаться снова." : "") : MM.find((m) => m[0] === L.mm)[1];
  $("take").textContent = L.mm ? `Записаться на ${L.mm} мм` : "Записаться под бритву"; if (calm) L.len = L.goal; need();
}

/* ---------- Один общий цикл, работает только пока что-то движется ---------- */
let raf = 0, t0 = 0;
const need = () => { if (!raf) raf = requestAnimationFrame(loop); };
function loop(t) {
  raf = 0; const dt = Math.min(50, t - (t0 || t - 16)), f = dt / 16.7; t0 = t; let more = false;
  if (hero.getBoundingClientRect().bottom > 0) {
    const goal = clamp(scrollY / Math.max(1, hero.offsetHeight - H.h)), v = hair.v;
    H.p += (goal - H.p) * (1 - Math.pow(0.8, f)); if (Math.abs(goal - H.p) < 0.0004) H.p = goal; else more = true;
    if (H.intro < 1) { H.intro = Math.min(1, H.intro + dt / 1500); more = true; }
    if (!calm) {
      const e = 1 - Math.pow(0.78, f), dy = scrollY - H.last; H.last = scrollY;
      v.vx += (H.tx - v.vx) * e; v.vy += (H.ty - v.vy) * e; H.tx *= Math.pow(0.9, f); H.ty *= Math.pow(0.9, f);
      v.sy += (clamp(-dy * 1.1, -46, 46) - v.sy) * e * 0.6;
      if (Math.hypot(v.vx, v.vy, v.sy) > 0.4) more = true; else v.vx = v.vy = v.sy = 0;
    }
    drawHero();
  }
  const r = pic.getBoundingClientRect();
  if (r.top < innerHeight && r.bottom > 0) { L.len += (L.goal - L.len) * (1 - Math.pow(0.88, f)); if (Math.abs(L.goal - L.len) > 0.2) more = true; else L.len = L.goal; tuft.v.len = L.len; tuft.draw(); }
  if (more) need(); else t0 = 0;
}
if (!calm) stage.addEventListener("pointermove", (e) => {
  const s = stage.getBoundingClientRect(), x = e.clientX - s.left, y = e.clientY - s.top;
  if (H.px) { H.tx = clamp(H.tx + (x - H.px[0]) * 2.2, -120, 120); H.ty = clamp(H.ty + (y - H.px[1]) * 2.2, -120, 120); }
  H.px = [x, y]; hair.v.mx = x; hair.v.my = y; need();
});
addEventListener("scroll", need, { passive: true });

/* ---------- Запись ---------- */
const SERVICES = [
  { id: "cut", name: "Мужская стрижка", what: "мужская стрижка", price: 4000, min: 60, hair: true },
  { id: "beard", name: "Уход за бородой", what: "уход за бородой", price: 2500, min: 30 },
  { id: "combo", name: "Стрижка и борода", what: "стрижка и борода", price: 6000, min: 90, hair: true },
  { id: "kids", name: "Детская стрижка", what: "детская стрижка", price: 3000, min: 45, hair: true },
];
const MASTERS = ["Арман", "Серик", "Тимур"], KEY = "britva_bookings";
const WD = ["вс", "пн", "вт", "ср", "чт", "пт", "сб"], MONTHS = ["янв", "фев", "мар", "апр", "мая", "июн", "июл", "авг", "сен", "окт", "ноя", "дек"];
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const money = (n) => n.toLocaleString("ru-RU") + " ₸", two = (n) => String(n).padStart(2, "0");
const iso = (d) => d.getFullYear() + "-" + two(d.getMonth() + 1) + "-" + two(d.getDate());
const dayText = (v) => { const d = new Date(v + "T00:00:00"); return WD[d.getDay()] + ", " + d.getDate() + " " + MONTHS[d.getMonth()]; };
// если localStorage недоступен, записи живут в памяти страницы
let MEM = [];
const getBookings = () => { try { return JSON.parse(localStorage.getItem(KEY) || "null") || MEM; } catch { return MEM; } };
const setBookings = (v) => { MEM = v; try { localStorage.setItem(KEY, JSON.stringify(v)); } catch {} };
const svcById = (id) => SERVICES.find((s) => s.id === id);
const hash = (s) => { let h = 0; for (const c of s) h = (h * 31 + c.charCodeAt(0)) >>> 0; return h; };
// начало записи с 10:00 до 20:30 через полчаса, закрываемся в 21:00
const GRID = []; for (let m = 600; m <= 1230; m += 30) GRID.push(two(Math.floor(m / 60)) + ":" + two(m % 60));
const isPast = (date, time) => new Date(date + "T" + time + ":00") < new Date();

function dayGrid(master, date, svc) {
  const k = Math.ceil(svcById(svc).min / 30), occ = new Set();
  for (const b of getBookings()) if (b.status === "active" && b.master === master && b.date === date) { const i = GRID.indexOf(b.time); for (let j = 0; j < Math.ceil(svcById(b.svc).min / 30); j++) occ.add(i + j); }
  // для демо часть времени уже занята другими клиентами
  const free = GRID.map((t, i) => !occ.has(i) && hash(master + date + t) % 3 !== 0 && !isPast(date, t));
  return GRID.map((t, i) => ({ t, ok: Array.from({ length: k }, (_, j) => free[i + j]).every(Boolean) }));
}

const DAYS = [...Array(7)].map((_, i) => { const d = new Date(); d.setHours(12, 0, 0, 0); d.setDate(d.getDate() + i); return iso(d); });
const st = { svc: "cut", master: MASTERS[0], date: DAYS[0], time: null, mm: null };
st.date = DAYS.find((d) => dayGrid(st.master, d, st.svc).some((x) => x.ok)) || DAYS[0];

const pick = (name, value, html, on, off) => `<label class="pick"><input type="radio" name="${name}" value="${value}"${on ? " checked" : ""}${off ? " disabled" : ""}><span>${html}</span></label>`;
$("mm").innerHTML = MM.map(([v]) => pick("mm", v, v ? v + " мм" : "Под бритву", v === L.mm)).join("");
$("svc").innerHTML = SERVICES.map((s) => pick("svc", s.id, `${s.name}<small>${s.min} минут</small><b>${money(s.price)}</b>`, s.id === st.svc)).join("");
$("masters").innerHTML = MASTERS.map((m) => pick("master", m, m, m === st.master)).join("");
$("dates").innerHTML = DAYS.map((v, i) => { const d = new Date(v + "T00:00:00"); return pick("date", v, `<small>${i ? WD[d.getDay()] : "сегодня"}</small>${d.getDate()} ${MONTHS[d.getMonth()]}`, v === st.date); }).join("");

function showSlots() {
  const g = dayGrid(st.master, st.date, st.svc); if (!g.some((x) => x.t === st.time && x.ok)) st.time = null;
  const any = g.some((x) => x.ok); $("noslots").hidden = any;
  $("slots").innerHTML = any ? g.filter((x) => !isPast(st.date, x.t)).map((x) => pick("time", x.t, x.t, x.t === st.time, !x.ok)).join("") : "";
}
function showSum() {
  const s = svcById(st.svc);
  $("sumT").textContent = st.time ? `${dayText(st.date)}, ${st.time}` : "Выберите время";
  $("sum").textContent = `${s.name}, ${money(s.price)}\nМастер ${st.master}` + (st.mm !== null && s.hair ? `\nДлина: ${st.mm ? st.mm + " мм" : "под бритву"}` : "");
}
function showMine() {
  const all = getBookings().slice().reverse(), n = all.filter((b) => b.status === "active").length;
  $("cnt").textContent = n; $("cnt").hidden = !n; $("empty").hidden = all.length > 0;
  $("list").innerHTML = all.map((b) => `<li class="${b.status === "active" ? "" : "off"}"><div><b>${dayText(b.date)}, ${esc(b.time)}</b>${esc(svcById(b.svc).name)}, мастер ${esc(b.master)}${b.mm != null ? ", " + (b.mm ? esc(b.mm) + " мм" : "под бритву") : ""}</div>${b.status === "active" ? `<button class="btn" type="button" data-id="${esc(b.id)}" aria-label="Отменить запись на ${dayText(b.date)}, ${esc(b.time)}">Отменить</button>` : "<span>Отменена</span>"}</li>`).join("");
}
const fail = (id, text) => { for (const f of ["name", "phone"]) $(f).setAttribute("aria-invalid", f === id); $("err").textContent = text || ""; if (id) $(id).focus(); };

$("form").addEventListener("change", (e) => {
  const { name, value } = e.target; if (!["svc", "master", "date", "time"].includes(name) || e.target.type !== "radio") return;
  st[name] = value; $("done").textContent = ""; fail(); if (name !== "time") showSlots(); showSum();
});
$("form").addEventListener("submit", (e) => {
  e.preventDefault(); $("done").textContent = "";
  if (!st.time) { fail(null, "Сначала выберите время."); return $("slots").scrollIntoView({ block: "center" }); }
  const name = $("name").value.trim(), phone = $("phone").value.trim();
  if (name.length < 2) return fail("name", "Напишите имя, хотя бы две буквы.");
  if (phone.replace(/\D/g, "").length < 10) return fail("phone", "Проверьте телефон, в нём должно быть не меньше 10 цифр.");
  if (!dayGrid(st.master, st.date, st.svc).some((x) => x.t === st.time && x.ok)) { showSlots(); showSum(); return fail(null, "Это время уже заняли. Выберите другое."); }
  fail(); const s = svcById(st.svc);
  setBookings([...getBookings(), { id: Date.now().toString(36), svc: st.svc, master: st.master, date: st.date, time: st.time, name, phone, note: $("note").value.trim(), mm: s.hair ? st.mm : null, status: "active" }]);
  $("done").textContent = `${name}, вы записаны: ${s.what}, ${dayText(st.date)}, ${st.time}. Это демо, в барбершоп ничего не ушло.`;
  for (const f of ["name", "phone", "note"]) $(f).value = "";
  st.time = null; showSlots(); showSum(); showMine();
});
$("list").addEventListener("click", (e) => {
  const id = e.target.dataset?.id; if (!id) return;
  setBookings(getBookings().map((b) => (b.id === id ? { ...b, status: "cancelled" } : b))); showMine(); showSlots(); showSum();
});
$("mm").addEventListener("change", (e) => { L.mm = +e.target.value; layLength(); L.len = 0; showLength(); });
$("weeks").addEventListener("input", (e) => { L.weeks = +e.target.value; showLength(); });
$("take").addEventListener("click", () => { st.mm = L.mm; if (!svcById(st.svc).hair) { st.svc = "cut"; document.querySelector('[name="svc"][value="cut"]').checked = true; showSlots(); } showSum(); $("book").scrollIntoView(); });
showSlots(); showSum(); showMine();

/* ---------- Запуск ---------- */
function layAll() { layHero(); layLength(); showLength(); need(); }
document.fonts.load(`700 100px ${FONT}`, "брит").catch(() => {}).then(() => {
  layAll(); let w = innerWidth, h = innerHeight, t;
  // на телефоне панель адреса меняет высоту при прокрутке, из-за неё пересчитывать не нужно
  addEventListener("resize", () => { if (innerWidth === w && Math.abs(innerHeight - h) < 130) return; w = innerWidth; h = innerHeight; clearTimeout(t); t = setTimeout(layAll, 120); });
});
