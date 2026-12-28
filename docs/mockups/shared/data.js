// Sample data and helpers shared by the three mockups, so their figures match. Not app code.
const TODAY = new Date(2026, 11, 28);
const STAGES = ["New", "Qualified", "Proposal", "Negotiation", "Won", "Lost"];
const OPEN = STAGES.slice(0, 4);
const USUAL = { New: 10, Qualified: 25, Proposal: 50, Negotiation: 75, Won: 100, Lost: 0 };

// name, organization, stage, value, close date, probability if set by hand, stage it was lost from
const deals = [
  ["Window displays", "Harbor & Pine Furniture", "New", 18500, "2027-02-12"],
  ["Seasonal shop signs", "Fernway Garden Centers", "New", 9200, "2027-02-26"],
  ["Yard gate signs", "Brackwater Marine", "New", 7800, "2026-12-18"],
  ["Tasting bar", "Tilia Coffee Roasters", "New", 12400, "2027-03-12"],
  ["Reception refit", "Calder Dental Group", "Qualified", 34000, "2027-01-22"],
  ["Trade show stand", "Northlight Solar", "Qualified", 27500, "2027-02-05"],
  ["Menu boards, 6 cafes", "Tilia Coffee Roasters", "Qualified", 14200, "2027-01-15", 40],
  ["Dock wayfinding", "Brackwater Marine", "Qualified", 21000, "2026-12-22"],
  ["Classroom partitions", "Juniper Street School", "Qualified", 19800, "2027-02-19"],
  ["Showroom lighting", "Harbor & Pine Furniture", "Proposal", 46000, "2027-01-20"],
  ["Van lettering", "Redfern Logistics", "Proposal", 16400, "2027-01-08"],
  ["Clinic signs", "Alder Veterinary", "Proposal", 22600, "2026-12-14", 60],
  ["Lobby display wall", "Meridian Hotels", "Proposal", 58000, "2027-02-10", 40],
  ["Garden shop counters", "Fernway Garden Centers", "Proposal", 31500, "2027-01-29"],
  ["Flagship store fit-out", "Coastline Outfitters", "Negotiation", 84000, "2027-01-13"],
  ["Taproom refit", "Copperline Brewing", "Negotiation", 52000, "2026-12-23"],
  ["Office partitions", "Redfern Logistics", "Negotiation", 38500, "2027-01-06", 80],
  ["Spa reception", "Meridian Hotels", "Won", 57500, "2026-12-17"],
  ["Pop-up shop", "Coastline Outfitters", "Won", 23700, "2026-12-08"],
  ["Showroom refit", "Northlight Solar", "Won", 62000, "2026-11-19"],
  ["Waiting room", "Alder Veterinary", "Won", 14600, "2026-11-12"],
  ["Bottle shop signs", "Copperline Brewing", "Won", 8800, "2026-11-04"],
  ["Depot canteen", "Redfern Logistics", "Won", 44500, "2026-10-21"],
  ["Roastery signs", "Tilia Coffee Roasters", "Won", 15900, "2026-10-07"],
  ["Library shelving", "Juniper Street School", "Won", 36000, "2026-09-16"],
  ["Farm shop counter", "Fernway Garden Centers", "Won", 21400, "2026-09-03"],
  ["Chandlery fit-out", "Brackwater Marine", "Won", 19700, "2026-08-20"],
  ["Breakfast room", "Meridian Hotels", "Won", 48500, "2026-06-18"],
  ["Surgery signs", "Calder Dental Group", "Won", 6200, "2026-05-27"],
  ["Staff room", "Alder Veterinary", "Won", 17300, "2026-05-14"],
  ["Beer garden bar", "Copperline Brewing", "Won", 28900, "2026-05-06"],
  ["Changing rooms", "Coastline Outfitters", "Won", 41000, "2026-04-15"],
  ["Meeting pods", "Redfern Logistics", "Won", 24500, "2026-03-24"],
  ["Front desk", "Northlight Solar", "Won", 12800, "2026-03-11"],
  ["Workshop benches", "Harbor & Pine Furniture", "Won", 31200, "2026-02-12"],
  ["Reading corner", "Juniper Street School", "Won", 9600, "2026-01-28"],
  ["Outdoor seating", "Tilia Coffee Roasters", "Won", 22000, "2026-01-15"],
  ["Rooftop bar", "Meridian Hotels", "Lost", 47000, "2026-12-11", null, "Negotiation"],
  ["Roof signs", "Northlight Solar", "Lost", 11200, "2026-11-25", null, "Qualified"],
  ["Second clinic", "Calder Dental Group", "Lost", 29500, "2026-10-15", null, "Proposal"],
  ["Sports hall", "Juniper Street School", "Lost", 33000, "2026-08-11", null, "Proposal"],
  ["Loading bay signs", "Redfern Logistics", "Lost", 8400, "2026-06-04", null, "New"],
  ["Boat show stand", "Brackwater Marine", "Lost", 18900, "2026-04-22", null, "Qualified"],
].map(([name, org, stage, value, close, prob, lostFrom]) => {
  const date = day(close);
  const open = OPEN.includes(stage);
  return { name, org, stage, value, date, open, lostFrom, prob: prob ?? USUAL[stage], late: open && date < TODAY, days: daysFrom(date) };
});

