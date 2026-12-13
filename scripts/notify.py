import json, os, re, urllib.parse
from datetime import datetime, timedelta
from zoneinfo import ZoneInfo
import requests
from google.oauth2 import service_account
from google.auth.transport.requests import Request

SHEET_ID = "1wGDqr7uU9iHdJ6wxHOqm9Dud6UtLA1l4SPd8Bfpnvq0"
PROJECT_ID = "activity-tracker-481ed"
RTDB_URL = "https://activity-tracker-481ed-default-rtdb.asia-southeast1.firebasedatabase.app"
PH_TZ = ZoneInfo("Asia/Manila")

def to_num(val):
    if val is None or val == "": return 0.0
    if isinstance(val, (int, float)): return float(val)
    c = re.sub(r"[^0-9.-]", "", str(val))
    try: return float(c) if c else 0.0
    except ValueError: return 0.0

def fetch_sheet(tab):
    url = f"https://docs.google.com/spreadsheets/d/{SHEET_ID}/gviz/tq?tqx=out:json&headers=0&sheet={urllib.parse.quote(tab)}"
    r = requests.get(url, timeout=20)
    r.raise_for_status()
    t = r.text
    data = json.loads(t[t.index("{"):t.rindex("}") + 1])
    if data.get("status") == "error": raise RuntimeError("Sheet query error")
    return data["table"]

def parse_players(table):
    rows = table.get("rows") or []
    matrix = [[({"v": c.get("v"), "f": str(c.get("f") if c.get("f") is not None else (c.get("v") if c.get("v") is not None else "")).strip()} if c else {"v": None, "f": ""}) for c in (r.get("c") or [])] for r in rows]
    def is_hdr(arr):
        j = " ".join(arr)
        return any(k in h for h in arr for k in ("name","player","tag","member")) and any(k in j for k in ("war","star","clan games","cg","raid","capital","total","eligib","point","pts"))
    cols = [str(c.get("label") or "").strip().lower() for c in (table.get("cols") or [])]
    headers, start = (cols, 0) if is_hdr(cols) else ([], 0)
    if not headers:
        for idx, row in enumerate(matrix[:20]):
            cand = [c["f"].lower() for c in row]
            if is_hdr(cand): headers, start = cand, idx + 1; break
    def fcol(kws, ex=()):
        for i, h in enumerate(headers):
            if any(k in h for k in kws) and not any(e in h for e in ex): return i
        return -1
    i_tag, i_name = fcol(["player tag","tag"]), fcol(["member name","player name","member","player"], ["tag","clan"])
    i_elig, i_ws, i_wp = fcol(["alt / eligib","eligib","status"]), fcol(["total war star","valid star","war star"]), fcol(["war pts","war pt","war point"])
    i_cgr, i_cgp = fcol(["cg score","cg point","clan games"], ["pts","pt"]), fcol(["cg pts","cg pt","clan games pt"])
    i_rr, i_rp = fcol(["total raid gold","capital gold","raid gold"], ["pts","pt"]), fcol(["raid pts","raid pt","capital pt"])
    i_tot = fcol(["total points","total pts","total"], ["war","raid","cg"])
    players = []
    for row in matrix[start:]:
        gc = lambda i: row[i] if 0 <= i < len(row) else {"v": None, "f": ""}
        name = gc(i_name)["f"] if i_name >= 0 else ""
        tag = gc(i_tag)["f"] if i_tag >= 0 else ""
        hi = next((i for i, c in enumerate(row) if re.match(r"^#[0-9A-Z]{4,}$", re.sub(r"\s+", "", c["f"]), re.I)), -1)
        if (not tag or not name) and hi >= 0:
            tag = re.sub(r"\s+", "", row[hi]["f"])
            if not name and hi + 1 < len(row): name = row[hi + 1]["f"]
            if not name and hi > 0: name = row[hi - 1]["f"]
        ln = name.lower()
        if not name or ln in ("member name","player name","player","member") or ln.startswith(("total","average","note:","formula")): continue
        if tag and not tag.startswith("#"): tag = "#" + tag
        ew, ec, er, ee = (i_ws if i_ws >= 0 else (hi + 3 if hi >= 0 else -1)), (i_cgr if i_cgr >= 0 else (hi + 4 if hi >= 0 else -1)), (i_rr if i_rr >= 0 else (hi + 5 if hi >= 0 else -1)), (i_elig if i_elig >= 0 else (hi + 2 if hi >= 0 else -1))
        elig = gc(ee)["f"].lower() if ee >= 0 else ""
        is_alt = elig.startswith("no") or "excluded" in elig or "ineligible" in elig
        ws, wp = (to_num(gc(ew)["v"] if gc(ew)["v"] is not None else gc(ew)["f"]) if ew >= 0 else 0.0), (to_num(gc(i_wp)["v"] if gc(i_wp)["v"] is not None else gc(i_wp)["f"]) if i_wp >= 0 else 0.0)
        if ws > 0 and wp == 0: wp = ws * 2
        cgr, cgp = (to_num(gc(ec)["v"] if gc(ec)["v"] is not None else gc(ec)["f"]) if ec >= 0 else 0.0), (to_num(gc(i_cgp)["v"] if gc(i_cgp)["v"] is not None else gc(i_cgp)["f"]) if i_cgp >= 0 else 0.0)
        if cgr > 0 and cgp == 0: cgp = cgr / 100.0 if cgr > 40 else cgr
        rr, rp = (to_num(gc(er)["v"] if gc(er)["v"] is not None else gc(er)["f"]) if er >= 0 else 0.0), (to_num(gc(i_rp)["v"] if gc(i_rp)["v"] is not None else gc(i_rp)["f"]) if i_rp >= 0 else 0.0)
        if rr > 0 and rp == 0: rp = rr / 1250.0 if rr > 150 else rr
        tot = to_num(gc(i_tot)["v"] if gc(i_tot)["v"] is not None else gc(i_tot)["f"]) if i_tot >= 0 else 0.0
        comp = round(wp + cgp + rp, 2)
        if i_tot < 0 or (tot == 0 and comp > 0): tot = comp
        players.append({"tag": (tag or "#—").upper(), "name": name, "isAlt": is_alt, "warPts": round(wp, 2), "totalPts": round(tot, 2)})
    return players

