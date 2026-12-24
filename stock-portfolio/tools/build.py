"""data.js 만들기: 국내 대표주 8개의 실제 일별 시세(네이버 증권) + tools/decisions.json의 Claude 결정을 체결로 바꾼 기록."""
import datetime as dt, json, re, sys, urllib.request
from pathlib import Path

HERE = Path(__file__).parent
SEED, DAYS = 10_000_000, 480
STOCKS = [("005930", "삼성전자"), ("000660", "SK하이닉스"), ("035420", "네이버"), ("035720", "카카오"),
          ("005380", "현대차"), ("373220", "LG에너지솔루션"), ("068270", "셀트리온"), ("105560", "KB금융")]


def fetch(code):
    url = f"https://fchart.stock.naver.com/sise.nhn?symbol={code}&timeframe=day&count=520&requestType=0"
    x = urllib.request.urlopen(urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0"}), timeout=30).read().decode("euc-kr")
    out = {}
    for m in re.findall(r'data="([^"]+)"', x):
        d, *v = m.split("|"); o, h, l, c, vol = map(int, v)
        out[f"{d[:4]}-{d[4:6]}-{d[6:]}"] = (o or c, h or c, l or c, c, vol)   # 거래정지일은 시·고·저가가 0
    return out


def simulate(stocks, plan):
    """plan: [(day, {code: 목표비중}, {code: 이유})] → 체결 목록. 그날 종가로, 판 다음에 산다."""
    px = {s["code"]: s["close"] for s in stocks}
    cash, qty, trades = SEED, {c: 0 for c in px}, []
    for day, target, why in plan:
        total = cash + sum(q * px[c][day] for c, q in qty.items())
        want = {c: int(total * target.get(c, 0) / px[c][day]) for c in px}
        for side in ("sell", "buy"):
            for c in px:
                diff = want[c] - qty[c]
                if not diff or (side == "sell") != (diff < 0): continue
                if want[c] and abs(diff) * px[c][day] < total * .03: continue   # 3% 미만 조정은 건너뜀
                n = -diff if side == "sell" else min(diff, int(cash / px[c][day]))
                if n <= 0: continue
                sign = -1 if side == "sell" else 1
                cash -= sign * n * px[c][day]; qty[c] += sign * n
                trades.append(dict(d=day, code=c, side=side, qty=n, price=px[c][day], why=why[c]))
    return trades


if __name__ == "__main__":
    out = HERE.parent / "data.js"
    if "--trades" in sys.argv:                       # 시세는 그대로 두고 체결만 다시 계산
        data = json.loads(out.read_text()[12:].rstrip().rstrip(";"))
    else:
        got = {c: fetch(c) for c, _ in STOCKS}
        today = dt.datetime.now(dt.timezone(dt.timedelta(hours=9))).date().isoformat()
        dates = [d for d in sorted(set.intersection(*(set(v) for v in got.values()))) if d < today][-DAYS:]
        cols = ("open", "high", "low", "close", "vol")
        data = dict(source="네이버 증권", seed=SEED, dates=dates,
                    stocks=[dict(code=c, name=n, **{k: [got[c][d][i] for d in dates] for i, k in enumerate(cols)}) for c, n in STOCKS])
    dec = HERE / "decisions.json"
    plan = [(data["dates"].index(p["date"]), p["target"], p["why"]) for p in json.loads(dec.read_text())] if dec.exists() else []
    data["trades"] = simulate(data["stocks"], plan)
    out.write_text("window.DATA=" + json.dumps(data, ensure_ascii=False, separators=(",", ":")) + ";\n")
    print(data["dates"][0], "~", data["dates"][-1], len(data["dates"]), "일 · 체결", len(data["trades"]))
