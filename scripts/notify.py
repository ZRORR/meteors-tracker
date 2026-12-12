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
    url = f"{RTDB_URL}/{path}.json"
    headers = {"Authorization": f"Bearer {token}"}
    r = requests.request(method, url, headers=headers, json=data, timeout=15)
    r.raise_for_status()
    return r.json()

def send_push(access_token, fcm_token, title, body, tag, url="./"):
    endpoint = f"https://fcm.googleapis.com/v1/projects/{PROJECT_ID}/messages:send"
    payload = {"message": {"token": fcm_token, "data": {"title": title, "body": body, "tag": tag, "url": url}, "webpush": {"headers": {"Urgency": "high"}}}}
    r = requests.post(endpoint, headers={"Authorization": f"Bearer {access_token}"}, json=payload, timeout=15)
    if r.status_code in (400, 404) and ("UNREGISTERED" in r.text or "NOT_FOUND" in r.text or "INVALID_ARGUMENT" in r.text):
        return "DEAD"
    return "OK" if r.ok else f"ERR:{r.status_code}"

def main():
    sa_info = json.loads(os.environ["FIREBASE_SERVICE_ACCOUNT"])
    creds = service_account.Credentials.from_service_account_info(
        sa_info,
        scopes=["https://www.googleapis.com/auth/firebase.messaging", "https://www.googleapis.com/auth/userinfo.email", "https://www.googleapis.com/auth/firebase.database"],
    )
    creds.refresh(Request())
    tok = creds.token

    now_ph = datetime.now(PH_TZ)
    month_name = now_ph.strftime("%B %Y")
    month_node = re.sub(r"[^a-zA-Z0-9_-]", "_", month_name)
    players = parse_players(fetch_sheet(month_name))
    if not players:
        print(f"No players found in {month_name}"); return

    eligible = sorted([p for p in players if not p["isAlt"]], key=lambda p: (-p["totalPts"], -p["warPts"], p["name"]))
    rank_map = {p["tag"]: i + 1 for i, p in enumerate(eligible)}
    leader = eligible[0] if eligible and eligible[0]["totalPts"] > 0 else None
    curr_scores = {p["tag"]: {"pts": p["totalPts"], "rank": None if p["isAlt"] else rank_map.get(p["tag"]), "name": p["name"]} for p in players if p["tag"] != "#—"}

    prev_state = rtdb("GET", f"pushState/{month_node}", tok)
    tokens_map = rtdb("GET", "pushTokens", tok) or {}
    next_state = {
        "leaderTag": leader["tag"] if leader else "",
        "leaderName": leader["name"] if leader else "",
        "leaderPts": leader["totalPts"] if leader else 0.0,
        "scores": curr_scores,
        "lastRaidAlert": (prev_state or {}).get("lastRaidAlert", ""),
        "last24hAlert": (prev_state or {}).get("last24hAlert", ""),
        "updatedAt": int(now_ph.timestamp() * 1000),
    }

    if not prev_state:
        rtdb("PUT", f"pushState/{month_node}", tok, next_state)
        print(f"Saved baseline for {month_name} ({len(players)} players)"); return

    prev_scores = prev_state.get("scores") or {}
    prev_ltag, prev_lname = prev_state.get("leaderTag", ""), prev_state.get("leaderName", "")
    leader_changed = bool(leader and prev_ltag and leader["tag"] != prev_ltag)

    wknd_id = now_ph.strftime("%Y-%m-%d")
    raid_live_now = (now_ph.weekday() == 4 and now_ph.hour >= 15 and next_state["lastRaidAlert"] != wknd_id)
    if raid_live_now: next_state["lastRaidAlert"] = wknd_id

    final_day_now = ((now_ph + timedelta(days=1)).month != now_ph.month and now_ph.hour >= 8 and next_state["last24hAlert"] != month_node)
    if final_day_now: next_state["last24hAlert"] = month_node

    dead_keys = []
    sent_count = 0
    for tkey, sub in tokens_map.items():
        ftok = (sub or {}).get("token")
        if not ftok: continue
        ev_on = sub.get("eventAlerts", True)
        pin_on = sub.get("pinnedAlerts", True)
        ptag = (sub.get("pinnedTag") or "").upper()
        alerts = []

        if pin_on and ptag and ptag in curr_scores:
            cs, ps = curr_scores[ptag], prev_scores.get(ptag)
            if ps:
                gain = round(cs["pts"] - ps.get("pts", 0.0), 2)
                purl = f"./?month={urllib.parse.quote(month_name)}&player={urllib.parse.quote(ptag)}"
                if gain >= 0.01:
                    rtxt = f"Rank #{cs['rank']}" if cs["rank"] else "Alt"
                    alerts.append((f"★ {cs['name']}: +{gain:.2f} pts!", f"Now {rtxt} with {cs['pts']:.2f} total pts.", f"pin-{ptag}", purl))
                elif ps.get("rank") == 1 and cs["rank"] and cs["rank"] > 1 and leader:
                    gap = round(leader["totalPts"] - cs["pts"], 2)
                    alerts.append((f"⚠️ You dropped to Rank #{cs['rank']}!", f"{leader['name']} took #1 ({leader['totalPts']:.2f} pts, +{gap:.2f} ahead).", f"drop-{ptag}", purl))

        if ev_on:
            murl = f"./?month={urllib.parse.quote(month_name)}"
            if leader_changed:
                alerts.append((f"👑 New #1: {leader['name']}!", f"Passed {prev_lname} with {leader['totalPts']:.2f} pts.", f"leader-{month_node}", murl))
            if raid_live_now:
                alerts.append(("⚔️ Raid Weekend is Live!", "Get your 6/6 Capital Raid hits in for mEtEorsClashed5!", f"raid-{wknd_id}", murl))
            if final_day_now and leader:
                alerts.append((f"⏳ Final Day of {month_name}!", f"Current #1: {leader['name']} ({leader['totalPts']:.2f} pts). Every point counts!", f"final-{month_node}", murl))

        for title, body, tag, url in alerts:
            res = send_push(tok, ftok, title, body, tag, url)
            if res == "DEAD":
                dead_keys.append(tkey); break
            if res == "OK": sent_count += 1

    for dk in dead_keys:
        rtdb("DELETE", f"pushTokens/{dk}", tok)
    rtdb("PUT", f"pushState/{month_node}", tok, next_state)
    print(f"Checked {month_name}: sent={sent_count}, pruned={len(dead_keys)}")

if __name__ == "__main__":
    main()