def rtdb(method, path, token, data=None):
    r = requests.request(method, f"{RTDB_URL}/{path}.json", headers={"Authorization": f"Bearer {token}"}, json=data, timeout=15)
    r.raise_for_status()
    return r.json()

def send_push(access_token, fcm_token, title, body, tag, url="./"):
    endpoint = f"https://fcm.googleapis.com/v1/projects/{PROJECT_ID}/messages:send"
    payload = {"message": {"token": fcm_token, "data": {"title": title, "body": body, "tag": tag, "url": url}, "webpush": {"headers": {"Urgency": "high"}}}}
    r = requests.post(endpoint, headers={"Authorization": f"Bearer {access_token}"}, json=payload, timeout=15)
    if r.status_code in (400, 404) and ("UNREGISTERED" in r.text or "NOT_FOUND" in r.text or "INVALID_ARGUMENT" in r.text):
        return "DEAD"
    return "OK" if r.ok else f"ERR:{r.status_code}"

def coc_get(path, coc_tok):
    r = requests.get(f"https://cocproxy.royaleapi.dev/v1{path}", headers={"Authorization": f"Bearer {coc_tok}"}, timeout=15)
    if r.status_code in (403, 404): return None
    r.raise_for_status()
    return r.json()

def sync_clan_info(tok):
    coc_tok = os.environ.get("COC_API_TOKEN", "").strip()
    if not coc_tok: return
    clan = coc_get("/clans/%2388Q2PUGL", coc_tok)
    if not clan: return
    war = coc_get("/clans/%2388Q2PUGL/currentwar", coc_tok) or {}
    raids = (coc_get("/clans/%2388Q2PUGL/capitalraidseasons?limit=1", coc_tok) or {}).get("items") or []
    r0 = raids[0] if raids else {}
    iso = lambda t: re.sub(r"^(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(\d{2}).*", r"\1-\2-\3T\4:\5:\6Z", str(t or ""))
    wc, wo = war.get("clan") or {}, war.get("opponent") or {}
    payload = {
        "name": clan.get("name", "mEtEorsClashed5"), "tag": clan.get("tag", "#88Q2PUGL"),
        "description": clan.get("description", ""), "level": clan.get("clanLevel", 0),
        "badge": (clan.get("badgeUrls") or {}).get("medium", ""), "members": clan.get("members", 0),
        "warLeague": (clan.get("warLeague") or {}).get("name", "Unranked"),
        "capitalLeague": (clan.get("capitalLeague") or {}).get("name", "Unranked"),
        "capitalHall": (clan.get("clanCapital") or {}).get("capitalHallLevel", 0),
        "clanPoints": clan.get("clanPoints", 0), "capitalPoints": clan.get("clanCapitalPoints", 0),
        "warWins": clan.get("warWins", 0), "warTies": clan.get("warTies", 0), "warLosses": clan.get("warLosses", 0),
        "warWinStreak": clan.get("warWinStreak", 0), "warFrequency": clan.get("warFrequency", ""),
        "reqTh": clan.get("requiredTownhallLevel", 1), "reqTrophies": clan.get("requiredTrophies", 0),
        "war": {
            "state": war.get("state", "notInWar"), "teamSize": war.get("teamSize", 0), "endTime": iso(war.get("endTime")),
            "clan": {"stars": wc.get("stars", 0), "dest": round(wc.get("destructionPercentage", 0), 1), "attacks": wc.get("attacks", 0)},
            "opp": {"name": wo.get("name", ""), "stars": wo.get("stars", 0), "dest": round(wo.get("destructionPercentage", 0), 1), "badge": (wo.get("badgeUrls") or {}).get("small", "")}
        },
        "raid": {
            "state": r0.get("state", ""), "endTime": iso(r0.get("endTime")),
            "loot": r0.get("capitalTotalLoot", 0), "raids": r0.get("raidsCompleted", 0), "districts": r0.get("enemyDistrictsDestroyed", 0)
        },
        "memberList": [{"tag": m.get("tag"), "name": m.get("name"), "role": m.get("role"), "th": m.get("townHallLevel", 0), "trophies": m.get("trophies", 0), "don": m.get("donations", 0), "rec": m.get("donationsReceived", 0)} for m in (clan.get("memberList") or [])],
        "updatedAt": int(datetime.now(PH_TZ).timestamp() * 1000)
    }
    rtdb("PUT", "clanInfo", tok, payload)
    print(f"Synced clanInfo ({payload['members']} members)")