// what was said, who, deal or organization, type, days from today
const followUps = [
  ["Sent new drawings. Check they approve", "Sofia Marchetti", "Alder Veterinary", "email", -9],
  ["Theo wants a later start. Agree the new date", "Theo Grant", "Taproom refit", "call", -6],
  ["Quote for dock signs went out. Ask for a decision", "Ines Duarte", "Dock wayfinding", "email", -4],
  ["Asked for two references. Send them", "Helen Osei", "Juniper Street School", "call", -3],
  ["Left a voicemail about the gate signs. Try again", "Ines Duarte", "Yard gate signs", "call", -1],
  ["Contract is with their lawyer. Call to see where it is", "Dana Reyes", "Flagship store fit-out", "call", 0],
  ["Confirm van sizes before the final quote", "Marcus Bell", "Van lettering", "note", 0],
  ["Lighting samples arrive. Book a visit", "Maya Lindqvist", "Showroom lighting", "note", 1],
  ["Send the final price for the partitions", "Marcus Bell", "Office partitions", "call", 2],
  ["Check they got the menu board proofs", "Jonas Weber", "Menu boards, 6 cafes", "email", 4],
  ["Call about the stand size", "Priya Raman", "Trade show stand", "call", 7],
  ["Measure the reception area", "Owen Calder", "Reception refit", "note", 8],
  ["Ask if the board has met", "Helen Osei", "Classroom partitions", "call", 9],
  ["Walk the lobby with the architect", "Luca Ferri", "Lobby display wall", "note", 10],
  ["Share counter finishes", "Amara Cole", "Garden shop counters", "email", 14],
].map(([text, who, about, type, days]) => ({ text, who, about, type, days, date: addDays(days) }));
const overdue = followUps.filter((f) => f.days < 0);
const dueToday = followUps.filter((f) => f.days === 0);
const upcoming = followUps.filter((f) => f.days > 0);

// type, text, deal or contact, when
const recent = [
  ["call", "Dana says the contract is with their lawyer", "Flagship store fit-out", "Today, 11:20 AM"],
  ["stage", "Moved from Proposal to Negotiation", "Office partitions", "Today, 9:45 AM"],
  ["email", "Sent menu board proofs", "Menu boards, 6 cafes", "Yesterday, 4:10 PM"],
  ["call", "Left a voicemail about the gate signs", "Yard gate signs", "Dec 24, 3:30 PM"],
  ["note", "Two vans are long wheelbase", "Van lettering", "Dec 23, 2:05 PM"],
  ["stage", "Moved from Qualified to Proposal", "Garden shop counters", "Dec 22, 10:15 AM"],
  ["call", "Theo asked for a later start", "Taproom refit", "Dec 21, 1:40 PM"],
  ["email", "Sent the revised drawings", "Alder Veterinary", "Dec 18, 9:30 AM"],
  ["stage", "Moved from Negotiation to Won", "Spa reception", "Dec 17, 5:00 PM"],
  ["note", "They want the work done before Easter", "Classroom partitions", "Dec 16, 11:00 AM"],
].map(([type, text, about, when]) => ({ type, text, about, when }));

