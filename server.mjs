import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { randomBytes, randomInt, timingSafeEqual } from 'node:crypto';
const dir = process.env.DATA_DIR || './data';
fs.mkdirSync(dir, { recursive: true });
const file = path.join(dir, 'db.json');
let db = fs.existsSync(file)
    ? JSON.parse(fs.readFileSync(file, 'utf8'))
    : { rooms: {}, players: {} };
const save = () => {
    fs.writeFileSync(file + '.tmp', JSON.stringify(db));
    fs.renameSync(file + '.tmp', file);
};
const token = () => randomBytes(24).toString('hex');
const secret = process.env.TEACHER_PASSWORD;
if (!secret) throw Error('TEACHER_PASSWORD requis');
const sessions = new Set();
const fail = (s) => {
    throw Error(s);
};
const val = (c) => Math.min(c.r, 10);
const total = (a) => {
    let n = a.reduce((s, c) => s + val(c), 0);
    if (a.some((c) => c.r === 1) && n <= 11) n += 10;
    return n;
};
const hilo = (c) => (c.r >= 2 && c.r <= 6 ? 1 : c.r === 1 || c.r >= 10 ? -1 : 0);
function shoe(p, r) {
    p.shoe = [];
    for (let d = 0; d < r.decks; d++)
        for (const s of ['♠', '♥', '♦', '♣'])
            for (let n = 1; n <= 13; n++) p.shoe.push({ r: n, s });
    for (let i = p.shoe.length - 1; i > 0; i--) {
        let j = randomInt(i + 1);
        [p.shoe[i], p.shoe[j]] = [p.shoe[j], p.shoe[i]];
    }
    p.rc = 0;
}
function draw(p, visible = true) {
    const c = p.shoe.pop();
    if (!c) fail('Sabot épuisé');
    if (visible) p.rc += hilo(c);
    return c;
}
const count = (p) => ({
    rc: p.rc,
    decks: p.shoe.length / 52,
    tc: p.shoe.length ? p.rc / (p.shoe.length / 52) : 0
});
function parts(h) {
    return (h.parts ||= [{ cards: h.cards, actions: h.actions, bet: h.bet }]);
}
function finish(p) {
    let h = p.hand,
        ps = parts(h);
    if (!h.revealed) {
        p.rc += hilo(h.dealer[1]);
        h.revealed = true;
    }
    let dnat = total(h.dealer) === 21 && h.dealer.length === 2;
    const natural = (x) => ps.length === 1 && x.cards.length === 2 && total(x.cards) === 21;
    if (!dnat && ps.some((x) => total(x.cards) <= 21 && !natural(x)))
        while (total(h.dealer) < 17) h.dealer.push(draw(p));
    let b = total(h.dealer);
    h.gain = 0;
    let round = p.history.length + 1;
    for (let [i, x] of ps.entries()) {
        let a = total(x.cards),
            nat = natural(x);
        x.gain =
            a > 21
                ? -x.bet
                : dnat
                  ? nat
                      ? 0
                      : -x.bet
                  : nat
                    ? 1.5 * x.bet
                    : b > 21 || a > b
                      ? x.bet
                      : a === b
                        ? 0
                        : -x.bet;
        p.balance += x.gain;
        h.gain += x.gain;
        x.done = true;
        p.history.push({
            round,
            part: i + 1,
            split: ps.length > 1,
            cards: x.cards,
            dealer: h.dealer,
            start: h.start,
            end: count(p),
            bet: x.bet,
            gain: x.gain,
            balance: p.balance,
            actions: x.actions
        });
    }
    h.balance = p.balance;
    h.done = true;
    h.end = count(p);
}
function advance(p) {
    let h = p.hand,
        ps = parts(h);
    ps[h.active || 0].done = true;
    let next = ps.findIndex((x) => !x.done);
    if (next < 0) finish(p);
    else h.active = next;
}
function canSplit(p) {
    let h = p.hand;
    if (!h || h.done) return false;
    let ps = parts(h),
        x = ps[0];
    return (
        ps.length === 1 &&
        x.cards.length === 2 &&
        x.cards[0].r === x.cards[1].r &&
        p.balance >= 2 * h.bet &&
        p.shoe.length >= 2
    );
}
function view(p, r) {
    let h = p.hand ? structuredClone(p.hand) : null;
    if (h && !h.revealed) h.dealer[1] = null;
    if (h && !r.showCount) {
        delete h.start;
        delete h.end;
    }
    return {
        name: p.name,
        balance: p.balance,
        hand: h,
        played: p.history.length,
        canSplit: canSplit(p),
        config: r,
        count: r.showCount ? count(p) : null
    };
}
const server = http.createServer(async (req, res) => {
    try {
        const url = new URL(req.url, 'http://localhost');
        if (!url.pathname.startsWith('/api/')) {
            let f = url.pathname === '/' ? 'index.html' : url.pathname.slice(1);
            if (!['index.html', 'app.js', 'style.css'].includes(f)) {
                res.writeHead(404);
                return res.end();
            }
            res.setHeader(
                'Content-Type',
                f.endsWith('.js')
                    ? 'text/javascript'
                    : f.endsWith('.css')
                      ? 'text/css'
                      : 'text/html; charset=utf-8'
            );
            return res.end(fs.readFileSync('public/' + f));
        }
        let raw = '';
        for await (const chunk of req) {
            raw += chunk;
            if (raw.length > 20000) fail('Requête trop longue');
        }
        let b = raw ? JSON.parse(raw) : {};
        let t = req.headers.authorization || '';
        let a = url.pathname.slice(5),
            out;
        const teacher = () => {
            if (!sessions.has(t)) fail('Connexion enseignant requise');
        };
        if (a === 'login') {
            if (b.password !== secret) fail('Mot de passe incorrect');
            let t = token();
            sessions.add(t);
            out = { token: t };
        } else if (a === 'create') {
            teacher();
            let decks = Number(b.decks),
                capital = Number(b.capital),
                bet = Number(b.bet);
            if (
                ![1, 2, 4, 6, 8].includes(decks) ||
                !Number.isSafeInteger(capital) ||
                capital < 1 ||
                capital > 1000000 ||
                !Number.isSafeInteger(bet) ||
                bet < 1 ||
                bet > capital
            )
                fail('Paramètres invalides');
            let code;
            do {
                code = randomBytes(3).toString('hex').toUpperCase();
            } while (db.rooms[code]);
            db.rooms[code] = {
                code,
                title: String(b.title || 'Activité').slice(0, 80),
                decks,
                capital,
                bet,
                showCount: !!b.showCount
            };
            out = db.rooms[code];
        } else if (a === 'rooms') {
            teacher();
            out = Object.values(db.rooms).map((r) => ({
                ...r,
                players: Object.values(db.players)
                    .filter((p) => p.code === r.code)
                    .map((p) => ({
                        name: p.name,
                        balance: p.balance,
                        history: p.history,
                        hand: p.hand
                            ? {
                                  ...p.hand,
                                  dealer: p.hand.revealed ? p.hand.dealer : [p.hand.dealer[0], null]
                              }
                            : null,
                        count: count(p)
                    }))
            }));
        } else if (a === 'toggle') {
            teacher();
            let r = db.rooms[b.code];
            if (!r) fail('Activité inconnue');
            r.showCount = !!b.showCount;
            out = r;
        } else if (a === 'join') {
            let r = db.rooms[String(b.code).trim().toUpperCase()];
            if (!r) fail('Code inconnu');
            let name = String(b.name || '')
                .trim()
                .slice(0, 60);
            if (!name) fail('Identifiant requis');
            let t = token(),
                p = { name, code: r.code, balance: r.capital, history: [], hand: null };
            shoe(p, r);
            db.players[t] = p;
            out = { token: t, ...view(p, r) };
        } else {
            let p = db.players[t];
            if (!p) fail('Session inconnue');
            let r = db.rooms[p.code];
            if (a === 'deal') {
                if (p.hand && !p.hand.done) fail('Main en cours');
                let bet = Number(b.bet ?? r.bet);
                if (!Number.isSafeInteger(bet) || bet < 1 || bet > p.balance)
                    fail('Mise invalide ou solde insuffisant');
                if (p.shoe.length < Math.max(20, r.decks * 13)) shoe(p, r);
                let start = count(p);
                p.hand = {
                    start,
                    bet,
                    cards: [draw(p)],
                    dealer: [draw(p)],
                    actions: [],
                    revealed: false,
                    done: false
                };
                p.hand.cards.push(draw(p));
                p.hand.dealer.push(draw(p, false));
                if (total(p.hand.cards) === 21 || total(p.hand.dealer) === 21) finish(p);
            } else if (a === 'split') {
                if (!canSplit(p)) fail('Séparation impossible');
                let h = p.hand;
                h.parts = h.cards.map((c) => ({
                    cards: [c, draw(p)],
                    bet: h.bet,
                    actions: ['split'],
                    done: false
                }));
                h.active = 0;
                if (h.cards[0].r === 1) {
                    finish(p);
                } else {
                    for (let x of h.parts) if (total(x.cards) === 21) x.done = true;
                    let next = h.parts.findIndex((x) => !x.done);
                    if (next < 0) finish(p);
                    else h.active = next;
                }
            } else if (a === 'hit' || a === 'stand') {
                let h = p.hand;
                if (!h || h.done) fail('Aucune main active');
                let x = parts(h)[h.active || 0];
                x.actions.push(a);
                if (a === 'hit') {
                    x.cards.push(draw(p));
                    if (total(x.cards) >= 21) advance(p);
                } else advance(p);
            } else if (a !== 'state') fail('Action inconnue');
            out = view(p, r);
        }
        save();
        res.setHeader('Content-Type', 'application/json');
        res.end(JSON.stringify(out));
    } catch (e) {
        res.writeHead(400, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: e.message }));
    }
});
server.listen(process.env.PORT || 3000, '0.0.0.0');