def main():
    sa_info = json.loads(os.environ["FIREBASE_SERVICE_ACCOUNT"])
    creds = service_account.Credentials.from_service_account_info(sa_info, scopes=["https://www.googleapis.com/auth/firebase.messaging", "https://www.googleapis.com/auth/userinfo.email", "https://www.googleapis.com/auth/firebase.database"])
    creds.refresh(Request())
    tok = creds.token
    try: sync_clan_info(tok)
    except Exception as e: print('CoC sync err:', e)

    now_ph = datetime.now(PH_TZ)
    month_name = now_ph.strftime("%B %Y")
    month_node = re.sub(r"[^a-zA-Z0-9_-]", "_", month_name)
    players = parse_players(fetch_sheet(month_name))
    if not players: print(f"No players in {month_name}"); return

    eligible = sorted([p for p in players if not p["isAlt"]], key=lambda p: (-p["totalPts"], -p["warPts"], p["name"]))
    rank_map = {p["tag"]: i + 1 for i, p in enumerate(eligible)}
    leader = eligible[0] if eligible and eligible[0]["totalPts"] > 0 else None
    fb_k = lambda t: re.sub(r"[^0-9A-Za-z_-]", "_", str(t).lstrip("#").upper())
    curr_scores = {fb_k(p["tag"]): {"pts": p["totalPts"], "rank": None if p["isAlt"] else rank_map.get(p["tag"]), "name": p["name"]} for p in players if p["tag"] != "#—"}

    prev_state = rtdb("GET", f"pushState/{month_node}", tok)
    tokens_map = rtdb("GET", "pushTokens", tok) or {}
    next_state = {
        "leaderTag": leader["tag"] if leader else "", "leaderName": leader["name"] if leader else "", "leaderPts": leader["totalPts"] if leader else 0.0,
        "scores": curr_scores, "lastRaidSoon": (prev_state or {}).get("lastRaidSoon", ""), "lastRaidAlert": (prev_state or {}).get("lastRaidAlert", ""),
        "lastCgSoon": (prev_state or {}).get("lastCgSoon", ""), "lastCgAlert": (prev_state or {}).get("lastCgAlert", ""),
        "last24hAlert": (prev_state or {}).get("last24hAlert", ""), "updatedAt": int(now_ph.timestamp() * 1000),
    }

    if not prev_state:
        rtdb("PUT", f"pushState/{month_node}", tok, next_state)
        print(f"Saved baseline for {month_name} ({len(players)} players)"); return

    prev_scores = prev_state.get("scores") or {}
    wknd_id, month_id = now_ph.strftime("%Y-%m-%d"), now_ph.strftime("%Y-%m")
    raid_soon = (now_ph.weekday() == 4 and 12 <= now_ph.hour < 15 and next_state["lastRaidSoon"] != wknd_id)
    if raid_soon: next_state["lastRaidSoon"] = wknd_id
    raid_live = (now_ph.weekday() == 4 and now_ph.hour >= 15 and next_state["lastRaidAlert"] != wknd_id)
    if raid_live: next_state["lastRaidAlert"] = wknd_id

    cg_soon = (now_ph.day == 22 and 8 <= now_ph.hour < 16 and next_state["lastCgSoon"] != month_id)
    if cg_soon: next_state["lastCgSoon"] = month_id
    cg_live = (now_ph.day == 22 and now_ph.hour >= 16 and next_state["lastCgAlert"] != month_id)
    if cg_live: next_state["lastCgAlert"] = month_id

    final_day = ((now_ph + timedelta(days=1)).month != now_ph.month and now_ph.hour >= 8 and next_state["last24hAlert"] != month_node)
    if final_day: next_state["last24hAlert"] = month_node

    dead_keys, sent_count = [], 0
    for tkey, sub in tokens_map.items():
        ftok = (sub or {}).get("token")
        if not ftok: continue
        tmap = sub.get("types") or {}
        on = lambda k: tmap.get(k, True)
        ptag = (sub.get("pinnedTag") or "").upper()
        alerts = []

        pk = fb_k(ptag)
        if ptag and pk in curr_scores:
            cs, ps = curr_scores[pk], prev_scores.get(pk)
            if ps:
                pr, cr = ps.get("rank"), cs.get("rank")
                purl = f"./?month={urllib.parse.quote(month_name)}&player={urllib.parse.quote(ptag)}"
                if cr == 1 and pr != 1 and cs["pts"] > 0 and on("pinnedFirst"):
                    alerts.append(("1st Place Reached", f"{cs['name']} now holds #1 with {cs['pts']:.2f} pts.", f"first-{ptag}", purl))
                elif pr and cr and cr < pr and on("pinnedRise"):
                    alerts.append((f"Rank Ascended: #{cr}", f"{cs['name']} moved up from #{pr} to #{cr} ({cs['pts']:.2f} pts).", f"rise-{ptag}", purl))
                elif pr and cr and cr > pr and on("pinnedDrop"):
                    alerts.append((f"You've dropped down to #{cr}", f"{cs['name']} moved from #{pr} to #{cr} ({cs['pts']:.2f} pts).", f"drop-{ptag}", purl))

        murl = f"./?month={urllib.parse.quote(month_name)}"
        if on("raidSoon") and raid_soon:
            alerts.append(("Raid Weekend starting soon", "Capital Raids start today at 3:00 PM PHT.", f"raid-soon-{wknd_id}", murl))
        if on("raidStarted") and raid_live:
            alerts.append(("Raid Weekend has started", "Get your 6/6 Capital Raid hits in for mEtEorsClashed5.", f"raid-{wknd_id}", murl))
        if on("cgSoon") and cg_soon:
            alerts.append(("Clan Games starting soon", "Clan Games start today at 4:00 PM PHT.", f"cg-soon-{month_id}", murl))
        if on("cgStarted") and cg_live:
            alerts.append(("Clan Games has started", "Max out 10,000 points for 100.00 leaderboard pts.", f"cg-{month_id}", murl))
        if on("finalDay") and final_day and leader:
            alerts.append((f"Final day of {month_name}", f"Current #1: {leader['name']} ({leader['totalPts']:.2f} pts).", f"final-{month_node}", murl))

        for title, body, tag, url in alerts:
            res = send_push(tok, ftok, title, body, tag, url)
            if res == "DEAD": dead_keys.append(tkey); break
            if res == "OK": sent_count += 1

    for dk in dead_keys: rtdb("DELETE", f"pushTokens/{dk}", tok)
    rtdb("PUT", f"pushState/{month_node}", tok, next_state)
    print(f"Checked {month_name}: sent={sent_count}, pruned={len(dead_keys)}")

if __name__ == "__main__":
    main()