function day(text) { const [y, m, d] = text.split("-").map(Number); return new Date(y, m - 1, d); }
function daysFrom(date) { return Math.round((date - TODAY) / 864e5); }
function addDays(n) { return new Date(TODAY.getFullYear(), TODAY.getMonth(), TODAY.getDate() + n); }
const sum = (list, of) => list.reduce((total, item) => total + of(item), 0);
const money = (n) => "$" + Math.round(n).toLocaleString("en-US");
const short = (n) => (n >= 1e6 ? "$" + (n / 1e6).toFixed(2) + "M" : n >= 1000 ? "$" + Math.round(n / 1000) + "K" : "$" + n);
const shortDate = (d) => d.toLocaleDateString("en-US", { month: "short", day: "numeric" });
const plural = (n, word) => `${n} ${word}${n === 1 ? "" : "s"}`;
const when = (n) => (n < 0 ? plural(-n, "day") + " late" : n === 0 ? "Today" : n === 1 ? "Tomorrow" : shortDate(addDays(n)));
const key = (stage) => stage.toLowerCase();

const total = (list) => sum(list, (d) => d.value);
const expected = (list) => sum(list, (d) => (d.value * d.prob) / 100);
const openDeals = deals.filter((d) => d.open);
const lateDeals = deals.filter((d) => d.late).sort((a, b) => a.date - b.date);
// The board's columns: every open deal, and the deals closed in the last 90 days
const columns = STAGES.map((stage) => ({ stage, deals: deals.filter((d) => d.stage === stage && (d.open || d.days >= -90)) }));
const months = Array.from({ length: 12 }, (_, i) => {
  const won = deals.filter((d) => d.stage === "Won" && d.date.getMonth() === i);
  return { name: new Date(2026, i, 1).toLocaleDateString("en-US", { month: "short" }), count: won.length, revenue: total(won) };
});
const thisMonth = months[11];
const funnel = STAGES.slice(0, 5).map((stage, i) => ({
  stage,
  value: total(deals.filter((d) => STAGES.indexOf(d.stage === "Lost" ? d.lostFrom : d.stage) >= i)),
}));

const ICONS = {
  Dashboard: "M4 13h6V4H4zM14 20h6v-9h-6zM4 20h6v-3H4zM14 7h6V4h-6z",
  Organizations: "M4 20V5l8-2v17M12 9h8v11M3 20h18M7.5 8.5h1M7.5 12h1M7.5 15.500h1M15.500 13h1M15.500 16.500h1",
  Contacts: "M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4.500 20.500c.8-3.700 3.700-5.500 7.500-5.500s6.700 1.800 7.500 5.500",
  Deals: "M3.500 12.500V4.500h8l9 9-7.500 7.500zM8 9h.01",
  Pipeline: "M4 4h4v16H4zM10 4h4v10h-4zM16 4h4v13h-4z",
  call: "M5 4h4l1.500 5-2.500 1.500a11 11 0 0 0 5.500 5.500L15 13.500l5 1.500v4a1.500 1.500 0 0 1-1.500 1.500C10.500 20 4 13.500 3.500 5.500A1.500 1.500 0 0 1 5 4z",
  email: "M3.500 6h17v12h-17zM4 6.500l8 6.500 8-6.500",
  note: "M5 4h14v11l-5 5H5zM14 20v-5h5M8.500 9h7M8.500 12.500h4",
  stage: "M4 12h15M13 6l6 6-6 6",
  check: "M5 12.500l4.500 4.500L19 7.500",
  plus: "M12 5v14M5 12h14",
};
const icon = (name, size = 18) =>
  `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${ICONS[name]}"/></svg>`;

