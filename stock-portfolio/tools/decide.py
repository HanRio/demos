"""Claude에게 20거래일마다 목표 비중을 물어 tools/decisions.json에 저장한다. (build.py real 다음에 실행)
미래 정보가 새지 않게 종목명·날짜·실제 가격을 가리고, 그 시점까지의 흐름만 100 기준 지수로 준다."""
import json, random, re, subprocess, tempfile
from pathlib import Path
HERE = Path(__file__).parent
D = json.loads((HERE.parent / "data.js").read_text()[12:].rstrip().rstrip(";"))
S, N = D["stocks"], len(D["dates"])
order = list(range(len(S))); random.Random(7).shuffle(order)
ID = {"ABCDEFGH"[k]: S[i] for k, i in enumerate(order)}


def ask(day, held):
    rows = []
    for k, s in ID.items():
        c = s["close"]; w = c[day - 60:day + 1:5]
        r = lambda n: f"{(c[day] / c[day - n] - 1) * 100:+.1f}%"
        rows.append(f"{k}: 지수 {[round(x / w[0] * 100) for x in w]} | 5일 {r(5)}, 20일 {r(20)}, 60일 {r(60)} | 현재 비중 {held.get(k, 0):.0%}")
    p = ("모의 투자 게임이다. 이름을 가린 8종목의 최근 60거래일 흐름(5일 간격, 시작=100)을 보고 다음 20거래일 동안의 목표 비중을 정하라. "
         "종목당 최대 0.4, 합계 최대 1, 나머지는 현금. 불필요한 교체는 피하라.\n" + "\n".join(rows) +
         '\nJSON만 출력: {"target":{"A":0.0,...},"why":{"A":"근거",...}} why는 A~H 모두, 위 수치에 근거한 한국어 한 문장 35자 이내, 다른 종목의 기호는 쓰지 말 것.')
    for _ in range(3):
        out = subprocess.run(["claude", "-p", "--model", "sonnet", "--tools", "", "--strict-mcp-config", "--setting-sources", "", "--no-session-persistence"],
                             input=p, capture_output=True, text=True, cwd=tempfile.gettempdir(), timeout=120)
        try:
            j = json.loads(re.search(r"\{.*\}", out.stdout, re.S)[0])
            t = {k: float(j["target"].get(k, 0)) for k in ID}
            if min(t.values()) >= 0 and max(t.values()) <= .401 and sum(t.values()) <= 1.001 and all(j["why"].get(k) for k in ID):
                return t, j["why"]
        except Exception: pass
        print("재시도", out.stdout[:200], out.stderr[:200], flush=True)
    raise SystemExit("응답을 받지 못했습니다")


if __name__ == "__main__":
    res, held, prev = [], {}, None
    for day in range(60, N - 5, 20):
        if prev is not None:                                   # 지난 한 달의 등락으로 비중이 바뀐 만큼 반영
            g = {k: w * ID[k]["close"][day] / ID[k]["close"][prev] for k, w in held.items()}
            tot = sum(g.values()) + 1 - sum(held.values()); held = {k: v / tot for k, v in g.items()}
        t, why = ask(day, held)
        res.append(dict(date=D["dates"][day], target={ID[k]["code"]: v for k, v in t.items()}, why={ID[k]["code"]: v for k, v in why.items()}))
        held, prev = t, day
        print(D["dates"][day], {k: v for k, v in t.items() if v}, flush=True)
        (HERE / "decisions.partial.json").write_text(json.dumps(res, ensure_ascii=False, indent=1))
    (HERE / "decisions.partial.json").rename(HERE / "decisions.json")