const nav = (size) =>
  ["Dashboard", "Organizations", "Contacts", "Deals", "Pipeline"]
    .map((name) => `<a href="#${key(name)}" data-nav="${key(name)}">${icon(name, size)}<span>${name}</span></a>`)
    .join("");

// Line chart of revenue won. Labels the best month and the current one, and starts the axis at zero.
function lineChart({ w, h, color, area, left = 44, bottom = 24, top = 26, right = 26, max = 100000, step = 25000 }) {
  const x = (i) => left + (i * (w - left - right)) / 11;
  const y = (v) => top + (1 - v / max) * (h - top - bottom);
  const line = months.map((m, i) => `${i ? "L" : "M"}${x(i)} ${y(m.revenue)}`).join("");
  const best = months.reduce((a, m, i) => (m.revenue > months[a].revenue ? i : a), 0);
  const ticks = Array.from({ length: max / step + 1 }, (_, i) => i * step);
  return `<svg viewBox="0 0 ${w} ${h}" width="100%" role="img" aria-label="Revenue won each month in 2026">
    ${ticks.map((t) => `<path d="M${left} ${y(t)}H${w - right}" stroke="#E3EAEC"/><text x="${left - 8}" y="${y(t) + 4}" text-anchor="end">${t ? short(t) : "$0"}</text>`).join("")}
    ${area ? `<path d="${line}L${x(11)} ${y(0)}L${x(0)} ${y(0)}Z" fill="${area}"/>` : ""}
    <path d="${line}" fill="none" stroke="${color}" stroke-width="2.500" stroke-linejoin="round" stroke-linecap="round"/>
    ${months.map((m, i) => `<circle cx="${x(i)}" cy="${y(m.revenue)}" r="${i === best || i === 11 ? 5.5 : 4}" fill="${color}" stroke="#fff" stroke-width="2"><title>${m.name}: ${money(m.revenue)}</title></circle>
      <text x="${x(i)}" y="${h - 5}" text-anchor="middle">${m.name}</text>
      ${i === best || i === 11 ? `<text class="strong" x="${x(i)}" y="${y(m.revenue) - 12}" text-anchor="${i === 10 ? "end" : "middle"}">${short(m.revenue)}</text>` : ""}`).join("")}
  </svg>`;
}

// Bar chart of deals won. Every bar has its count, so it needs no axis.
function barChart({ w, h, color, thick = 22, left = 6, right = 6, bottom = 24, top = 22, radius = 4, max = 3 }) {
  const band = (w - left - right) / 12;
  const y = (v) => top + (1 - v / max) * (h - top - bottom);
  return `<svg viewBox="0 0 ${w} ${h}" width="100%" role="img" aria-label="Number of deals won each month in 2026">
    ${months.map((m, i) => {
      const cx = left + band * (i + 0.5), x0 = cx - thick / 2, r = radius;
      const bar = m.count ? `<path d="M${x0} ${y(0)}V${y(m.count) + r}q0 -${r} ${r} -${r}h${thick - 2 * r}q${r} 0 ${r} ${r}V${y(0)}z" fill="${color}"><title>${m.name}: ${plural(m.count, "deal")}</title></path>` : "";
      return `${bar}<text class="strong" x="${cx}" y="${y(m.count) - 7}" text-anchor="middle">${m.count}</text><text x="${cx}" y="${h - 5}" text-anchor="middle">${m.name}</text>`;
    }).join("")}
    <path d="M${left} ${y(0)}H${w - right}" stroke="#CDD8DB"/>
  </svg>`;
}

const fill = (id, html) => { document.getElementById(id).innerHTML = html; };
function start() {
  const show = () => {
    const view = location.hash === "#pipeline" ? "pipeline" : "dashboard";
    document.body.dataset.view = view;
    document.querySelectorAll("[data-nav]").forEach((a) => (a.dataset.nav === view ? a.setAttribute("aria-current", "page") : a.removeAttribute("aria-current")));
    scrollTo(0, 0);
  };
  addEventListener("hashchange", show);
  show();
}
